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
      expect(container.querySelector('main h2')).toHaveTextContent(title);
      expect(container.querySelector('main a[href="/"]')).toHaveTextContent('Back to Circuit Sage');
      expect(container.querySelectorAll('footer a').length).toBeGreaterThanOrEqual(3);
      if (path === '/contact') {
        expect(container.textContent).toContain('contact@autodration.com');
        expect(container.querySelector('a[href^="mailto:contact@autodration.com"]')).not.toBeNull();
      }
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