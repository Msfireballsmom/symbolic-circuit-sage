# Engineering rules
- Accounts are optional and always on; plan locks, the free-run meter, pricing and checkout open together behind one billing flag in feature-flags. While it is off, no solver is locked for anyone.
- ET310 coverage uses a shared original parameterized case corpus for automated tests and live developer checks, so course certification reflects the same numerical evidence rather than a static label.
- RLC verification separates physical KCL/KVL/continuity residuals from finite-time settling; reject physical failures and withhold Verified status when endpoint residuals fail.
- RLC automatic horizons live in a pure settling module and must pass the unchanged solver audit; physically valid short runs show only waveforms/residuals with an audited extension action.
- Parallel voltage-step RLC is rejected until the source connection is explicitly modeled, because the previous finite-current assumption contradicted ideal-source physics.
- Run the entire automated suite after changes; then run `npm run build` and check its output before deploying.
- Verify canonical DC with a separately implemented branch tableau, then KCL and power residuals; independent formulations catch stamping errors without trusting solver labels.
- Confirmed extraction is the only Snap solve path; missing fields and unsupported methods/components block the whole answer rather than dropping parts.
- The pure answer guard precedes certified presentation and completion metering: source-less operating-point questions are refused without blocking initial-conditioned transient questions or guessing resistance terminals.
- AI endpoints validate the session, the admin role for generation, bounded schemas and atomic request budgets before calling Workers AI. worker/ai.ts also sets aside each request's worst-case cost against a site-wide daily cap, which keeps the site inside the free allowance; do not raise it past 10,000 neurons.
- Export verification defaults to unverified and is explicitly passed only by a checked result; escaped user content prevents executable export HTML.
- Visible unverified workflows are replaced by the central availability policy with no numerical or grading actions.
- Confirmed network equivalents require an explicit output node; transient targets follow the storage element, and power requests return watts rather than branch current.
- Public information and not-found pages share PublicPage and SiteFooter; centralize the support address in site-config so navigation and contact availability stay consistent.
- The listed Snap & Solve examples must pass the confirmed pipeline and render a certified answer; retain removed examples as historical regression fixtures to preserve numeric and refusal coverage.
- PWA offline support uses vite-plugin-pwa generateSW and one guarded registrar; development, embedded or hosted previews, and ?sw=off unregister /sw.js, navigations use network-first, and OAuth/API calls stay outside app-shell caching.

## Backend
- Everything runs on Cloudflare's free plan: static files, a Worker on /api/* (worker/), one Durable Object that runs the API because password hashing needs more CPU than a free Worker gets, D1 for data (migrations/), and Workers AI.
- Passwords are salted scrypt hashes; session tokens are stored only as SHA-256 hashes. Guest and attempt keys are keyed hashes. Never log or return any of them.
- subscription_tier, stripe_customer_id and user_roles are never set from a request body. There is no route that grants a role; use a D1 command (README).
- daily_solves.solve_count changes only through /api/increment-daily-solve. guest_solves matters only while plans are on sale.
- A Stripe customer is found only by the ID saved on the account, never by email: addresses are not confirmed.
- Checkout needs CHECKOUT_ENABLED "true", ALLOWED_PRICE_IDS and a STRIPE_SECRET_KEY secret in the Worker, and VITE_BILLING_ENABLED in the build. Leave all of them off until the owner approves.
- A Cloudflare rollback cannot cross a change to the "migrations" list in wrangler.jsonc.
