// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import CircuitSagePanel from '@/components/CircuitSagePanel';

vi.mock('@/hooks/useFreeRun', () => ({ useFreeRun: () => ({ markSolveCompleted: vi.fn() }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { functions: { invoke: vi.fn() } } }));

async function confirmProblem(container: HTMLDivElement, text: string) {
  const textarea = container.querySelector('textarea');
  if (!textarea) throw new Error('Problem input missing');
  const setValue = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set;
  if (!setValue) throw new Error('Textarea value setter missing');
  await act(async () => {
    setValue.call(textarea, text);
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
  });
  const parse = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(button => button.textContent?.includes('Parse Text'));
  if (!parse) throw new Error('Parse control missing');
  await act(async () => { parse.click(); });
  const confirm = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(button => button.textContent?.includes('Confirm netlist'));
  if (!confirm) throw new Error('Confirmation control missing');
  await act(async () => { confirm.click(); });
}

function resistorLabels(container: HTMLDivElement) {
  return Array.from(container.querySelectorAll<HTMLTableRowElement>('tbody tr'))
    .map(row => row.querySelector<HTMLInputElement>('td input')?.value)
    .filter(label => label?.startsWith('R'));
}

describe('A restated resistor value refers to an existing resistor', () => {
  it('A student asking about the 3 kΩ resistor gets 6 V without a phantom resistor', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    try {
      await act(async () => { root.render(<CircuitSagePanel />); });
      await confirmProblem(container, 'A 10 V source is in series with a 2 kΩ resistor and a 3 kΩ resistor. What is the voltage across the 3 kΩ resistor?');
      expect(resistorLabels(container)).toEqual(['R1', 'R2']);
      expect(container.textContent).toContain('Verified solution — independent equations and power checks passed');
      expect(container.textContent).toContain('6.00000 V');
    } finally {
      await act(async () => { root.unmount(); });
      container.remove();
    }
  });

  it('A student asking about an ambiguous duplicate value is asked which resistor they mean', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    try {
      await act(async () => { root.render(<CircuitSagePanel />); });
      await confirmProblem(container, 'A 9 V source is in series with a 1 kΩ resistor and another 1 kΩ resistor. What is the voltage across the 1 kΩ resistor?');
      expect(resistorLabels(container)).toEqual(['R1', 'R2']);
      expect(container.textContent).toContain('Answer withheld — unsupported or unverified');
      expect(container.textContent).toContain('Name the resistor the question refers to');
      expect(container.textContent).not.toContain('Verified solution — independent equations and power checks passed');
    } finally {
      await act(async () => { root.unmount(); });
      container.remove();
    }
  });
});
