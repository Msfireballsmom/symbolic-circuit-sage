/**
 * One build setting opens sign-in, plan locks, the pricing page and checkout together.
 * It stays off until billing is approved, so nobody is locked out of a plan they cannot buy.
 */
const BILLING_ENABLED = import.meta.env.VITE_BILLING_ENABLED === "true";
/** Shows every sign-in surface. */
export const AUTH_ENABLED: boolean = BILLING_ENABLED;
/** Locks paid solvers by plan and allows checkout. */
export const PAYMENTS_ENABLED: boolean = BILLING_ENABLED;
/** Shows the pricing page and the links to it. */
export const SALES_UI_ENABLED: boolean = BILLING_ENABLED;
