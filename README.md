# Circuit Sage

Circuit Sage is a circuit-analysis helper for electrical engineering students. You enter a circuit as a list of parts and node numbers, and it solves it step by step, then checks the answer a second way before marking it Verified.

## What it solves

- DC circuits by nodal analysis
- Mesh analysis for a row of meshes
- AC phasors for series and parallel circuits
- First-order RC and RL transients
- Tested second-order RLC cases
- Bode samples and Laplace transforms with distinct poles
- Quick calculators (Ohm's law and similar)
- Typed problem text ("Snap & Solve"), when every value and connection is present

Anything it cannot check is shown as withheld or Coming Soon instead of a guessed answer. Photo upload, Fourier series and practice exams stay off until they pass the same checks.

## How answers are checked

Each DC answer is solved twice, once with modified nodal analysis and once with a separate branch-tableau method, and must satisfy Kirchhoff's current law and power balance. Transient and RLC answers are checked for KCL/KVL residuals and continuity. An answer that fails a check is not shown as Verified.

## Running it

Requires Node.js 20 or later.

```sh
npm install
npm run dev      # http://localhost:8080 by default
npm test         # unit and requirement tests
npm run build    # production build in dist/
```

Sign-in and saved work use Supabase. The browser only holds the public Supabase URL and publishable key (`.env`); private keys stay on the server.

## Status

Pre-release. Pricing is shown but nothing is on sale. Admin tools are disabled until they are tested end to end.

Built with [Lovable](https://lovable.dev/projects/574529b6-9d9a-46c2-8cbc-00c5bd1e29be).
