import { DurableObject } from 'cloudflare:workers';
import { circuitExtract, generateTestProblem } from './ai';
import { deleteAccount, me, signIn, signOut, signUp } from './auth';
import { checkSubscription, createCheckout, customerPortal } from './billing';
import type { Env } from './env';
import { RequestError, errorResponse, json } from './http';
import { addSaved, benchmarkRuns, deleteSaved, examHistory, guestSolve, incrementDailySolve, listSaved } from './records';

type Handler = (req: Request, env: Env) => Promise<Response>;

const ROUTES: Record<string, Handler> = {
  'GET /api/me': me,
  'POST /api/sign-up': signUp,
  'POST /api/sign-in': signIn,
  'POST /api/sign-out': signOut,
  'POST /api/delete-account': deleteAccount,
  'POST /api/increment-daily-solve': incrementDailySolve,
  'GET /api/guest-solve': guestSolve,
  'POST /api/guest-solve': guestSolve,
  'GET /api/saved-problems': listSaved,
  'POST /api/saved-problems': addSaved,
  'GET /api/exam-history': examHistory,
  'POST /api/exam-history': examHistory,
  'GET /api/benchmark-runs': benchmarkRuns,
  'POST /api/benchmark-runs': benchmarkRuns,
  'POST /api/circuit-extract': circuitExtract,
  'POST /api/generate-test-problems': generateTestProblem,
  'POST /api/create-checkout': createCheckout,
  'POST /api/customer-portal': customerPortal,
  'POST /api/check-subscription': checkSubscription,
};

async function handle(req: Request, env: Env): Promise<Response> {
  try {
    const url = new URL(req.url);
    // Changes are accepted only from the site's own pages, so another site cannot act for a signed-in person.
    if (req.method !== 'GET' && req.headers.get('Origin') !== url.origin) throw new RequestError(403, 'This request did not come from the Circuit Sage site.');
    const route = ROUTES[`${req.method} ${url.pathname}`];
    if (route) return await route(req, env);
    const saved = url.pathname.match(/^\/api\/saved-problems\/([^/]{1,300})$/);
    if (saved && req.method === 'DELETE') return await deleteSaved(req, env, decodeURIComponent(saved[1]));
    return json({ error: 'Not found.' }, 404);
  } catch (error) {
    return errorResponse(error);
  }
}

/**
 * Runs the API. The free plan gives a plain Worker 10 ms of CPU per request, too little to hash a
 * password properly; a Durable Object gets 30 seconds. Data lives in D1, not here.
 */
export class CircuitSageApi extends DurableObject<Env> {
  fetch(req: Request): Promise<Response> {
    return handle(req, this.env);
  }
}

export default {
  async fetch(req, env) {
    if (!new URL(req.url).pathname.startsWith('/api/')) return json({ error: 'Not found.' }, 404);
    try {
      return await env.API.get(env.API.idFromName('api')).fetch(req);
    } catch {
      return json({ error: 'The account service is busy. Try again in a moment.' }, 503);
    }
  },
} satisfies ExportedHandler<Env>;
