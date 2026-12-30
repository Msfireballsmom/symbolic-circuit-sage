// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import TermsNotice from "@/components/TermsNotice";

let container: HTMLDivElement;
let root: Root;

async function show(path: string) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => { root.render(<MemoryRouter initialEntries={[path]}><TermsNotice /></MemoryRouter>); });
}

async function close() {
  await act(async () => { root.unmount(); });
  container.remove();
}

describe("Terms notice", () => {
  beforeEach(() => localStorage.clear());
  afterEach(close);

  it("shows until the person continues, then stays away", async () => {
    await show("/app");
    expect(container.textContent).toContain("By continuing you agree to the Terms");
    expect(container.textContent).toContain("for education only");
    await act(async () => { container.querySelector("button")?.click(); });
    expect(container.textContent).toBe("");
    await close();
    await show("/app");
    expect(container.textContent).toBe("");
  });

  it("leaves the Terms page clear", async () => {
    await show("/terms");
    expect(container.textContent).toBe("");
  });
});
