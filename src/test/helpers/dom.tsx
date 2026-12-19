import { act, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';

/** Minimal page-test helpers on React DOM (Testing Library's DOM peer is not installed). */
let mounted: { root: Root; container: HTMLDivElement }[] = [];

export async function mount(element: ReactElement): Promise<HTMLDivElement> {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  mounted.push({ root, container });
  await act(async () => { root.render(element); });
  return container;
}

export async function unmountAll() {
  for (const { root, container } of mounted) {
    await act(async () => { root.unmount(); });
    container.remove();
  }
  mounted = [];
}

export const text = (node: Element | null | undefined) => node?.textContent?.replace(/\s+/g, ' ').trim() ?? '';

export function button(name: string | RegExp, scope: ParentNode = document): HTMLButtonElement {
  const match = (value: string) => (typeof name === 'string' ? value === name : name.test(value));
  const found = Array.from(scope.querySelectorAll<HTMLButtonElement>('button'))
    .find(b => match(b.getAttribute('aria-label') ?? '') || match(text(b)));
  if (!found) throw new Error(`No button named ${name}`);
  return found;
}

export function field<T extends HTMLInputElement | HTMLTextAreaElement = HTMLInputElement>(label: string, scope: ParentNode = document): T {
  const found = scope.querySelector<T>(`[aria-label="${label}"]`);
  if (!found) throw new Error(`No field labelled ${label}`);
  return found;
}

export async function click(element: HTMLElement) {
  await act(async () => { element.click(); });
}

/** Radix tabs activate on mouse down. */
export async function openTab(name: string) {
  const trigger = Array.from(document.querySelectorAll<HTMLButtonElement>('[role="tab"]')).find(t => text(t) === name);
  if (!trigger) throw new Error(`No tab named ${name}`);
  await act(async () => {
    trigger.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }));
    trigger.click();
  });
}

export async function type(element: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto = element instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  await act(async () => {
    setter?.call(element, value);
    element.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

export const activePanel = () => {
  const panel = document.querySelector<HTMLElement>('[role="tabpanel"][data-state="active"]');
  if (!panel) throw new Error('No open tab panel');
  return panel;
};
