export interface ResonanceInput {
  topology: "series" | "parallel";
  R: number;
  L: number;
  C: number;
}

export interface ResonanceResult {
  omega0: number;
  f0: number;
  q: number;
  bandwidthHz: number;
  steps: string[];
}

function agree(actual: number, expected: number) {
  return Number.isFinite(actual) && Number.isFinite(expected)
    && Math.abs(actual - expected) <= 1e-9 * Math.max(1, Math.abs(actual), Math.abs(expected));
}

/** Certified resonance numbers. A second formula must agree before any value is returned. */
export function solveResonance(input: ResonanceInput): ResonanceResult {
  const { topology, R, L, C } = input;
  if (![R, L, C].every(v => Number.isFinite(v) && v > 0)) {
    throw new Error("Resonance needs positive finite R, L, and C.");
  }
  const omega0 = 1 / Math.sqrt(L * C);
  const omegaCheck = Math.sqrt(1 / (L * C));
  if (!agree(omega0, omegaCheck)) throw new Error("Unverified: resonant frequency formulas disagree. Answer withheld.");
  const f0 = omega0 / (2 * Math.PI);
  const q = topology === "series" ? (1 / R) * Math.sqrt(L / C) : R * Math.sqrt(C / L);
  const qCheck = topology === "series" ? (omega0 * L) / R : R / (omega0 * L);
  if (!agree(q, qCheck)) throw new Error("Unverified: Q-factor formulas disagree. Answer withheld.");
  const bandwidthHz = f0 / q;
  const bwCheck = topology === "series" ? R / (2 * Math.PI * L) : 1 / (2 * Math.PI * R * C);
  if (!agree(bandwidthHz, bwCheck)) throw new Error("Unverified: bandwidth formulas disagree. Answer withheld.");
  const steps = [
    `${topology === "series" ? "Series" : "Parallel"} RLC resonance`,
    `ω0 = 1/√(LC) = ${omega0.toPrecision(8)} rad/s`,
    `f0 = ω0/(2π) = ${f0.toPrecision(8)} Hz`,
    topology === "series"
      ? `Q = (1/R)√(L/C) = ${q.toPrecision(8)}`
      : `Q = R√(C/L) = ${q.toPrecision(8)}`,
    `BW = f0/Q = ${bandwidthHz.toPrecision(8)} Hz`,
    "Verified: ω0, Q, and bandwidth each match a second formula.",
  ];
  return { omega0, f0, q, bandwidthHz, steps };
}
