// @vitest-environment jsdom
// The signed-in side of the site, against a stand-in for the API.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '@/App';
import { SAVED_STORAGE_KEY } from '@/lib/saved-problems';
import { activePanel, button, click, field, mount, openTab, text, type, unmountAll } from './helpers/dom';

const person = { user: { id: 'u1', email: 'student@example.com' }, profile: { id: 'u1', email: 'student@example.com', full_name: 'Sam', subscription_tier: 'free' }, isAdmin: false, dailySolves: 2 };
let calls: string[];
let saved: { id: string }[];
let replies: Record<string, () => Response>;

beforeEach(() => {
  calls = [];
  saved = [];
  let solves = 2;
  replies = {
    'POST sign-in': () => Response.json(person),
    'GET me': () => Response.json(person),
    'POST sign-out': () => Response.json({ ok: true }),
    'POST increment-daily-solve': () => Response.json({ solveCount: ++solves }),
    'GET saved-problems': () => Response.json({ items: saved }),
  };
  vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => {
    const name = `${init.method} ${url.replace('/api/', '')}`;
    calls.push(name);
    if (name === 'POST saved-problems') {
      const { items } = JSON.parse(String(init.body));
      saved = [...items, ...saved];
      return Response.json({ added: items.length, skipped: 0 });
    }
    return replies[name]?.() ?? Response.json({ error: 'Not found.' }, { status: 404 });
  }));
});

afterEach(async () => {
  await unmountAll();
  localStorage.clear();
  vi.unstubAllGlobals();
  window.history.pushState({}, '', '/');
});

async function signedIn(path = '/app') {
  localStorage.setItem('circuit-sage:signed-in', '1');
  window.history.pushState({}, '', path);
  return mount(<App />);
}

describe('Accounts', () => {
  it('signs in from the sign-in page and lands on the solvers', async () => {
    window.history.pushState({}, '', '/login');
    await mount(<App />);
    await type(field('Email address'), 'student@example.com');
    await type(field('Password'), 'a-long-password');
    await click(button('Sign in'));
    expect(window.location.pathname).toBe('/app');
    expect(document.querySelector('header')).toHaveTextContent('2 solves today');
    expect(JSON.stringify({ ...localStorage })).not.toContain('a-long-password');
  });

  it('shows why a sign-in was refused', async () => {
    replies['POST sign-in'] = () => Response.json({ error: 'That email and password do not match.' }, { status: 401 });
    window.history.pushState({}, '', '/login');
    await mount(<App />);
    await type(field('Email address'), 'student@example.com');
    await type(field('Password'), 'wrong-password');
    await click(button('Sign in'));
    expect(document.querySelector('[role="alert"]')).toHaveTextContent('do not match');
    expect(window.location.pathname).toBe('/login');
  });

  it('counts a finished solve once and never offers an upgrade', async () => {
    await signedIn();
    await click(button('Solve Circuit'));
    expect(calls.filter(c => c === 'POST increment-daily-solve')).toHaveLength(1);
    expect(document.querySelector('header')).toHaveTextContent('3 solves today');
    await openTab('Reference');
    expect(calls.filter(c => c === 'POST increment-daily-solve')).toHaveLength(1);
    expect(document.body.textContent).not.toMatch(/upgrade|free run/i);
  });

  it('saves to the account, not the browser', async () => {
    await signedIn();
    await type(field('Name for the saved circuit'), 'Lab 3');
    await click(button('Save circuit'));
    expect(saved).toHaveLength(1);
    expect(localStorage.getItem(SAVED_STORAGE_KEY)).toBeNull();
    await openTab('Saved');
    expect(text(activePanel())).toContain('Lab 3');
    expect(text(activePanel())).toContain('Kept in your account.');
  });

  it('copies items saved before signing in, and keeps the browser copy', async () => {
    localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify([{ id: 'old', title: 'From before', description: 'R = 5', category: 'DC', kind: 'note', savedAt: '2026-12-01T00:00:00.000Z' }]));
    await signedIn('/app?tab=saved');
    expect(text(activePanel())).not.toContain('From before');
    await click(button('Copy to my account'));
    expect(saved.map(s => s.id)).toEqual(['old']);
    expect(text(activePanel())).toContain('From before');
    expect(localStorage.getItem(SAVED_STORAGE_KEY)).toContain('From before');
  });

  it('offers photo reading only when signed in', async () => {
    await signedIn('/app?tab=sage');
    expect(button('Read a photo')).toBeTruthy();
    await unmountAll();
    localStorage.clear();
    window.history.pushState({}, '', '/app?tab=sage');
    await mount(<App />);
    expect(() => button('Read a photo')).toThrow();
    expect(text(activePanel())).toContain('Sign in to read a circuit from a photo');
  });

  it('treats an expired session as signed out', async () => {
    replies['GET me'] = () => Response.json({ user: null });
    await signedIn();
    expect(document.querySelector('header a[href="/login"]')).not.toBeNull();
    expect(localStorage.getItem('circuit-sage:signed-in')).toBeNull();
  });
});
