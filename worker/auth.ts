import { z } from 'zod';
import type { Env, SessionUser } from './env';
import { RequestError, json, readBody } from './http';
import { hashPassword, verifyPassword } from './passwords';

const COOKIE = '__Host-circuit_sage';
const SESSION_SECONDS = 30 * 24 * 60 * 60;
const MINUTE = 60_000;

const email = z.string().trim().toLowerCase().max(254).pipe(z.email());
const password = z.string().min(8).max(200);
const signUpBody = z.object({ email, password, fullName: z.string().trim().max(100).default('') });
const signInBody = z.object({ email, password: z.string().min(1).max(200) });
const deleteBody = z.object({ password: z.string().min(1).max(200) });

const now = () => Math.floor(Date.now() / 1000);
const hex = (bytes: ArrayBuffer) => Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
const sha256 = async (text: string) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));

/** A keyed hash, so a copied database does not reveal addresses. */
export async function keyedHash(env: Env, text: string): Promise<string> {
  if (!env.FINGERPRINT_KEY) throw new RequestError(503, 'Accounts are not available right now.');
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.FINGERPRINT_KEY), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(text)));
}

export const clientAddress = (req: Request) => req.headers.get('CF-Connecting-IP') ?? 'unknown';

/** Counts this attempt first, then refuses it if the window is already full. */
async function countAttempt(env: Env, key: string, limit: number, windowMs: number): Promise<string> {
  const hashed = await keyedHash(env, key);
  const time = Date.now();
  const row = await env.DB.prepare(
    `INSERT INTO auth_attempts (key, window_start, attempts) VALUES (?1, ?2, 1)
     ON CONFLICT (key) DO UPDATE SET
       attempts = CASE WHEN window_start <= ?3 THEN 1 ELSE attempts + 1 END,
       window_start = CASE WHEN window_start <= ?3 THEN ?2 ELSE window_start END
     RETURNING attempts`,
  ).bind(hashed, time, time - windowMs).first<{ attempts: number }>();
  if ((row?.attempts ?? 0) > limit) throw new RequestError(429, 'Too many attempts. Wait a few minutes and try again.');
  return hashed;
}

const cookie = (value: string, maxAge: number) => `${COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;

async function startSession(env: Env, userId: string): Promise<string> {
  const token = hex(crypto.getRandomValues(new Uint8Array(32)).buffer as ArrayBuffer);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE expires_at <= ?').bind(now()),
    env.DB.prepare('DELETE FROM auth_attempts WHERE window_start <= ?').bind(Date.now() - 24 * 60 * MINUTE),
    env.DB.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').bind(await sha256(token), userId, now() + SESSION_SECONDS),
  ]);
  return cookie(token, SESSION_SECONDS);
}

export async function currentUser(req: Request, env: Env): Promise<SessionUser | null> {
  const token = req.headers.get('Cookie')?.split(/;\s*/).find(c => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
  if (!token || !/^[0-9a-f]{64}$/.test(token)) return null;
  return env.DB.prepare(
    `SELECT u.id, u.email, s.token_hash AS tokenHash FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > ?`,
  ).bind(await sha256(token), now()).first<SessionUser>();
}

export async function requireUser(req: Request, env: Env): Promise<SessionUser> {
  const user = await currentUser(req, env);
  if (!user) throw new RequestError(401, 'Sign in to use this.');
  return user;
}

export async function requireAdmin(req: Request, env: Env): Promise<SessionUser> {
  const user = await requireUser(req, env);
  const role = await env.DB.prepare("SELECT 1 FROM user_roles WHERE user_id = ? AND role = 'admin'").bind(user.id).first();
  if (!role) throw new RequestError(403, 'Only administrators can use this.');
  return user;
}

/** What the page needs to know about the signed-in person. */
async function account(env: Env, userId: string) {
  const [profile, roles, solves] = await env.DB.batch<Record<string, unknown>>([
    env.DB.prepare('SELECT id, email, full_name, subscription_tier FROM profiles WHERE id = ?').bind(userId),
    env.DB.prepare('SELECT role FROM user_roles WHERE user_id = ?').bind(userId),
    env.DB.prepare("SELECT solve_count FROM daily_solves WHERE user_id = ? AND solve_date = date('now')").bind(userId),
  ]);
  const own = profile.results[0];
  return {
    user: { id: userId, email: own?.email },
    profile: own ?? null,
    isAdmin: roles.results.some(r => r.role === 'admin'),
    dailySolves: Number(solves.results[0]?.solve_count ?? 0),
  };
}

export async function me(req: Request, env: Env): Promise<Response> {
  const user = await currentUser(req, env);
  return json(user ? await account(env, user.id) : { user: null });
}

export async function signUp(req: Request, env: Env): Promise<Response> {
  const body = signUpBody.safeParse(await readBody(req, 4000));
  if (!body.success) {
    const field = body.error.issues[0]?.path[0];
    throw new RequestError(400, field === 'password' ? 'Use a password of 8 to 200 characters.' : field === 'fullName' ? 'Use a name of up to 100 characters.' : 'Enter a valid email address.');
  }
  await countAttempt(env, `signup-ip:${clientAddress(req)}`, 20, 60 * MINUTE);
  const id = crypto.randomUUID();
  const hash = hashPassword(body.data.password);
  // One transaction: an account never exists without its profile.
  const [, profile] = await env.DB.batch([
    env.DB.prepare('INSERT INTO users (id, email, password_hash) VALUES (?, ?, ?) ON CONFLICT (email) DO NOTHING').bind(id, body.data.email, hash),
    env.DB.prepare('INSERT INTO profiles (id, email, full_name) SELECT id, email, ?2 FROM users WHERE id = ?1 RETURNING id').bind(id, body.data.fullName || null),
  ]);
  if (!profile.results.length) throw new RequestError(409, 'An account with this email already exists. Sign in instead.');
  const setCookie = await startSession(env, id);
  return json(await account(env, id), 201, { 'Set-Cookie': setCookie });
}

export async function signIn(req: Request, env: Env): Promise<Response> {
  const body = signInBody.safeParse(await readBody(req, 4000));
  if (!body.success) throw new RequestError(400, 'Enter your email address and password.');
  const ip = clientAddress(req);
  await countAttempt(env, `signin-ip:${ip}`, 60, 15 * MINUTE);
  await countAttempt(env, `signin-email:${body.data.email}`, 50, 15 * MINUTE);
  const pair = await countAttempt(env, `signin-pair:${ip}:${body.data.email}`, 10, 15 * MINUTE);
  const row = await env.DB.prepare('SELECT id, password_hash FROM users WHERE email = ?').bind(body.data.email).first<{ id: string; password_hash: string }>();
  if (!verifyPassword(body.data.password, row?.password_hash ?? null) || !row) throw new RequestError(401, 'That email and password do not match.');
  await env.DB.prepare('DELETE FROM auth_attempts WHERE key = ?').bind(pair).run();
  const setCookie = await startSession(env, row.id);
  return json(await account(env, row.id), 200, { 'Set-Cookie': setCookie });
}

export async function signOut(req: Request, env: Env): Promise<Response> {
  const user = await currentUser(req, env);
  if (user) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(user.tokenHash).run();
  return json({ ok: true }, 200, { 'Set-Cookie': cookie('', 0) });
}

/** Removes the account and, through the table links, everything stored with it. */
export async function deleteAccount(req: Request, env: Env): Promise<Response> {
  const user = await requireUser(req, env);
  const body = deleteBody.safeParse(await readBody(req, 4000));
  if (!body.success) throw new RequestError(400, 'Enter your password to delete the account.');
  await countAttempt(env, `delete:${user.id}`, 10, 15 * MINUTE);
  const row = await env.DB.prepare(
    'SELECT u.password_hash, p.stripe_customer_id FROM users u LEFT JOIN profiles p ON p.id = u.id WHERE u.id = ?',
  ).bind(user.id).first<{ password_hash: string; stripe_customer_id: string | null }>();
  if (!verifyPassword(body.data.password, row?.password_hash ?? null)) throw new RequestError(401, 'That password is not right.');
  if (row?.stripe_customer_id) throw new RequestError(409, 'This account has billing attached. Email contact@autodration.com and we will close both together.');
  await env.DB.prepare('DELETE FROM users WHERE id = ?').bind(user.id).run();
  return json({ ok: true }, 200, { 'Set-Cookie': cookie('', 0) });
}
