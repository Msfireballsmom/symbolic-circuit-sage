import { z } from 'zod';
import { SAVED_LIMIT, savedSchema, type SavedProblem } from '../src/lib/saved-schema';
import { clientAddress, keyedHash, requireAdmin, requireUser } from './auth';
import type { Env } from './env';
import { RequestError, json, readBody } from './http';

/** increment_daily_solve: adds one to today's count (UTC) for the signed-in person only. */
export async function incrementDailySolve(req: Request, env: Env): Promise<Response> {
  const user = await requireUser(req, env);
  const row = await env.DB.prepare(
    `INSERT INTO daily_solves (user_id, solve_date, solve_count) VALUES (?, date('now'), 1)
     ON CONFLICT (user_id, solve_date) DO UPDATE SET solve_count = solve_count + 1, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
     RETURNING solve_count`,
  ).bind(user.id).first<{ solve_count: number }>();
  return json({ solveCount: row?.solve_count ?? 0 });
}

/** A guest gets one full run a month once plans are on sale. Kept by a keyed hash of address and browser. */
export async function guestSolve(req: Request, env: Env): Promise<Response> {
  const fingerprint = await keyedHash(env, `guest:${clientAddress(req)}:${req.headers.get('User-Agent') ?? ''}`);
  if (req.method === 'POST') {
    await env.DB.prepare(
      `INSERT INTO guest_solves (fingerprint, used) VALUES (?, 1)
       ON CONFLICT (fingerprint) DO UPDATE SET used = 1, created_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`,
    ).bind(fingerprint).run();
    return json({ used: true });
  }
  const row = await env.DB.prepare(
    "SELECT 1 FROM guest_solves WHERE fingerprint = ? AND used = 1 AND strftime('%Y-%m', created_at) = strftime('%Y-%m', 'now')",
  ).bind(fingerprint).first();
  return json({ used: !!row });
}

const SOLVER_TAB: Record<SavedProblem['kind'], string> = { note: 'quick', dc: 'dc', text: 'sage' };

export async function listSaved(req: Request, env: Env): Promise<Response> {
  const user = await requireUser(req, env);
  const { results } = await env.DB.prepare(
    'SELECT id, title, description, category, inputs, created_at FROM saved_problems WHERE user_id = ? ORDER BY created_at DESC, id DESC',
  ).bind(user.id).all<{ id: string; title: string; description: string; category: string; inputs: string | null; created_at: string }>();
  return json({ items: results.map(({ inputs, created_at, ...row }) => ({ ...row, ...JSON.parse(inputs ?? '{}'), savedAt: created_at })) });
}

/** Adds items. One already in the account (same id) is left as it is. */
export async function addSaved(req: Request, env: Env): Promise<Response> {
  const user = await requireUser(req, env);
  const body = z.object({ items: z.array(savedSchema).min(1).max(SAVED_LIMIT) }).safeParse(await readBody(req, 1_500_000));
  if (!body.success) throw new RequestError(400, 'A saved item is not valid, so nothing was saved.');
  const ids = [...new Set(body.data.items.map(i => i.id))];
  const held = await env.DB.prepare(
    `SELECT (SELECT count(*) FROM saved_problems WHERE user_id = ?1) AS total,
            (SELECT count(*) FROM saved_problems WHERE user_id = ?1 AND id IN (SELECT value FROM json_each(?2))) AS known`,
  ).bind(user.id, JSON.stringify(ids)).first<{ total: number; known: number }>();
  const total = held?.total ?? 0, known = held?.known ?? 0;
  if (total + ids.length - known > SAVED_LIMIT) throw new RequestError(409, `An account holds up to ${SAVED_LIMIT} saved items. Delete some first.`);
  const rows = body.data.items.map(({ id, title, description, category, savedAt, kind, dcComponents, problemText }) => ({
    id, title, description, category, tab: SOLVER_TAB[kind], savedAt, inputs: { kind, dcComponents, problemText },
  }));
  const { results } = await env.DB.prepare(
    `INSERT INTO saved_problems (id, user_id, title, description, category, solver_tab, inputs, created_at)
     SELECT value ->> 'id', ?1, value ->> 'title', value ->> 'description', value ->> 'category', value ->> 'tab', value -> 'inputs', value ->> 'savedAt'
     FROM json_each(?2) WHERE true
     ON CONFLICT (user_id, id) DO NOTHING RETURNING id`,
  ).bind(user.id, JSON.stringify(rows)).all();
  return json({ added: results.length, skipped: rows.length - results.length });
}

export async function deleteSaved(req: Request, env: Env, id: string): Promise<Response> {
  const user = await requireUser(req, env);
  await env.DB.prepare('DELETE FROM saved_problems WHERE user_id = ? AND id = ?').bind(user.id, id).run();
  return json({ ok: true });
}

const count = z.number().int().min(0).max(100_000);

export async function examHistory(req: Request, env: Env): Promise<Response> {
  const user = await requireUser(req, env);
  if (req.method === 'GET') {
    const { results } = await env.DB.prepare(
      'SELECT id, score, total, percentage, topics, duration_seconds, created_at FROM exam_history WHERE user_id = ? ORDER BY created_at DESC LIMIT 100',
    ).bind(user.id).all<{ topics: string | null }>();
    return json({ items: results.map(r => ({ ...r, topics: JSON.parse(r.topics ?? 'null') })) });
  }
  const body = z.object({ score: count, total: count.min(1), topics: z.array(z.string().max(100)).max(50).default([]), durationSeconds: count.optional() })
    .refine(b => b.score <= b.total).safeParse(await readBody(req, 10_000));
  if (!body.success) throw new RequestError(400, 'That exam result is not valid.');
  const { score, total, topics, durationSeconds } = body.data;
  await env.DB.prepare('INSERT INTO exam_history (user_id, score, total, percentage, topics, duration_seconds) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(user.id, score, total, (100 * score) / total, JSON.stringify(topics), durationSeconds ?? null).run();
  return json({ ok: true }, 201);
}

const benchmarkBody = z.object({
  runType: z.string().min(1).max(40).default('full'),
  passed: count, failed: count, errors: count,
  durationMs: z.number().min(0).max(1e9),
  results: z.array(z.record(z.string(), z.unknown())).max(200),
});

export async function benchmarkRuns(req: Request, env: Env): Promise<Response> {
  const user = await requireAdmin(req, env);
  if (req.method === 'GET') {
    const { results } = await env.DB.prepare(
      'SELECT id, run_type, total_tests, passed, failed, errors, accuracy, duration_ms, solver_version, created_at FROM benchmark_runs ORDER BY created_at DESC LIMIT 50',
    ).all();
    return json({ items: results });
  }
  const body = benchmarkBody.safeParse(await readBody(req, 500_000));
  if (!body.success) throw new RequestError(400, 'That test report is not valid.');
  const { runType, passed, failed, errors, durationMs, results } = body.data;
  const total = passed + failed + errors;
  await env.DB.prepare(
    'INSERT INTO benchmark_runs (user_id, run_type, total_tests, passed, failed, errors, accuracy, duration_ms, results) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
  ).bind(user.id, runType, total, passed, failed, errors, total ? (100 * passed) / total : 0, Math.round(durationMs), JSON.stringify(results)).run();
  return json({ ok: true }, 201);
}
