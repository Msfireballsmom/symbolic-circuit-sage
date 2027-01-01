// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '@/App';
import { AUTH_ENABLED, PAYMENTS_ENABLED } from '@/lib/feature-flags';
import { useAuth } from '@/hooks/useAuth';
import { useFreeRun } from '@/hooks/useFreeRun';


// Testing Library's DOM peer is absent; use the installed React DOM tools
// without changing dependencies or replacing any real tab components.
const request = vi.fn(async () => { throw new Error('no requests allowed'); });
let root: Root | undefined;
let container: HTMLDivElement | undefined;
const forbidden = /upgrade|free run|\block\b/i;
const normalize = (text: string | null) => text?.replace(/\s+/g, ' ').trim() ?? '';

beforeEach(() => {
  // Any request at all fails the test that made it.
  request.mockClear();
  vi.stubGlobal('fetch', request);
});

async function renderAt(path: string) {
  window.history.pushState({}, '', path);
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => { root?.render(<App />); });
}

/** A guest may see an offer to sign in, but is never stopped by one. */
function assertOpen() {
  expect(document.body.textContent).not.toMatch(forbidden);
  expect(document.querySelector('input[type="password"]')).toBeNull();
  expect(document.querySelector('header a[href="/login"]')).toHaveTextContent('Sign in');
}

afterEach(async () => {
  await act(async () => { root?.unmount(); });
  container?.remove();
  root = undefined;
  container = undefined;
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('everything a guest needs works without an account', () => {
  it('offers sign-in and keeps payments off', () => {
    expect(AUTH_ENABLED).toBe(true);
    expect(PAYMENTS_ENABLED).toBe(false);
  });

  it('renders the solver without a gate or upgrade/meter text', async () => {
    await renderAt('/app');
    expect(document.body).toHaveTextContent('Circuit calculations within');
    assertOpen();
    expect(request).not.toHaveBeenCalled();
  });

  it.each([
    ['DC Nodal', 'Solve Circuit'],
    ['1st-Order Transient', 'First-Order Transient Parameters'],
    ['2nd-Order RLC', 'Second-Order RLC Transient Parameters'],
    ['Snap & Solve', 'Parse Text'],
    ['Saved', 'Saved Problems'],
    ['Reference', 'Quick Reference — Circuit Formulas'],
  ])('opens %s without a gate', async (name, content) => {
    await renderAt('/app');
    const trigger = Array.from(document.querySelectorAll<HTMLButtonElement>('[role="tab"]'))
      .find(element => normalize(element.textContent) === name);
    if (!trigger) throw new Error(`Missing working tab: ${name}`);
    await act(async () => {
      trigger.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }));
      trigger.click();
    });
    expect(trigger).toHaveAttribute('aria-selected', 'true');
    expect(document.querySelector('[role="tabpanel"][data-state="active"]')).toHaveTextContent(content);
    assertOpen();
    expect(request).not.toHaveBeenCalled();
  });

  it.each(['/login', '/auth'])('opens the sign-in page at %s', async path => {
    await renderAt(path);
    expect(window.location.pathname).toBe('/login');
    expect(document.querySelector('input[type="password"]')).not.toBeNull();
    expect(request).not.toHaveBeenCalled();
  });

  it('hides the pricing page and never starts checkout', async () => {
    await renderAt('/pricing');
    expect(window.location.pathname).toBe('/');
    expect(document.body.textContent).not.toMatch(/choose your plan|not on sale yet|get started|manage subscription/i);
    expect(document.body.textContent).not.toMatch(/\$6\.99|\$11\.99|\$39\.99/);
    expect(request).not.toHaveBeenCalled();
  });

  it('does not record a free run or invoke the daily counter when signed out', async () => {
    function CompletionProbe() {
      const { available, consumed, markSolveCompleted } = useFreeRun();
      const { incrementSolve } = useAuth();
      return <button onClick={() => { markSolveCompleted(); void incrementSolve(); }}>
        {String(available)} / {String(consumed)}
      </button>;
    }
    const { AuthProvider } = await import('@/hooks/useAuth');
    const { FreeRunProvider } = await import('@/hooks/useFreeRun');
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    const storageWrite = vi.spyOn(Storage.prototype, 'setItem');
    await act(async () => { root?.render(<AuthProvider><FreeRunProvider><CompletionProbe /></FreeRunProvider></AuthProvider>); });
    const button = container.querySelector('button');
    if (!button) throw new Error('Missing completion probe');
    await act(async () => { button.click(); });
    expect(button).toHaveTextContent('true / false');
    expect(storageWrite).not.toHaveBeenCalled();
    expect(request).not.toHaveBeenCalled();
  });
});