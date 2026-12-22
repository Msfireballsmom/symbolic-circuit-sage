import { describe, expect, it } from "vitest";
import { solveResonance } from "@/lib/resonance";
import { solveImpedanceNetwork } from "@/lib/impedance-network";
import { parseProblem } from "@/lib/problem-parser";
import { solveAC } from "@/lib/circuit-solver";
import { solveBode } from "@/lib/bode";
import { solveLaplace } from "@/lib/laplace-solver";

describe("Certified exam solvers match independent ground truth", () => {
  it("computes series resonance, Q, and bandwidth from two formulas", () => {
    const result = solveResonance({ topology: "series", R: 200, L: 0.05, C: 0.0002 });
    expect(result.omega0).toBeCloseTo(1 / Math.sqrt(0.05 * 0.0002), 10);
    expect(result.f0).toBeCloseTo(result.omega0 / (2 * Math.PI), 10);
    expect(result.q).toBeCloseTo((1 / 200) * Math.sqrt(0.05 / 0.0002), 10);
    expect(result.bandwidthHz).toBeCloseTo(200 / (2 * Math.PI * 0.05), 10);
  });

  it("combines series impedances and reports magnitude and angle", () => {
    const result = solveImpedanceNetwork([{ re: 30, im: 40 }, { re: 10, im: -20 }], "series");
    expect(result.impedance.re).toBeCloseTo(40, 10);
    expect(result.impedance.im).toBeCloseTo(20, 10);
    expect(result.magnitude).toBeCloseTo(Math.hypot(40, 20), 10);
    expect(result.angleDeg).toBeCloseTo(Math.atan2(20, 40) * 180 / Math.PI, 10);
  });

  it("reports AC power triangle values for the default series phasor", () => {
    const result = solveAC({ Vm: 170, phase: 0, frequency: 60, R: 100, L: 0.5, C: 0.00001, config: "series" });
    expect(result.powerApparent).toBeGreaterThan(0);
    expect(result.powerFactor).toBeGreaterThan(0);
    expect(result.powerReal ** 2 + result.powerReactive ** 2).toBeCloseTo(result.powerApparent ** 2, 6);
  });

  it("returns Bode magnitude and phase checkpoints", () => {
    const result = solveBode("rc_lowpass", 1000, 0, 1e-6, 1, 100000);
    expect(result.checkpoints.length).toBeGreaterThanOrEqual(5);
    expect(result.checkpoints.every(point => Number.isFinite(point.magDb) && Number.isFinite(point.phaseDeg))).toBe(true);
  });

  it("reports Laplace poles, DC gain, and stability for 6/[(s+2)(s+4)]", () => {
    const result = solveLaplace({ numerator: [6], denominator: [1, 6, 8], inputType: "impulse" });
    expect(result.isStable).toBe(true);
    expect(result.dcGain).toBeCloseTo(6 / 8, 8);
    expect(result.poles).toHaveLength(2);
  });

  it("accepts hyphenated homework units", () => {
    const parsed = parseProblem("A 12-V source is connected to R1 = 1-kΩ. Find the current.");
    expect(parsed.components.some(component => component.type === "voltage_source" && component.value === 12)).toBe(true);
    expect(parsed.components.some(component => component.type === "resistor" && component.value === 1000)).toBe(true);
  });
});
