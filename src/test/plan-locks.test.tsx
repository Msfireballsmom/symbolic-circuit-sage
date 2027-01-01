// @vitest-environment jsdom
// With billing switched on, paid solvers really lock once the free run is used.
import { act } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { button, click, mount, text, unmountAll } from './helpers/dom';

vi.mock('@/lib/feature-flags', () => ({ AUTH_ENABLED: true, PAYMENTS_ENABLED: true, SALES_UI_ENABLED: true }));
const state = vi.hoisted(() => ({ user: null as { id: string } | null, tier: null as string | null, loading: false, guestUsed: false }));
vi.mock('@/hooks/useAuth', () => ({
  useAccountId: () => state.user?.id ?? null,
  useAuth: () => ({
    incrementSolve: async () => true, user: state.user, loading: state.loading, subscription: state.tier ? { tier: state.tier } : null,
  }),
}));

import TierGate from '@/components/TierGate';
import DCAnalysisTab from '@/components/DCAnalysisTab';
import { FreeRunProvider } from '@/hooks/useFreeRun';

const person = { id: 'someone' };
const used = () => {
  const now = new Date();
  const month = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  for (const id of ['anonymous', person.id]) localStorage.setItem(`circuit-sage:free-run:${id}:${month}`, 'used');
};

beforeEach(() => { vi.stubGlobal('fetch', vi.fn(async () => Response.json({ used: state.guestUsed }))); });

afterEach(async () => {
  await unmountAll();
  localStorage.clear();
  Object.assign(state, { user: null, tier: null, loading: false, guestUsed: false });
  vi.unstubAllGlobals();
});

const gate = (tabId: string, child = <p>the solver</p>) =>
  mount(<MemoryRouter><FreeRunProvider><TierGate tabId={tabId}>{child}</TierGate></FreeRunProvider></MemoryRouter>);

describe('Plan locks when billing is on', () => {
  it.each([
    ['a guest', 'dc', {}, false],
    ['a signed-in person without a plan', 'dc', { user: person }, false],
    ['Student on a Student solver', 'dc', { user: person, tier: 'student' }, true],
    ['Student on a Pro solver', 'laplace', { user: person, tier: 'student' }, false],
    ['Pro on a Pro solver', 'laplace', { user: person, tier: 'pro' }, true],
    ['a team seat on a Pro solver', 'sage', { user: person, tier: 'team' }, true],
    ['anyone on the quick calculators', 'quick', {}, true],
  ] as const)('after the free run: %s', async (_name, tab, next, open) => {
    used();
    Object.assign(state, next);
    expect(text(await gate(tab)).includes('the solver')).toBe(open);
  });

  it('a guest solves once, keeps that answer, then finds the solver locked', async () => {
    const page = await gate('dc', <DCAnalysisTab />);
    await click(button('Solve Circuit', page));
    expect(text(page)).toContain('Node Voltages');
    await unmountAll();
    const again = await gate('dc', <DCAnalysisTab />);
    await act(async () => {});
    expect(text(again)).toContain('You have used your free run this month');
    expect(button('Sign in', again)).toBeTruthy();
  });

  it('a guest who cleared the browser is still recognised by the server', async () => {
    state.guestUsed = true;
    const page = await gate('dc', <DCAnalysisTab />);
    expect(text(page)).toContain('You have used your free run this month');
    expect(fetch).toHaveBeenCalledWith('/api/guest-solve', expect.objectContaining({ method: 'GET' }));
  });

  it('a finished guest run is reported to the server once', async () => {
    const page = await gate('dc', <DCAnalysisTab />);
    await click(button('Solve Circuit', page));
    const posts = vi.mocked(fetch).mock.calls.filter(([url, init]) => url === '/api/guest-solve' && init?.method === 'POST');
    expect(posts).toHaveLength(1);
  });

  it('waits while the plan loads', async () => {
    used();
    state.loading = true;
    const page = text(await gate('dc'));
    expect(page).toContain('Checking your plan');
    expect(page).not.toContain('the solver');
  });
});
