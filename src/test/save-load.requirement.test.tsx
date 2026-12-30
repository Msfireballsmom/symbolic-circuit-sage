// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '@/App';
import { SAVED_STORAGE_KEY } from '@/lib/saved-problems';
import { activePanel, button, click, field, mount, openTab, text, type, unmountAll } from './helpers/dom';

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

const stored = () => JSON.parse(localStorage.getItem(SAVED_STORAGE_KEY) ?? '[]');

afterEach(async () => {
  await unmountAll();
  localStorage.clear();
  window.history.pushState({}, '', '/');
});

async function mountApp() {
  window.history.pushState({}, '', '/app');
  return mount(<App />);
}

describe('A saved circuit or problem can be opened again and solved', () => {
  it('A student saves a DC circuit, reopens it from Saved and gets the answer for the saved values', async () => {
    await mountApp();
    await type(field('R3 value'), '3000');
    await type(field('Name for the saved circuit'), 'Lab 2 divider');
    await click(button('Save circuit'));
    expect(stored()).toHaveLength(1);

    await openTab('Saved');
    expect(text(activePanel())).toContain('Lab 2 divider');
    expect(text(activePanel())).toContain('R3 = 3000 Ω, node 2 → node 0');

    await click(button('Open in DC Nodal'));
    expect(field('R3 value', activePanel()).value).toBe('3000');
    await click(button('Solve Circuit'));
    // 12 V across 1 kΩ + 3 kΩ: V2 = 12 × 3000 / 4000 = 9 V.
    const v2 = Array.from(activePanel().querySelectorAll('span')).find(s => text(s) === 'Node 2 voltage');
    expect(text(v2?.nextElementSibling)).toBe('9 V');
  });

  it('A student saves problem text in Snap & Solve, reopens it and still gets a verified answer', async () => {
    const problem = 'Use nodal analysis. 12V source between node 1 and ground, R1 = 1kΩ between node 1 and node 2, R2 = 2kΩ between node 2 and ground';
    await mountApp();
    await openTab('Snap & Solve');
    await type(field<HTMLTextAreaElement>('Problem text'), problem);
    await click(button('Save problem'));
    expect(stored()[0].problemText).toBe(problem);

    await openTab('Saved');
    await click(button('Open in Snap & Solve'));
    expect(field<HTMLTextAreaElement>('Problem text', activePanel()).value).toBe(problem);
    await click(button('Parse Text'));
    await click(button(/Confirm netlist/));
    expect(text(activePanel())).toContain('Verified solution — independent equations and power checks passed');
  });

  it('A student cannot save a circuit that has a blank value', async () => {
    await mountApp();
    await type(field('R3 value'), '');
    await click(button('Save circuit'));
    expect(stored()).toHaveLength(0);
    expect(document.body.textContent).toContain('Circuit not saved');
  });

  it('A student deletes a saved item and it is gone after the list is reopened', async () => {
    await mountApp();
    await type(field('Name for the saved circuit'), 'Throwaway');
    await click(button('Save circuit'));
    await openTab('Saved');
    await click(button('Delete Throwaway'));
    expect(stored()).toHaveLength(0);
    await openTab('Reference');
    await openTab('Saved');
    expect(text(activePanel())).not.toContain('Throwaway');
  });

  it('Damaged saved entries are left out instead of being opened', async () => {
    localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify([
      { id: '1', title: 'Good note', description: 'R1 = 5 Ω', category: 'DC', solverTab: 'quick', savedAt: '2026-01-01T00:00:00.000Z' },
      { id: '2', title: 'Broken circuit', description: '', category: 'DC', kind: 'dc', savedAt: '2026-01-01T00:00:00.000Z', dcComponents: [{ type: 'resistor', value: 'abc', nodeA: 1, nodeB: 0 }] },
      'garbage',
    ]));
    await mountApp();
    await openTab('Saved');
    expect(text(activePanel())).toContain('Good note');
    expect(text(activePanel())).not.toContain('Broken circuit');
    expect(text(activePanel())).not.toContain('Open in DC Nodal');
  });
});
