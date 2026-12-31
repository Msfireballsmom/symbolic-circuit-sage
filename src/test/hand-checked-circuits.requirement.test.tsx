// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import DCAnalysisTab from '@/components/DCAnalysisTab';
import type { SavedDCComponent } from '@/lib/saved-problems';
import { button, click, mount, text, unmountAll } from './helpers/dom';

afterEach(unmountAll);

const R = (value: number, nodeA: number, nodeB: number): SavedDCComponent => ({ type: 'resistor', value, nodeA, nodeB });
const V = (value: number, nodeA: number, nodeB: number): SavedDCComponent => ({ type: 'voltage_source', value, nodeA, nodeB });
const I = (value: number, nodeA: number, nodeB: number): SavedDCComponent => ({ type: 'current_source', value, nodeA, nodeB });

async function solveOnPage(circuit: SavedDCComponent[]) {
  const container = await mount(<DCAnalysisTab initialComponents={circuit} />);
  await click(button('Solve Circuit'));
  const read = (label: string) => {
    const tile = Array.from(container.querySelectorAll('span')).find(s => text(s) === label);
    return text(tile?.nextElementSibling);
  };
  return { container, read, alert: text(container.querySelector('[role="alert"]')) };
}

describe('DC answers match hand calculations', () => {
  it('A 12 V source across 1 kΩ and 2 kΩ in series gives 8 V at the midpoint and 4 mA', async () => {
    const { container, read } = await solveOnPage([V(12, 1, 0), R(1000, 1, 2), R(2000, 2, 0)]);
    expect(read('Node 1 voltage')).toBe('12 V');
    expect(read('Node 2 voltage')).toBe('8 V'); // 12 × 2000 / 3000
    expect(read('Current through R2')).toBe('4 mA'); // 12 / 3000
    expect(text(container)).toContain('Power Balance: Verified');
    expect(text(container)).not.toMatch(/(resistor|source)_\d/);
  });

  it('A 2 mA source into two parallel 1 kΩ resistors gives 1 V and 1 mA in each', async () => {
    const { read } = await solveOnPage([I(0.002, 1, 0), R(1000, 1, 0), R(1000, 1, 0)]);
    expect(read('Node 1 voltage')).toBe('1 V'); // 2 mA × 500 Ω
    expect(read('Current through R2')).toBe('1 mA');
    expect(read('Current through R3')).toBe('1 mA');
  });

  it('A 10 V source and a 3 A source sharing a node give 10.6667 V there', async () => {
    // KCL at node 2: (V2 − 10)/2 + V2/4 = 3  →  V2 = 8 / 0.75 = 10.6667 V
    const { read } = await solveOnPage([V(10, 1, 0), R(2, 1, 2), R(4, 2, 0), I(3, 2, 0)]);
    expect(read('Node 2 voltage')).toBe('10.67 V');
    expect(read('Current through R3')).toBe('2.667 A'); // 10.6667 / 4
  });

  it('A balanced bridge has 5 V on both midpoints and no current in the bridge resistor', async () => {
    const { read } = await solveOnPage([V(10, 1, 0), R(1000, 1, 2), R(1000, 2, 0), R(1000, 1, 3), R(1000, 3, 0), R(500, 2, 3)]);
    expect(read('Node 2 voltage')).toBe('5 V');
    expect(read('Node 3 voltage')).toBe('5 V');
    expect(read('Current through R6')).toBe('0 A');
  });

  it('A 5 µA current is shown as 5 µA rather than rounded to zero', async () => {
    const { read } = await solveOnPage([V(5, 1, 0), R(1e6, 1, 0)]);
    expect(read('Current through R2')).toBe('5 µA'); // 5 / 1 MΩ
  });
});

describe('Broken or unsupported circuits are refused instead of answered', () => {
  const refused: [string, SavedDCComponent[], RegExp][] = [
    ['a resistor that is not connected to the rest of the circuit', [V(12, 1, 0), R(1000, 1, 2), R(2000, 2, 0), R(500, 3, 4)], /Node 3 has no direct-current path to ground — it floats/],
    ['a circuit with no ground connection', [V(12, 1, 2), R(10, 1, 2)], /floats/],
    ['a blank component value', [V(12, 1, 0), R(NaN, 1, 0)], /R2 needs a value|is empty/],
    ['a negative resistance', [V(12, 1, 0), R(-5, 1, 0)], /negative resistance|zero or positive value|Enter a positive value/],
    ['a zero-ohm resistor across a voltage source', [V(12, 1, 0), R(0, 1, 0)], /singular|Enter a value greater than zero/],
    ['two different voltage sources across the same nodes', [V(12, 1, 0), V(5, 1, 0), R(10, 1, 0)], /voltage-source loop/],
    ['a current source with no resistive path', [I(1, 1, 0)], /fed only by current sources/],
  ];

  it.each(refused)('A student who enters %s sees the reason and no numbers', async (_name, circuit, reason) => {
    const { container, alert } = await solveOnPage(circuit);
    expect(alert).toMatch(reason);
    expect(text(container)).not.toContain('Node Voltages');
    expect(text(container)).not.toContain('Verified');
  });
});
