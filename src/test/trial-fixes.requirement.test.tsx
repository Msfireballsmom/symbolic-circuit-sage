// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '@/App';
import { activePanel, button, click, field, mount, openTab, text, type, unmountAll } from './helpers/dom';
import { formatEngineering, parseField, parseQuantity, signedTerm } from '@/lib/quantity';
import { solveRLC } from '@/lib/circuit-solver';
import { exportSavedBackup, importSavedBackup, readSaved, writeSaved, SAVED_STORAGE_KEY } from '@/lib/saved-problems';

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe() {} } } })),
    },
    from: vi.fn(),
    rpc: vi.fn(),
    functions: { invoke: vi.fn() },
  },
}));

beforeEach(() => window.history.pushState({}, '', '/app'));

afterEach(async () => {
  await unmountAll();
  localStorage.clear();
});

const alertText = () => Array.from(activePanel().querySelectorAll('[role="alert"], .text-destructive')).map(n => text(n)).join(' ');

describe('Unit suffixes and negative inputs',
  () => {
    it('parses k, M, m, u, µ, n and p prefixes',
      () => {
        expect(parseQuantity('1k', 'Ω')).toBe(1000);
        expect(parseQuantity('2M', 'Ω')).toBe(2e6);
        expect(parseQuantity('4.7m', 'H')).toBeCloseTo(4.7e-3, 12);
        expect(parseQuantity('100u', 'F')).toBeCloseTo(1e-4, 12);
        expect(parseQuantity('100µ', 'F')).toBeCloseTo(1e-4, 12);
        expect(parseQuantity('159n', 'F')).toBeCloseTo(1.59e-7, 15);
        expect(parseQuantity('22pF', 'F')).toBeCloseTo(2.2e-11, 18);
        expect(parseQuantity('-12', 'V')).toBe(-12);
      });

    it('names the field when a negative or unreadable value is rejected',
      () => {
        expect(() => parseField('-100', { label: 'Frequency (Hz)', unit: 'Hz', positive: true })).toThrow(/Frequency \(Hz\) is -100.*positive/);
        expect(() => parseField('-1', { label: 'R (Ω)', unit: 'Ω', positive: true })).toThrow(/R \(Ω\) is -1/);
        expect(() => parseField('', { label: 'C (F)', unit: 'F' })).toThrow(/C \(F\) is empty/);
        expect(() => parseField('abc', { label: 'L (H)', unit: 'H' })).toThrow(/L \(H\).*not a number/);
        expect(parseField('0', { label: 'L (H)', unit: 'H', positive: true, allowZero: true })).toBe(0);
        expect(parseField('-12', { label: 'V_source (V)', unit: 'V' })).toBe(-12);
      });

    it('keeps a typed minus sign in the AC frequency field and rejects it by name',
      async () => {
        await mount(<App />);
        await openTab('AC Phasor');
        const f = field('Frequency (Hz)', activePanel());
        await type(f, '');
        // Simulate typing '-' then '100' one character at a time.
        await type(f, '-');
        expect(f.value).toBe('-');
        await type(f, '-100');
        expect(f.value).toBe('-100');
        await click(button('Solve AC Circuit', activePanel()));
        expect(alertText()).toMatch(/Frequency \(Hz\) is -100/);
        expect(text(activePanel())).not.toContain('Verified: 24 time-domain');
      });

    it('accepts 159n for the AC capacitor and shows engineering units',
      async () => {
        await mount(<App />);
        await openTab('AC Phasor');
        const p = activePanel();
        await type(field('V_peak (V)', p), '10');
        await type(field('Frequency (Hz)', p), '1k');
        await type(field('R (Ω)', p), '1k');
        await type(field('L (H)', p), '0');
        await type(field('C (F)', p), '159n');
        await click(button('Solve AC Circuit', activePanel()));
        const t = text(activePanel());
        expect(t).toContain('1.415 kΩ');
        expect(t).toMatch(/24\.9\d? mW/);
        expect(t).toMatch(/7\.0\d+ mA/);
        expect(t).not.toContain('0.02 W');
      });

    it('rejects a negative RLC resistance instead of flipping it',
      async () => {
        await mount(<App />);
        await openTab('2nd-Order RLC');
        const r = field('R (Ω)', activePanel());
        await type(r, '-1');
        expect(r.value).toBe('-1');
        await click(button('Solve 2nd-Order RLC', activePanel()));
        expect(alertText()).toMatch(/R \(Ω\) is -1/);
      });

    it('accepts unit suffixes in DC Nodal and keeps negative sources',
      async () => {
        await mount(<App />);
        const p = activePanel();
        await type(field('R2 value', p), '1k');
        await type(field('R3 value', p), '2k');
        await click(button('Solve Circuit', activePanel()));
        expect(text(activePanel())).toContain('8 V');
        await type(field('R3 value', activePanel()), '-2k');
        await click(button('Solve Circuit', activePanel()));
        expect(alertText()).toMatch(/R3 value is -2k/);
      });
  });

describe('RLC plot and equations', () => {
  const input = { topology: 'series' as const, excitation: 'step' as const, R: 1, L: 1, C: 1, Vs: 10, vC0: 0, iL0: 0, tFinal: 30 };

  it('underdamped step peak is about 11.63 V (10 × (1 + e^(−π/√3))), not 16.3 V', () => {
    const solved = solveRLC(input);
    const peak = Math.max(...solved.pointsVC.map(p => p.value));
    const expected = 10 * (1 + Math.exp(-Math.PI / Math.sqrt(3)));
    expect(expected).toBeCloseTo(11.6303, 3);
    expect(peak).toBeCloseTo(expected, 2);
  });

  it('draws time ticks, separate V and I axes, and labels the peak', async () => {
    await mount(<App />);
    await openTab('2nd-Order RLC');
    const p = activePanel();
    await type(field('R (Ω)', p), '1');
    await type(field('L (H)', p), '1');
    await type(field('C (F)', p), '1');
    await type(field('V_source (V)', p), '10');
    expect(document.querySelector<HTMLInputElement>('#rlc-final-time')?.value).toBe('30');
    await click(button('Solve 2nd-Order RLC', activePanel()));
    const svg = activePanel().querySelector('svg[aria-label="Capacitor voltage and inductor current waveforms"]')!;
    const labels = Array.from(svg.querySelectorAll('text')).map(n => text(n));
    expect(labels).toContain('7.5');
    expect(labels).toContain('30');
    expect(labels).toContain('v_C (V)');
    expect(labels).toContain('i_L (A)');
    expect(labels.join(' ')).toMatch(/peak 11\.63 V at 3\.6/);
  });

  it('writes equations without "+ -" and without a doubled v(t) =', () => {
    const solved = solveRLC(input);
    expect(solved.equationVC).not.toMatch(/\+ -/);
    expect(solved.equationVC).toContain('- 5.7735sin');
    expect(signedTerm(-2, 't')).toBe('- 2.0000t');
  });
});

describe('Other trial fixes', () => {
  it('shows a clear error for a reversed Bode range', async () => {
    await mount(<App />);
    await openTab('Bode');
    const p = activePanel();
    await type(field('f_start (Hz)', p), '100');
    await type(field('f_end (Hz)', p), '10');
    await click(button('Generate Bode Plot', activePanel()));
    expect(alertText()).toMatch(/Frequency range is reversed/);
  });

  it('titles the mesh matrix as a resistance matrix and counts named steps', async () => {
    await mount(<App />);
    await openTab('Mesh');
    await click(button('Solve Mesh Equations', activePanel()));
    const t = text(activePanel());
    expect(t).toContain('Mesh Resistance Matrix [R][I] = [V]');
    expect(t).not.toContain('MNA Conductance Matrix');
    expect(t).toContain("Cramer's rule");
    expect(t).not.toContain('Gaussian elimination');
    expect(t).toContain('(9 steps)');
    expect(t).toContain('5.455 mA');
  });

  it('defaults the first-order transient t_final to 5τ and writes v(t) once', async () => {
    await mount(<App />);
    await openTab('1st-Order Transient');
    expect(field('t_final (s)', activePanel()).value).toBe('5');
    await click(button('Analyze Transient', activePanel()));
    const t = text(activePanel());
    expect(t).not.toContain('v(t) = v(t)');
    expect(t).toContain('v(t) = 10 − 10·e^(−t)');
  });

  it('keeps the previous report available after an input changes', async () => {
    await mount(<App />);
    await click(button('Solve Circuit', activePanel()));
    await type(field('R2 value', activePanel()), '3000');
    const prev = activePanel().querySelector('[aria-label="Previous report"]');
    expect(prev).not.toBeNull();
    expect(prev!.querySelector('[aria-label="Export report (print or save as PDF)"]')).not.toBeNull();
  });

  it('exports and re-imports saved items', () => {
    writeSaved([]);
    localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify([{ id: 'a1', title: 'Divider', description: 'note', category: 'DC', kind: 'note', savedAt: new Date().toISOString() }]));
    const backup = exportSavedBackup();
    localStorage.clear();
    expect(readSaved()).toHaveLength(0);
    expect(importSavedBackup(backup)).toMatchObject({ ok: true, added: 1 });
    expect(readSaved()[0].title).toBe('Divider');
    expect(importSavedBackup(backup)).toMatchObject({ ok: true, added: 0, skipped: 1 });
    expect(importSavedBackup('not json').ok).toBe(false);
  });

  it('formats engineering units', () => {
    expect(formatEngineering(0.004, 'A')).toBe('4 mA');
    expect(formatEngineering(0.02498, 'W')).toBe('24.98 mW');
    expect(formatEngineering(8, 'V')).toBe('8 V');
    expect(formatEngineering(0.000000159, 'F')).toBe('159 nF');
  });
});
