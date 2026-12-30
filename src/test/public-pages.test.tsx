// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import App from '@/App';

vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  auth: {
    getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
    onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe() {} } } })),
  },
  from: vi.fn(), rpc: vi.fn(), functions: { invoke: vi.fn() },
} }));

describe('Public launch pages', () => {
  it.each([
    ['/contact', 'Contact & Support'],
    ['/privacy', 'Privacy'],
    ['/terms', 'Terms of Use'],
    ['/missing-page', 'Page not found'],
  ])('renders %s with shared navigation', async (path, title) => {
    window.history.pushState({}, '', path);
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    try {
      await act(async () => { root.render(<App />); });
      expect(container.querySelector('main h1')).toHaveTextContent(title);
      expect(container.querySelectorAll('h1')).toHaveLength(1);
      expect(document.title).toBe(`${title} — Circuit Sage`);
      const menu = Array.from(container.querySelectorAll('header nav a')).map(a => a.getAttribute('href'));
      expect(menu).toEqual(['/app', '/tools', '/guides', '/contact']);
      expect(container.querySelector('main a[href="/"]')).toHaveTextContent('Back to Circuit Sage');
      expect(container.querySelectorAll('footer a').length).toBeGreaterThanOrEqual(3);
      if (path === '/terms') {
        for (const text of ['as is', '50 US dollars', 'indemnify', 'Michigan law', 'qualified engineer', 'live electrical work']) {
          expect(container.textContent).toContain(text);
        }
      }
      if (path === '/contact') {
        expect(container.textContent).toContain('contact@autodration.com');
        expect(container.querySelector('a[href^="mailto:contact@autodration.com"]')).not.toBeNull();
      }
    } finally {
      await act(async () => { root.unmount(); });
      container.remove();
    }
  });

  it('opens the solver named in the address and marks it in the menu', async () => {
    window.history.pushState({}, '', '/app?tab=bode');
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    try {
      await act(async () => { root.render(<App />); });
      expect(container.querySelector('[role="tab"][data-state="active"]')).toHaveTextContent('Bode');
      expect(container.querySelector('header nav a[aria-current="page"]')).toHaveTextContent('Solvers');
      const mesh = Array.from(container.querySelectorAll('[role="tab"]')).find(tab => tab.textContent === 'Mesh');
      await act(async () => { mesh?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 })); });
      expect(window.location.search).toBe('?tab=mesh');
      // Every dropdown on the open tab has a name a screen reader can say.
      for (const box of container.querySelectorAll('[role="combobox"]')) expect(box).toHaveAttribute('aria-label');
    } finally {
      await act(async () => { root.unmount(); });
      container.remove();
    }
  });

  it('links the public footer to solvers, guides, contact, privacy and terms', async () => {
    window.history.pushState({}, '', '/');
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    try {
      await act(async () => { root.render(<App />); });
      const hrefs = Array.from(container.querySelectorAll('footer a')).map(a => a.getAttribute('href'));
      expect(hrefs).toEqual(expect.arrayContaining(['/app', '/tools', '/guides', '/referrals', '/contact', '/privacy', '/terms']));
      expect(container.textContent).toContain('© 2026 Barbi Hartl · Traverse City, Michigan');
    } finally {
      await act(async () => { root.unmount(); });
      container.remove();
    }
  });
});