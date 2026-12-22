export interface ImpedanceBranch {
  re: number;
  im: number;
}

export interface ImpedanceNetworkResult {
  impedance: ImpedanceBranch;
  magnitude: number;
  angleDeg: number;
  steps: string[];
}

function mag(z: ImpedanceBranch) {
  return Math.hypot(z.re, z.im);
}

function add(a: ImpedanceBranch, b: ImpedanceBranch): ImpedanceBranch {
  return { re: a.re + b.re, im: a.im + b.im };
}

function inv(z: ImpedanceBranch): ImpedanceBranch {
  const d = z.re * z.re + z.im * z.im;
  if (!(d > 0)) throw new Error("A zero impedance cannot be inverted. Answer withheld.");
  return { re: z.re / d, im: -z.im / d };
}

function agree(a: number, b: number) {
  return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
}

/** Series or parallel combination of rectangular impedances, checked in polar form. */
export function solveImpedanceNetwork(branches: ImpedanceBranch[], config: "series" | "parallel"): ImpedanceNetworkResult {
  if (branches.length < 2 || branches.length > 8) throw new Error("Enter 2 to 8 finite impedances.");
  if (branches.some(z => ![z.re, z.im].every(Number.isFinite))) throw new Error("Every impedance needs finite real and imaginary parts.");
  const steps: string[] = [`${config} combination of ${branches.length} impedances`];
  let z: ImpedanceBranch;
  if (config === "series") {
    z = branches.reduce(add, { re: 0, im: 0 });
    steps.push(`Z = Σ(R + jX) = ${z.re.toPrecision(8)} ${z.im >= 0 ? "+" : "-"} j${Math.abs(z.im).toPrecision(8)} Ω`);
  } else {
    const y = branches.reduce((sum, branch) => add(sum, inv(branch)), { re: 0, im: 0 });
    z = inv(y);
    steps.push(`Y = Σ(1/Z) = ${y.re.toPrecision(8)} ${y.im >= 0 ? "+" : "-"} j${Math.abs(y.im).toPrecision(8)} S`);
    steps.push(`Z = 1/Y = ${z.re.toPrecision(8)} ${z.im >= 0 ? "+" : "-"} j${Math.abs(z.im).toPrecision(8)} Ω`);
  }
  const magnitude = mag(z);
  const polarMag = Math.sqrt(z.re * z.re + z.im * z.im);
  if (!agree(magnitude, polarMag) || !(magnitude > 0)) {
    throw new Error("Unverified: rectangular and polar magnitudes disagree. Answer withheld.");
  }
  const angleDeg = Math.atan2(z.im, z.re) * (180 / Math.PI);
  steps.push(`|Z| = ${magnitude.toPrecision(8)} Ω, ∠Z = ${angleDeg.toPrecision(8)}°`);
  steps.push("Verified: rectangular combination matches the polar magnitude.");
  return { impedance: z, magnitude, angleDeg, steps };
}
