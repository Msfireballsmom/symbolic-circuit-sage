# Circuit Sage

Verified step-by-step circuit analysis for engineering students.

Working solvers: DC nodal, mesh, AC phasors, first-order RC/RL, tested RLC cases, Bode, Laplace, quick calculators, homework checks, and confirmed text problems. A number is shown only after an independent check.

Sales, sign-in, and payments stay off until they are approved. Photo upload, Fourier, and practice exams are not part of the current release.

## Development

```sh
npm i
npm run dev
npm test
npx tsc -p tsconfig.app.json --noEmit
npm run build
```

Public pages: `/`, `/tools`, `/guides`, `/referrals`. Solvers live at `/app`.
