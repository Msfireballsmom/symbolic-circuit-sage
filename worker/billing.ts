import { z } from 'zod';
import { requireUser } from './auth';
import type { Env, SessionUser } from './env';
import { RequestError, json, readBody } from './http';

const STRIPE_VERSION = '2025-08-27.basil';
type Customer = { stripe_customer_id: string | null };

/** Off unless the switch is exactly "true" and every setting is present. Stripe is never contacted before this passes. */
function requireCheckout(env: Env): string {
  if (env.CHECKOUT_ENABLED !== 'true' || !env.STRIPE_SECRET_KEY || !env.SITE_URL) throw new RequestError(503, 'Checkout is unavailable.');
  return env.STRIPE_SECRET_KEY;
}

async function stripe<T>(key: string, method: 'GET' | 'POST', path: string, params: Record<string, string>, failure: string, idempotencyKey?: string): Promise<T> {
  const query = new URLSearchParams(params).toString();
  let response: Response;
  try {
    response = await fetch(`https://api.stripe.com/v1/${path}${method === 'GET' ? `?${query}` : ''}`, {
      method,
      headers: {
        Authorization: `Bearer ${key}`,
        'Stripe-Version': STRIPE_VERSION,
        ...(method === 'POST' ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}),
        ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
      },
      body: method === 'POST' ? query : undefined,
    });
  } catch {
    throw new RequestError(502, failure);
  }
  if (!response.ok) {
    console.error('[circuit-sage] stripe', path, response.status);
    throw new RequestError(502, failure);
  }
  return response.json<T>();
}

/**
 * Only the customer this site made for the account counts. Email is never used to look one up:
 * addresses are not confirmed, so that could open someone else's billing.
 */
const savedCustomer = async (env: Env, user: SessionUser) =>
  (await env.DB.prepare('SELECT stripe_customer_id FROM profiles WHERE id = ?').bind(user.id).first<Customer>())?.stripe_customer_id ?? null;

export async function createCheckout(req: Request, env: Env): Promise<Response> {
  const key = requireCheckout(env);
  const user = await requireUser(req, env);
  const body = z.object({ priceId: z.string() }).safeParse(await readBody(req, 2000));
  const allowed = env.ALLOWED_PRICE_IDS.split(',').map(id => id.trim()).filter(Boolean);
  if (!body.success || !allowed.includes(body.data.priceId)) throw new RequestError(400, 'This price is not for sale.');
  const failure = 'Checkout is unavailable.';
  let customer = await savedCustomer(env, user);
  if (!customer) {
    customer = (await stripe<{ id: string }>(key, 'POST', 'customers', { email: user.email, 'metadata[user_id]': user.id }, failure, `circuit-sage-customer-${user.id}`)).id;
    await env.DB.prepare('UPDATE profiles SET stripe_customer_id = ? WHERE id = ?').bind(customer, user.id).run();
  }
  const session = await stripe<{ url: string }>(key, 'POST', 'checkout/sessions', {
    customer, mode: 'subscription', 'line_items[0][price]': body.data.priceId, 'line_items[0][quantity]': '1',
    success_url: `${env.SITE_URL}/?checkout=success`, cancel_url: `${env.SITE_URL}/pricing?checkout=cancelled`,
  }, failure);
  return json({ url: session.url });
}

export async function customerPortal(req: Request, env: Env): Promise<Response> {
  const key = requireCheckout(env);
  const user = await requireUser(req, env);
  const customer = await savedCustomer(env, user);
  if (!customer) throw new RequestError(404, 'This account has no billing to manage.');
  const session = await stripe<{ url: string }>(key, 'POST', 'billing_portal/sessions', { customer, return_url: `${env.SITE_URL}/` }, 'Billing is unavailable.');
  return json({ url: session.url });
}

interface Subscriptions { data: { items: { data: { current_period_end: number; price: { id: string; product: string } }[] } }[] }

export async function checkSubscription(req: Request, env: Env): Promise<Response> {
  const user = await requireUser(req, env);
  const none = { subscribed: false, product_id: null, price_id: null, subscription_end: null };
  if (env.CHECKOUT_ENABLED !== 'true') return json(none);
  const key = requireCheckout(env);
  const customer = await savedCustomer(env, user);
  if (!customer) return json(none);
  const found = await stripe<Subscriptions>(key, 'GET', 'subscriptions', { customer, status: 'active', limit: '1' }, 'Subscription check failed.');
  const item = found.data[0]?.items.data[0];
  return json(item ? {
    subscribed: true, product_id: item.price.product, price_id: item.price.id,
    subscription_end: new Date(item.current_period_end * 1000).toISOString(),
  } : none);
}
