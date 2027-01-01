export interface Env {
  DB: D1Database;
  AI: Ai;
  API: DurableObjectNamespace;
  /** Checkout stays off unless this is exactly "true". */
  CHECKOUT_ENABLED: string;
  SITE_URL: string;
  /** Comma-separated Stripe price IDs that may be bought. */
  ALLOWED_PRICE_IDS: string;
  /** Random secret for keyed hashes of guest and sign-in attempt keys. */
  FINGERPRINT_KEY: string;
  /** Not set while checkout is off. */
  STRIPE_SECRET_KEY?: string;
}

export interface SessionUser {
  id: string;
  email: string;
  tokenHash: string;
}
