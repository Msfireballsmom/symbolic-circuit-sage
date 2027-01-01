# Circuit Sage

Verified step-by-step circuit analysis for engineering students.

Working solvers: DC nodal, mesh, AC phasors, first-order RC/RL, tested RLC cases, Bode, Laplace, quick calculators, homework checks, and confirmed text problems. A number is shown only after an independent check.

Accounts are optional: they keep saved problems and allow reading a circuit from a photo. Sales and payments stay off until they are approved. Fourier and practice exams are not part of the current release.

## Development

```sh
npm i
npm run dev
npm test
npm run typecheck
npm run build
```

`npm run dev` serves the pages only. For the API as well, build and then run:

```sh
npx wrangler d1 migrations apply circuit-sage --local
npx wrangler dev --var FINGERPRINT_KEY:local-only
```

Photo reading in `wrangler dev` uses the account's real Workers AI allowance.

Public pages: `/`, `/tools`, `/guides`, `/referrals`. Solvers live at `/app`.

## Hosting

Work on and deploy from the `cloudflare` branch. Do not push this work to `main`: a Lovable project copies every push to `main`.

Everything runs on Cloudflare's free plan as the Worker `circuit-sage`: static files, the API in `worker/`, and a D1 database of the same name.

```sh
npx wrangler d1 migrations apply circuit-sage --remote   # only when migrations/ has a new file
npm run deploy
npx wrangler rollback <version id>
```

`FINGERPRINT_KEY` is a random Worker secret. Changing it only resets guest runs and sign-in attempt counts.

To make someone an administrator, have them sign up first, then run:

```sh
npx wrangler d1 execute circuit-sage --remote --command "INSERT INTO user_roles (user_id, role) SELECT id, 'admin' FROM users WHERE email = 'their@email'"
```
