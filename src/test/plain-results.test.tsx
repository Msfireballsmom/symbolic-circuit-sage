// @vitest-environment jsdom
// Results use the names shown on the page, plain numbers, and errors that say which part to fix.
import { fireEvent, render, screen, cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import DCAnalysisTab from '@/components/DCAnalysisTab';
import MeshAnalysisTab from '@/components/MeshAnalysisTab';
import { firstOrderEquation, solveDC, solveTransient } from '@/lib/circuit-solver';
import { componentWarnings, withComponentNames, type SavedDCComponent } from '@/lib/saved-problems';
import { solveVerifiedTransient } from '@/lib/verified-transient';

vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
vi.mock('@/components/ResultGraph', () => ({ NodeVoltageGraph: () => null, TimeResponseGraph: () => null }));
afterEach(cleanup);

const circuit: SavedDCComponent[] = [
  { type: 'voltage_source', value: 12, nodeA: 1, nodeB: 0 },
  { type: 'resistor', value: 0, nodeA: 1, nodeB: 2 },
  { type: 'resistor', value: 2000, nodeA: 2, nodeB: 0 },
  { type: 'current_source', value: -0.001, nodeA: 2, nodeB: 0 },
];

describe('DC results read like the page', () => {
  it('never shows internal names or a node written like a source', () => {
    const text = solveDC(circuit).steps.map(withComponentNames).join('\n');
    expect(text).toContain('node 2');
    expect(text).not.toMatch(/resistor_|_source_|\bn\d+\b|\bgnd\b/);
  });

  it('writes a solver node as the page does, without saying node twice', () => {
    expect(withComponentNames('Node n3 floats. Connect n3 to gnd.')).toBe('Node 3 floats. Connect node 3 to ground.');
  });

  it('names the part that has no value or a bad node', () => {
    expect(() => solveDC([circuit[0], { ...circuit[1], value: NaN }])).toThrow('R2 needs a value.');
    expect(() => solveDC([circuit[0], { ...circuit[2], value: -5 }])).toThrow('R2 has a negative resistance.');
    expect(() => solveDC([circuit[0], { ...circuit[2], nodeB: NaN }])).toThrow('R2 needs a whole-number node');
  });

  it('warns about a 0 ohm resistor and a negative current source', () => {
    expect(componentWarnings(circuit)).toEqual([
      'R2 is 0 Ω, so it was treated as a plain wire joining node 1 and node 2. Check that this is what you meant.',
      'I4 is negative, so its 0.001 A really flows out of node 2 and into node 0, the reverse of the entered direction.',
    ]);
    render(<DCAnalysisTab initialComponents={circuit} />);
    fireEvent.click(screen.getByRole('button', { name: /solve circuit/i }));
    expect(screen.getByRole('status')).toHaveTextContent('R2 is 0 Ω');
  });
});

describe('First-order results use worked-out numbers', () => {
  it('simplifies the equation', () => {
    expect(firstOrderEquation('v(t)', 10, 0, 1)).toBe('v(t) = 10 − 10·e^(−t)');
    expect(firstOrderEquation('v(t)', 0, 5, 0.002)).toBe('v(t) = 5·e^(−t/0.002)');
    expect(firstOrderEquation('i(t)', 2, 3, 0.5)).toBe('i(t) = 2 + e^(−t/0.5)');
    expect(firstOrderEquation('v(t)', 4, 4, 1)).toBe('v(t) = 4');
  });

  it('shows no exponent notation or stand-in part names for a 1 s circuit', () => {
    const input = { type: 'RC', R: 1000, L_or_C: 0.001, Vs: 10, initialValue: 0, tFinal: 5 } as const;
    const text = solveVerifiedTransient(input).steps.join('\n');
    expect(text).not.toMatch(/e\+0|X1/);
    expect(text).toContain('C1');
    expect(() => solveTransient({ ...input, R: NaN })).toThrow('R needs a value.');
    expect(() => solveTransient({ ...input, L_or_C: 0 })).toThrow('C needs to be greater than 0.');
  });
});

it('lets a second mesh number be typed after a comma', () => {
  render(<MeshAnalysisTab />);
  const box = screen.getAllByRole('textbox', { name: /^Meshes for/ })[0];
  fireEvent.change(box, { target: { value: '1,' } });
  expect(box).toHaveValue('1,');
  fireEvent.change(box, { target: { value: '1,2' } });
  expect(box).toHaveValue('1,2');
  expect(screen.getAllByRole('button', { name: /^Remove / }).length).toBeGreaterThan(0);
});
