// Real homework-style problems, answered independently (reference.py) and run
// through the app's real text pipeline (parse → confirm → model → guard →
// preflight → solve → independent DC agreement + power balance) and the RLC tab.
//
// Two scores, kept separate:
//   interpretation — did the parser read the right parts, values, connections
//                    (and initial conditions / topology for transients)?
//   solving        — did the numbers the app displays as verified match the
//                    independent reference within REL_TOL (1e-6 relative)?
//
// KNOWN_GAPS documents today's failures with their cause. They run with
// `it.fails`, so the real assertion still executes: when a gap is fixed the test
// starts failing and the entry must be removed. A wrong answer under a Verified
// badge is never accepted outside KNOWN_GAPS.
import { describe, it, expect } from 'vitest';
import { scoreAll, type Row } from './score';
import { runSage } from './pipeline';

const KNOWN_GAPS: Record<string, { interpretation?: string; solving?: string }> = {
  'PLAIN-5': { interpretation: 'GAP: "5 V is applied across" is not recognised as a source (needs "Vs =", "source", "supply" or "battery"). Honestly withheld.' },
  'PLAIN-6': { interpretation: 'GAP: "the supply is 9 V" and "starts uncharged" are not read; the source and v(0) = 0 are missing. Honestly withheld.' },
  'PLAIN-7': { interpretation: 'GAP: "inductor of 100 mH", "a 10 V DC source" and "initially no current" are not read. Honestly withheld.' },
  'PLAIN-8': { interpretation: 'GAP: "capacitor charged to 10 V" is not read as v_C(0) = 10 V. The RLC tab answer with typed values is correct.' },
};

const rows = scoreAll();
const byId = new Map(rows.map(r => [r.id, r]));

describe('real problems — interpretation', () => {
  for (const r of rows.filter(r => r.kind !== 'refusal')) {
    const gap = KNOWN_GAPS[r.id]?.interpretation;
    (gap ? it.fails : it)(`${r.id} [${r.tag}] ${r.topic}${gap ? ` — KNOWN: ${gap}` : ''}`, () => {
      expect(r.interpretation, r.notes.join(' | ')).toBe(true);
    });
  }
});

describe('real problems — solving against the independent reference', () => {
  for (const r of rows.filter(r => r.kind !== 'refusal')) {
    const gap = KNOWN_GAPS[r.id]?.solving;
    if (r.solving === null) {
      it(`${r.id} is withheld, never answered wrong`, () => {
        expect(r.shown).toBe(false);
        expect(KNOWN_GAPS[r.id], `${r.id} became withheld without a documented reason: ${r.notes.join(' | ')}`).toBeDefined();
      });
      continue;
    }
    (gap ? it.fails : it)(`${r.id} matches the reference${gap ? ` — KNOWN: ${gap}` : ''}`, () => {
      expect(r.solving, r.notes.join(' | ')).toBe(true);
      expect(r.verifiedWrong).toBe(false);
    });
  }
});

describe('problems that must be refused are honestly withheld', () => {
  for (const r of rows.filter(r => r.kind === 'refusal')) {
    it(`${r.id} (${r.topic}) — ${r.notes.join(' | ')}`, () => {
      expect(r.shown).toBe(false);
    });
  }
});

describe('benchmark summary', () => {
  const pct = (n: number, d: number) => d ? `${(100 * n / d).toFixed(1)}% (${n}/${d})` : 'n/a';
  const summarise = (set: Row[]) => {
    const pos = set.filter(r => r.kind !== 'refusal');
    const answered = pos.filter(r => r.solving !== null);
    return {
      interpretation: pct(pos.filter(r => r.interpretation).length, pos.length),
      solvingOfAnswered: pct(answered.filter(r => r.solving).length, answered.length),
      endToEnd: pct(pos.filter(r => r.interpretation && r.solving).length, pos.length),
      refusalsWithheld: pct(set.filter(r => r.kind === 'refusal' && !r.shown).length, set.filter(r => r.kind === 'refusal').length),
      verifiedWrong: set.filter(r => r.verifiedWrong).map(r => r.id),
    };
  };
  it('prints both accuracy scores and never regresses below the recorded baseline', () => {
    const original = summarise(rows.filter(r => r.tag === 'original'));
    const et310 = summarise(rows.filter(r => r.tag === 'ET310-sourced'));
    console.log('\nREAL-PROBLEM BENCHMARK');
    console.table(rows.map(r => ({ id: r.id, tag: r.tag, expected: r.expected, app: r.app, interp: r.interpretation ? 'pass' : 'FAIL', solve: r.solving === null ? 'withheld' : r.solving ? 'pass' : 'FAIL' })));
    console.log('original', original);
    console.log('ET310-sourced', et310);
    // Baseline recorded at the commit that added this file. Raise it when gaps close.
    const n = (s: string) => Number(s.split('%')[0]);
    expect(n(original.interpretation)).toBeGreaterThanOrEqual(90.7);
    expect(n(original.solvingOfAnswered)).toBe(100);
    expect(n(et310.interpretation)).toBe(100);
    expect(n(et310.solvingOfAnswered)).toBe(100);
    expect(original.verifiedWrong).toEqual([]);
    expect(et310.verifiedWrong).toEqual([]);
    expect(byId.size).toBeGreaterThanOrEqual(56);
  });
});

describe('values restated in the question refer to existing resistors', () => {
  const nodeAnswers = (text: string) => runSage(text);
  it('12 V with 1 kΩ and 3 kΩ in series: voltage across the 3 kΩ resistor = 9 V', () => {
    const run = nodeAnswers('A 12 V source is in series with a 1 kΩ resistor and a 3 kΩ resistor. What is the voltage across the 3 kΩ resistor?');
    expect(run.parsed.components.filter(c => c.type === 'resistor').map(c => c.value)).toEqual([1000, 3000]);
    expect(run.shown).toBe(true);
    const vR2 = run.answers.find(a => a.question.target.type === 'node' && a.question.target.ref === 'n2')?.result?.numeric;
    expect(Math.abs((vR2 as number) - 9)).toBeLessThan(1e-9); // node n2 sits across R2 (3 kΩ) to ground
  });
  it('9 V with two 1 kΩ resistors: "the 1 kΩ resistor" is withheld and asks which one', () => {
    const run = nodeAnswers('A 9 V source is in series with a 1 kΩ resistor and another 1 kΩ resistor. What is the voltage across the 1 kΩ resistor?');
    expect(run.parsed.components.filter(c => c.type === 'resistor')).toHaveLength(2);
    expect(run.shown).toBe(false);
    expect(run.parsed.blockingReasons?.join(' ')).toMatch(/Name the resistor/);
  });
  it('20 V with 4 kΩ and 6 kΩ in series: current = 2 mA', () => {
    const run = nodeAnswers('A 20 V source is in series with a 4 kΩ resistor and a 6 kΩ resistor. What is the current?');
    expect(run.shown).toBe(true);
    const currents = run.answers.filter(a => a.question.target.type === 'component').map(a => a.result?.numeric);
    expect(currents.length).toBeGreaterThan(0);
    for (const v of currents) expect(Math.abs(Math.abs(v as number) - 0.002)).toBeLessThan(1e-12);
  });
});
