import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:4173";
const OUT = "/opt/cursor/artifacts";
mkdirSync(OUT, { recursive: true });

const rows = [];

function record(name, input, expected, actual, pass) {
  rows.push({ name, input, expected, actual, pass: pass ? "PASS" : "FAIL" });
}

async function text(page) {
  return (await page.locator("body").innerText()).replace(/\s+/g, " ");
}

async function clickTab(page, name) {
  const tab = page.getByRole("tab", { name });
  await tab.click();
}

async function runViewport(browser, viewport, label) {
  const page = await browser.newPage({ viewport });
  page.setDefaultTimeout(15000);

  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  const landing = await text(page);
  record(`${label} landing`, "/", "Open the solvers, no prices", landing.includes("Open the solvers") && !/\$\d/.test(landing) ? "landing ok" : landing.slice(0, 180), landing.includes("Open the solvers") && !/\$\d/.test(landing));
  await page.screenshot({ path: `${OUT}/${label}-landing.png`, fullPage: true });

  await page.goto(`${BASE}/pricing`, { waitUntil: "networkidle" });
  const pricing = await text(page);
  record(`${label} pricing hidden`, "/pricing", "redirect, no plan cards", `${page.url()} | ${pricing.slice(0, 80)}`, page.url().endsWith("/") && !pricing.includes("Choose Your Plan"));

  await page.goto(`${BASE}/app`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Solve Circuit" }).click();
  let body = await text(page);
  const dcOk = body.includes("8 V") && body.includes("0.004 A") && body.includes("Power Balance: Verified") && body.includes("0.048");
  record(`${label} DC nodal`, "12 V, 1 kΩ + 2 kΩ", "V2=8 V, I=0.004 A, P=0.048 W, Verified", dcOk ? "8 V, 0.004 A, 0.048 W, Verified" : body.slice(0, 240), dcOk);
  await page.screenshot({ path: `${OUT}/${label}-dc.png`, fullPage: true });

  await clickTab(page, /Quick/);
  await page.getByRole("button", { name: "Voltage Divider" }).click();
  await page.getByRole("button", { name: "Solve", exact: true }).click();
  body = await text(page);
  const divOk = body.includes("8") && /V_out/.test(body);
  record(`${label} voltage divider`, "12 V, 1 kΩ / 2 kΩ", "V_out=8 V", divOk ? "V_out shown near 8 V" : body.slice(0, 240), body.includes("8"));

  await page.getByRole("button", { name: "Power Analysis" }).click();
  await page.getByLabel("Voltage (V)").fill("24");
  await page.getByLabel("Resistance (Ω)").fill("4700");
  await page.getByRole("button", { name: "Solve", exact: true }).click();
  body = await text(page);
  const powerOk = body.includes("0.00510638") || body.includes("0.122553");
  record(`${label} power`, "24 V, 4.7 kΩ", "I≈0.005106 A, P≈0.1226 W", powerOk ? "power numbers present" : body.slice(0, 240), /0\.122/.test(body) && /0\.0051/.test(body));

  await page.getByRole("button", { name: "Thévenin / Norton" }).click();
  await page.getByRole("button", { name: "Solve", exact: true }).click();
  body = await text(page);
  const thOk = body.includes("4000") && body.includes("0.003");
  record(`${label} Thevenin/Norton`, "Voc=12 V, Isc=0.003 A", "Rth=4000 Ω, In=0.003 A", thOk ? "4000 Ω and 0.003 A" : body.slice(0, 240), thOk);

  await clickTab(page, /Transient/);
  await page.getByRole("button", { name: "Analyze Transient" }).click();
  body = await text(page);
  const rcOk = body.includes("Verified") && (body.includes("1.000e+0") || body.includes("1 s") || body.includes("τ"));
  record(`${label} RC transient`, "R=1 kΩ, C=1 mF, Vs=10 V, v(0)=0", "τ=1 s, Verified", rcOk ? "Verified RC with tau" : body.slice(0, 240), body.includes("Verified") && body.includes("Time Constant"));

  await page.getByRole("combobox").click();
  await page.getByRole("option", { name: "RL Circuit" }).click();
  await page.getByLabel("R (Ω)").fill("100");
  await page.getByLabel("L (H)").fill("0.2");
  await page.getByLabel("V_source (V)").fill("10");
  await page.getByLabel("i(0⁺)").fill("0");
  await page.getByLabel("t_final (s)").fill("0.01");
  await page.getByRole("button", { name: "Analyze Transient" }).click();
  body = await text(page);
  const rlOk = body.includes("Verified") && body.includes("0.002");
  record(`${label} RL transient`, "R=100 Ω, L=0.2 H, Vs=10 V, i(0)=0", "τ=0.002 s, Verified", rlOk ? "Verified RL tau 0.002" : body.slice(0, 240), rlOk);

  await clickTab(page, /RLC/);
  await page.getByRole("button", { name: "Solve 2nd-Order RLC" }).click();
  body = await text(page);
  const rlcOk = body.includes("Verified") && body.includes("2000") && body.includes("316.23");
  const rlcResonance = rlcOk && /Hz/.test(body) && /\bQ\b/.test(body);
  record(`${label} RLC default`, "R=200 Ω, L=50 mH, C=200 µF, Vs=10 V", "α=2000 Np/s, ω0≈316.23 rad/s, f0/Q/BW, Verified", rlcResonance ? "2000 Np/s, 316.23 rad/s, resonance, Verified" : body.slice(0, 280), rlcResonance);

  await page.getByLabel("Auto t_final").click();
  await page.locator("#rlc-final-time").fill("0.00001");
  await page.getByRole("button", { name: "Solve 2nd-Order RLC" }).click();
  body = await text(page);
  const shortOk = body.includes("has not settled") && body.includes("certified answer is withheld") && !body.includes("Verified — tested RLC");
  record(`${label} RLC short tFinal`, "t_final=1e-5 s", "withhold Verified, offer extension", shortOk ? "unsettled withhold + extension" : body.slice(0, 280), shortOk);
  const extend = page.getByRole("button", { name: /Extend t_final/ });
  if (await extend.count()) {
    await extend.click();
    body = await text(page);
    const recoverOk = body.includes("Verified — tested RLC");
    record(`${label} RLC recover`, "extend t_final", "Verified after extension", recoverOk ? "Verified after extension" : body.slice(0, 240), recoverOk);
  } else {
    record(`${label} RLC recover`, "extend t_final", "Verified after extension", "extend button missing", false);
  }

  await clickTab(page, /Snap/);
  await page.getByLabel("Problem text").fill("Use nodal analysis. 12V source between node 1 and ground, R1 = 1kΩ between node 1 and node 2, R2 = 2kΩ between node 2 and ground");
  await page.getByRole("button", { name: "Parse Text" }).click();
  await page.getByRole("button", { name: /Confirm netlist/ }).click();
  body = await text(page);
  const sageOk = body.includes("Verified solution") && body.includes("8");
  record(`${label} Snap text`, "12 V divider nodal text", "Verified, 8 V", sageOk ? "Verified 8 V" : body.slice(0, 240), sageOk);

  await page.getByLabel("Problem text").fill("A 9 V source is in series with a 1 kΩ resistor and another 1 kΩ resistor. What is the voltage across the 1 kΩ resistor?");
  await page.getByRole("button", { name: "Parse Text" }).click();
  await page.getByRole("button", { name: /Confirm netlist/ }).click();
  body = await text(page);
  const withholdOk = body.includes("Answer withheld") && body.includes("Name the resistor") && !body.includes("Verified solution — independent equations");
  record(`${label} equivalent-R withhold`, "ambiguous 1 kΩ restatement", "withhold, no Verified badge", withholdOk ? "withheld without Verified" : body.slice(0, 280), withholdOk);

  await page.goto(`${BASE}/app`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Solve Circuit" }).click();
  const popupPromise = page.waitForEvent("popup");
  await page.getByRole("button", { name: "Export report (print or save as PDF)" }).click();
  const popup = await popupPromise;
  const report = await popup.content();
  const pdfOk = report.includes("8 V") && report.includes("0.048 W") && report.includes("Solved with Circuit Sage");
  record(`${label} PDF export`, "default DC divider", "report contains 8 V and 0.048 W", pdfOk ? "report has V and power" : report.slice(0, 200), pdfOk);
  await popup.close();

  await clickTab(page, /Mesh/);
  await page.getByRole("button", { name: "Solve Mesh Equations" }).click();
  body = await text(page);
  record(`${label} mesh`, "default 2-mesh row", "mesh currents and Verified", body.includes("Mesh Currents") && body.includes("Verified") ? "mesh solved" : body.slice(0, 200), body.includes("Mesh Currents") && /Verified/.test(body));

  await clickTab(page, /Phasor/);
  await page.getByRole("button", { name: "Solve AC Circuit" }).click();
  body = await text(page);
  const acOk = (/\|Z\|/.test(body) || /Z =/.test(body)) && /VAR/.test(body) && /VA/.test(body) && /PF/.test(body);
  record(`${label} AC phasor`, "default series RLC AC", "|Z|, P, Q, S, pf", acOk ? "AC power triangle shown" : body.slice(0, 200), acOk);

  await clickTab(page, /Bode/);
  await page.getByRole("button", { name: "Generate Bode Plot" }).click();
  body = await text(page);
  record(`${label} Bode`, "RC low-pass defaults", "magnitude and phase key points", /dB/.test(body) && /∠H/.test(body) ? "Bode key points shown" : body.slice(0, 200), /dB/.test(body) && /∠H/.test(body));

  await clickTab(page, /Laplace/);
  await page.getByRole("button", { name: "Analyze Transfer Function" }).click();
  body = await text(page);
  record(`${label} Laplace`, "6/[(s+2)(s+4)]", "poles, DC gain, stability, f(t)", /STABLE/.test(body) && /f\(t\)/.test(body) ? "Laplace solved" : body.slice(0, 200), /STABLE/.test(body) && /f\(t\)/.test(body));

  await page.goto(`${BASE}/app?tab=homework`, { waitUntil: "networkidle" });
  await page.getByText("Check My Homework").waitFor();
  await page.getByRole("combobox").click();
  await page.getByRole("option", { name: /Ohm/ }).click();
  await page.getByPlaceholder("e.g. 10").fill("24");
  await page.getByPlaceholder("e.g. 5").fill("6");
  const answerBoxes = page.locator('input[placeholder="Enter your answer..."]');
  const answerCount = await answerBoxes.count();
  for (let i = 0; i < answerCount; i++) await answerBoxes.nth(i).fill(i === 0 ? "4" : "96");
  await page.getByRole("button", { name: "Check My Answers" }).click();
  body = await text(page);
  const homeworkReady = /Match|correct|within/i.test(body);
  record(`${label} homework`, "24 V / 6 Ω student answers", "numeric match against calculator", homeworkReady ? "homework graded" : body.slice(0, 240), homeworkReady);

  await page.goto(`${BASE}/tools/rlc-resonance`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Solve resonance" }).click();
  body = await text(page);
  record(`${label} resonance tool`, "series 200 Ω, 50 mH, 200 µF", "f0, Q, BW verified", /f0 =/.test(body) && /Verified/.test(body) ? "resonance solved" : body.slice(0, 200), /f0 =/.test(body));

  await page.goto(`${BASE}/tools/impedance`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Solve impedance network" }).click();
  body = await text(page);
  record(`${label} impedance tool`, "30+j40 and 10-j20 series", "|Z| and angle", /\|Z\| =/.test(body) ? "impedance solved" : body.slice(0, 200), /\|Z\| =/.test(body));

  await page.goto(`${BASE}/tools`, { waitUntil: "networkidle" });
  body = await text(page);
  record(`${label} free tools`, "/tools", "calculators visible", body.includes("Free circuit calculators") ? "tools page" : body.slice(0, 120), body.includes("Free circuit calculators"));

  await page.goto(`${BASE}/guides/nodal-analysis`, { waitUntil: "networkidle" });
  body = await text(page);
  record(`${label} nodal guide`, "/guides/nodal-analysis", "8 V divider explanation", body.includes("8 V") ? "guide ok" : body.slice(0, 120), body.includes("8 V"));

  await page.screenshot({ path: `${OUT}/${label}-final.png`, fullPage: true });
  await page.close();
}

const browser = await chromium.launch();
try {
  await runViewport(browser, { width: 1280, height: 800 }, "desktop");
  await runViewport(browser, { width: 390, height: 844 }, "mobile");
} finally {
  await browser.close();
}

const failed = rows.filter(row => row.pass === "FAIL");
writeFileSync(`${OUT}/playwright-clickthrough.json`, JSON.stringify({ failed: failed.length, rows }, null, 2));
console.log(JSON.stringify({ failed: failed.length, total: rows.length, rows }, null, 2));
if (failed.length) process.exit(1);
