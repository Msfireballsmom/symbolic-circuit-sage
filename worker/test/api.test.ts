// @vitest-environment node
// Runs the Worker, its Durable Object and a D1 database in Cloudflare's own runtime on this computer.
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { build } from 'esbuild';
import { Miniflare, Response as MfResponse, convertV4MiniflareOptions } from 'miniflare';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const ORIGIN = 'https://circuitsage.autodration.com';
const outbound: { url: string; body: string; headers: Record<string, string> }[] = [];
let script: string;
let site: Miniflare;
let db: Awaited<ReturnType<Miniflare['getD1Database']>>;

async function start(vars: Record<string, string> = {}) {
  const mf = new Miniflare(convertV4MiniflareOptions({
    modules: [{ type: 'ESModule', path: 'index.mjs', contents: script }],
    compatibilityDate: '2026-12-17', compatibilityFlags: ['nodejs_compat'],
    d1Databases: ['DB'], durableObjects: { API: { className: 'CircuitSageApi', useSQLite: true } },
    bindings: { CHECKOUT_ENABLED: 'false', SITE_URL: ORIGIN, ALLOWED_PRICE_IDS: '', FINGERPRINT_KEY: 'test-only', ...vars },
    outboundService: async request => {
      outbound.push({ url: request.url, body: await request.text(), headers: Object.fromEntries(request.headers) });
      const path = new URL(request.url).pathname;
      const reply = path.endsWith('/customers') ? { id: 'cus_made_here' }
        : path.endsWith('/subscriptions') ? { data: [{ items: { data: [{ current_period_end: 1800000000, price: { id: 'price_a', product: 'prod_a' } }] } }] }
        : { url: 'https://checkout.stripe.test/session' };
      return new MfResponse(JSON.stringify(reply), { headers: { 'Content-Type': 'application/json' } });
    },
  }));
  const database = await mf.getD1Database('DB');
  const sql = readFileSync(resolve('migrations/0001_accounts.sql'), 'utf8').replace(/^--.*$/gm, '');
  for (const statement of sql.split(';').map(s => s.trim()).filter(Boolean)) await database.prepare(statement).run();
  return { mf, database };
}

beforeAll(async () => {
  const bundle = await build({ entryPoints: ['worker/test/entry.ts'], bundle: true, write: false, format: 'esm', target: 'es2022', external: ['cloudflare:*', 'node:*'], conditions: ['workerd'] });
  script = bundle.outputFiles[0].text;
  ({ mf: site, database: db } = await start());
}, 60_000);
afterAll(() => site?.dispose());

interface Options { method?: string; body?: unknown; cookie?: string; origin?: string | null; ip?: string; agent?: string; mf?: Miniflare; type?: string }
async function api(path: string, { method = 'POST', body = {}, cookie, origin = ORIGIN, ip = '203.0.113.1', agent = 'test', mf = site, type = 'application/json' }: Options = {}) {
  const response = await mf.dispatchFetch(`${ORIGIN}/api/${path}`, {
    method,
    headers: { 'Content-Type': type, 'CF-Connecting-IP': ip, 'User-Agent': agent, ...(origin ? { Origin: origin } : {}), ...(cookie ? { Cookie: cookie } : {}) },
    ...(method === 'GET' ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body) }),
  });
  const setCookie = response.headers.get('Set-Cookie') ?? '';
  return { status: response.status, data: await response.json() as Record<string, any>, setCookie, cookie: setCookie.split(';')[0] }; // eslint-disable-line @typescript-eslint/no-explicit-any
}

const password = randomBytes(12).toString('hex');
let people = 0;
async function join(extra: Options = {}) {
  const email = `person${++people}@example.test`;
  const made = await api('sign-up', { body: { email, password, fullName: 'Test Person' }, ip: `198.51.100.${people}`, ...extra });
  expect(made.status).toBe(201);
  return { email, cookie: made.cookie, id: made.data.user.id as string, made };
}
const makeAdmin = (id: string) => db.prepare("INSERT INTO user_roles (user_id, role) VALUES (?, 'admin')").bind(id).run();
const count = async (table: string, id: string) => (await db.prepare(`SELECT count(*) AS n FROM ${table} WHERE ${table === 'users' || table === 'profiles' ? 'id' : 'user_id'} = ?`).bind(id).first<{ n: number }>())?.n;
const note = (id: string) => ({ id, title: `Note ${id}`, description: 'R = 5', category: 'DC', kind: 'note', savedAt: '2027-01-01T00:00:00.000Z' });

describe('Accounts', () => {
  it('signs up without email confirmation and keeps the person signed in', async () => {
    const { cookie, made, email, id } = await join();
    expect(made.setCookie).toMatch(/^__Host-circuit_sage=[0-9a-f]{64}; Path=\/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000$/);
    const me = await api('me', { method: 'GET', cookie });
    expect(me.data).toMatchObject({ user: { id, email }, isAdmin: false, dailySolves: 0, profile: { full_name: 'Test Person', subscription_tier: 'free' } });
    expect(me.data.profile).not.toHaveProperty('stripe_customer_id');
  });

  it('stores a salted scrypt hash and a hashed session, never the originals', async () => {
    const a = await join(), b = await join();
    const rows = (await db.prepare('SELECT password_hash FROM users WHERE id IN (?, ?)').bind(a.id, b.id).all<{ password_hash: string }>()).results;
    expect(rows[0].password_hash).toMatch(/^scrypt\$16384\$8\$5\$/);
    expect(rows[0].password_hash).not.toBe(rows[1].password_hash);
    const everything = JSON.stringify([(await db.prepare('SELECT * FROM users').all()).results, (await db.prepare('SELECT * FROM sessions').all()).results, (await db.prepare('SELECT * FROM auth_attempts').all()).results]);
    expect(everything).not.toContain(password);
    expect(everything).not.toContain(a.cookie.split('=')[1]);
    expect(everything).not.toContain('198.51.100.');
  });

  it('signs in, signs out, and the old cookie stops working', async () => {
    const { email } = await join();
    const again = await api('sign-in', { body: { email: email.toUpperCase(), password } });
    expect(again.status).toBe(200);
    const out = await api('sign-out', { cookie: again.cookie });
    expect(out.setCookie).toContain('Max-Age=0');
    expect((await api('me', { method: 'GET', cookie: again.cookie })).data).toEqual({ user: null });
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    const { email } = await join();
    const wrong = await api('sign-in', { body: { email, password: 'not-the-password' } });
    const unknown = await api('sign-in', { body: { email: 'nobody@example.test', password: 'not-the-password' } });
    expect([wrong.status, unknown.status]).toEqual([401, 401]);
    expect(wrong.data).toEqual(unknown.data);
  });

  it('slows down password guessing for one account', async () => {
    const { email } = await join();
    const codes: number[] = [];
    for (let i = 0; i < 11; i++) codes.push((await api('sign-in', { body: { email, password: 'guess-guess' }, ip: '192.0.2.9' })).status);
    expect(codes.slice(0, 10).every(c => c === 401)).toBe(true);
    expect(codes[10]).toBe(429);
    expect((await api('sign-in', { body: { email, password }, ip: '192.0.2.9' })).status).toBe(429);
    expect((await api('sign-in', { body: { email, password }, ip: '192.0.2.10' })).status).toBe(200);
  });

  it('limits sign-ups from one address', async () => {
    let last = 0;
    for (let i = 0; i < 21; i++) last = (await api('sign-up', { body: { email: `mass${i}@example.test`, password }, ip: '192.0.2.50' })).status;
    expect(last).toBe(429);
  });

  it('refuses duplicates, weak passwords and bad addresses', async () => {
    const { email } = await join();
    expect((await api('sign-up', { body: { email: email.toUpperCase(), password } })).status).toBe(409);
    expect((await api('sign-up', { body: { email: 'x@example.test', password: 'short' } })).data.error).toContain('8 to 200');
    expect((await api('sign-up', { body: { email: 'nope', password } })).data.error).toContain('valid email');
  });

  it('ignores an attempt to choose a plan, a role or a Stripe customer', async () => {
    const made = await api('sign-up', { body: { email: 'sneaky@example.test', password, subscription_tier: 'pro', role: 'admin', stripe_customer_id: 'cus_x' } });
    expect(made.data).toMatchObject({ isAdmin: false, profile: { subscription_tier: 'free' } });
    expect(await db.prepare('SELECT stripe_customer_id FROM profiles WHERE id = ?').bind(made.data.user.id).first()).toEqual({ stripe_customer_id: null });
  });

  it('refuses changes that come from another site, and non-JSON bodies', async () => {
    const { cookie } = await join();
    expect((await api('increment-daily-solve', { cookie, origin: 'https://evil.example' })).status).toBe(403);
    expect((await api('increment-daily-solve', { cookie, origin: null })).status).toBe(403);
    expect((await api('sign-in', { body: 'email=a', type: 'text/plain' })).status).toBe(415);
    expect((await api('sign-in', { body: JSON.stringify({ email: 'x'.repeat(9000) }) })).status).toBe(413);
  });

  it('deletes the account and everything in it, with the right password only', async () => {
    const { cookie, id } = await join();
    await api('saved-problems', { cookie, body: { items: [note('a')] } });
    await api('increment-daily-solve', { cookie });
    await api('circuit-extract', { cookie, body: { textPrompt: 'R1 = 100' } });
    await api('exam-history', { cookie, body: { score: 1, total: 2 } });
    expect((await api('delete-account', { cookie, body: { password: 'wrong-password' } })).status).toBe(401);
    expect((await api('delete-account', { cookie, body: { password } })).status).toBe(200);
    for (const table of ['users', 'profiles', 'sessions', 'saved_problems', 'daily_solves', 'ai_request_limits', 'exam_history']) expect(await count(table, id), table).toBe(0);
  });
});

describe('Records', () => {
  it('increments the daily solve count for that person only, even at the same moment', async () => {
    const a = await join(), b = await join();
    await Promise.all(Array.from({ length: 5 }, () => api('increment-daily-solve', { cookie: a.cookie })));
    expect((await api('increment-daily-solve', { cookie: a.cookie })).data.solveCount).toBe(6);
    expect((await api('increment-daily-solve', { cookie: b.cookie })).data.solveCount).toBe(1);
    expect((await api('increment-daily-solve')).status).toBe(401);
  });

  it('remembers a guest run by a hash, apart from other guests, for this month', async () => {
    const guest = { ip: '203.0.113.77', agent: 'guest-browser' };
    expect((await api('guest-solve', { method: 'GET', ...guest })).data.used).toBe(false);
    await api('guest-solve', guest);
    expect((await api('guest-solve', { method: 'GET', ...guest })).data.used).toBe(true);
    expect((await api('guest-solve', { method: 'GET', ...guest, agent: 'other' })).data.used).toBe(false);
    const rows = JSON.stringify((await db.prepare('SELECT * FROM guest_solves').all()).results);
    expect(rows).not.toContain('203.0.113.77');
    await db.prepare("UPDATE guest_solves SET created_at = '2026-01-05T00:00:00.000Z'").run();
    expect((await api('guest-solve', { method: 'GET', ...guest })).data.used).toBe(false);
  });

  it('saves, lists and deletes problems privately', async () => {
    const a = await join(), b = await join();
    const circuit = { ...note('c1'), kind: 'dc', dcComponents: [{ type: 'resistor', value: 1000, nodeA: 1, nodeB: 0 }] };
    expect((await api('saved-problems', { cookie: a.cookie, body: { items: [circuit, note('n1')] } })).data).toEqual({ added: 2, skipped: 0 });
    expect((await api('saved-problems', { cookie: a.cookie, body: { items: [circuit, note('n2')] } })).data).toEqual({ added: 1, skipped: 1 });
    const mine = (await api('saved-problems', { method: 'GET', cookie: a.cookie })).data.items;
    expect(mine.find((i: { id: string }) => i.id === 'c1')).toEqual(circuit);
    expect((await api('saved-problems', { method: 'GET', cookie: b.cookie })).data.items).toEqual([]);
    await api('saved-problems/c1', { method: 'DELETE', cookie: b.cookie });
    expect((await api('saved-problems', { method: 'GET', cookie: a.cookie })).data.items).toHaveLength(3);
    await api('saved-problems/c1', { method: 'DELETE', cookie: a.cookie });
    expect((await api('saved-problems', { method: 'GET', cookie: a.cookie })).data.items).toHaveLength(2);
    expect((await api('saved-problems', { method: 'GET' })).status).toBe(401);
  });

  it('holds at most 200 saved problems', async () => {
    const { cookie } = await join();
    expect((await api('saved-problems', { cookie, body: { items: Array.from({ length: 200 }, (_, i) => note(`n${i}`)) } })).data.added).toBe(200);
    expect((await api('saved-problems', { cookie, body: { items: [note('extra')] } })).status).toBe(409);
    expect((await api('saved-problems', { cookie, body: { items: [note('n1')] } })).data).toEqual({ added: 0, skipped: 1 });
  });

  it('keeps exam history private and refuses impossible scores', async () => {
    const a = await join(), b = await join();
    expect((await api('exam-history', { cookie: a.cookie, body: { score: 3, total: 4, topics: ['mesh'] } })).status).toBe(201);
    expect((await api('exam-history', { cookie: a.cookie, body: { score: 5, total: 4 } })).status).toBe(400);
    expect((await api('exam-history', { method: 'GET', cookie: a.cookie })).data.items[0]).toMatchObject({ percentage: 75, topics: ['mesh'] });
    expect((await api('exam-history', { method: 'GET', cookie: b.cookie })).data.items).toEqual([]);
  });

  it('keeps benchmark runs and problem generation to administrators', async () => {
    const person = await join(), admin = await join();
    await makeAdmin(admin.id);
    const report = { passed: 1, failed: 1, errors: 0, durationMs: 10.4, results: [{ status: 'pass' }] };
    for (const path of ['benchmark-runs', 'generate-test-problems']) expect((await api(path, { cookie: person.cookie, body: report })).status).toBe(403);
    expect((await api('benchmark-runs', { cookie: admin.cookie, body: report })).status).toBe(201);
    expect((await api('benchmark-runs', { method: 'GET', cookie: admin.cookie })).data.items[0]).toMatchObject({ total_tests: 2, accuracy: 50 });
    const problem = await api('generate-test-problems', { cookie: admin.cookie, body: { category: 'dc_nodal' } });
    expect(problem.data).toMatchObject({ source_style: 'Original AI-generated draft — not textbook provenance', solution_steps: [] });
    expect((await api('generate-test-problems', { cookie: admin.cookie, body: { category: 'opamp' } })).status).toBe(400);
  });
});

describe('AI limits', () => {
  const image = 'data:image/png;base64,iVBORw0KGgo=';

  it('reads a photo for signed-in people only', async () => {
    const { cookie } = await join();
    expect((await api('circuit-extract', { body: { imageBase64: image } })).status).toBe(401);
    expect((await api('circuit-extract', { cookie, body: { imageBase64: image } })).data).toMatchObject({ components: [{ label: 'R1', value: 100 }] });
    for (const body of [{}, { imageBase64: 'data:image/svg+xml;base64,AAAA' }, { imageBase64: 'https://example.test/a.png' }]) expect((await api('circuit-extract', { cookie, body })).status).toBe(400);
  });

  it('stops at 20 readings an hour, even when they arrive together', async () => {
    const { cookie } = await join();
    const codes = (await Promise.all(Array.from({ length: 22 }, () => api('circuit-extract', { cookie, body: { textPrompt: 'R1 = 100' } })))).map(r => r.status);
    expect(codes.filter(c => c === 200)).toHaveLength(20);
    expect(codes.filter(c => c === 429)).toHaveLength(2);
  });

  it('withholds unreadable answers and explains a used-up allowance', async () => {
    const { cookie } = await join();
    expect((await api('circuit-extract', { cookie, body: { textPrompt: 'GARBAGE' } })).status).toBe(502);
    const full = await api('circuit-extract', { cookie, body: { textPrompt: 'FAIL' } });
    expect(full.status).toBe(429);
    expect(full.data.error).toContain("Today's free AI allowance");
  });

  it('never goes past the site-wide daily cap', async () => {
    const { cookie } = await join();
    await db.prepare("UPDATE ai_daily_usage SET neurons = 7990 WHERE day = date('now')").run();
    expect((await api('circuit-extract', { cookie, body: { textPrompt: 'R1 = 100' } })).status).toBe(429);
    await db.prepare("UPDATE ai_daily_usage SET neurons = 0 WHERE day = date('now')").run();
    expect((await api('circuit-extract', { cookie, body: { textPrompt: 'R1 = 100' } })).status).toBe(200);
    expect((await db.prepare("SELECT neurons FROM ai_daily_usage WHERE day = date('now')").first<{ neurons: number }>())?.neurons).toBeCloseTo(12, 6);
  });
});

describe('Billing', () => {
  it('never contacts Stripe while checkout is off', async () => {
    const { cookie } = await join();
    expect((await api('create-checkout', { cookie, body: { priceId: 'price_a' } })).data.error).toBe('Checkout is unavailable.');
    expect((await api('customer-portal', { cookie })).status).toBe(503);
    expect((await api('check-subscription', { cookie })).data.subscribed).toBe(false);
    expect(outbound).toEqual([]);
  });

  it('when switched on, sells only allowed prices and never finds a customer by email', async () => {
    const { mf, database } = await start({ CHECKOUT_ENABLED: 'true', STRIPE_SECRET_KEY: 'placeholder', ALLOWED_PRICE_IDS: 'price_a, price_b' });
    try {
      const { cookie, id } = await join({ mf });
      expect((await api('create-checkout', { mf, body: { priceId: 'price_a' } })).status).toBe(401);
      expect((await api('create-checkout', { mf, cookie, body: { priceId: 'price_zzz' } })).status).toBe(400);
      expect((await api('customer-portal', { mf, cookie })).status).toBe(404);
      expect((await api('check-subscription', { mf, cookie })).data.subscribed).toBe(false);
      expect(outbound).toEqual([]);
      expect((await api('create-checkout', { mf, cookie, body: { priceId: 'price_a' } })).data.url).toContain('checkout.stripe.test');
      expect(outbound.map(o => new URL(o.url).pathname)).toEqual(['/v1/customers', '/v1/checkout/sessions']);
      expect(outbound[1].body).toContain('customer=cus_made_here');
      expect(outbound[1].body).toContain(encodeURIComponent(`${ORIGIN}/?checkout=success`));
      expect(outbound[0].headers['stripe-version']).toBe('2025-08-27.basil');
      expect(await database.prepare('SELECT stripe_customer_id FROM profiles WHERE id = ?').bind(id).first()).toEqual({ stripe_customer_id: 'cus_made_here' });
      expect((await api('check-subscription', { mf, cookie })).data).toMatchObject({ subscribed: true, price_id: 'price_a', subscription_end: '2027-01-15T08:00:00.000Z' });
      expect((await api('delete-account', { mf, cookie, body: { password } })).status).toBe(409);
    } finally { await mf.dispose(); }
  }, 30_000);
});

it('answers unknown API paths with a plain 404', async () => {
  expect((await api('nothing-here', { method: 'GET' })).status).toBe(404);
});
