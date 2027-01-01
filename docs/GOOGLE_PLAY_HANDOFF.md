# Google Play handoff for Circuit Sage

This document is for David’s Google Play Console. Do **not** publish the listing publicly and do **not** turn on real payments until Barbi approves.

`PAYMENTS_ENABLED` and `SALES_UI_ENABLED` stay `false` in `src/lib/feature-flags.ts`. Every working solver currently runs free with no account. An optional account keeps saved problems and allows reading a circuit from a photo.

## Store listing (ASO)

**Title (30 characters max):** `Circuit Sage: Exam Solver`

**Short description (80 characters max):** `Verified AC, RLC, Bode, Laplace and nodal solutions for exams.`

**Full description:**

```
Circuit Sage helps engineering students check circuit homework with step-by-step solutions.

Working solvers:
• DC nodal analysis
• Mesh analysis for a row of resistive meshes
• Series and parallel AC phasors
• First-order RC and RL transients
• Tested series and parallel RLC cases
• Bode samples for RC and series RLC filters
• Distinct-pole Laplace inversion
• Quick Ohm, divider, power, and Thévenin calculators
• Homework numeric checks
• Confirmed text problems
• AC power triangle: P, Q, S, and power factor
• RLC resonance, Q-factor, and bandwidth
• Complex impedance networks
• Bode magnitude and phase key points
• Laplace poles, zeros, DC gain, and stability

A number is shown only after an independent check. If the circuit is incomplete or outside the tested scope, the answer is withheld.

Fourier series and practice exams are not part of this release.

No account is needed, and without one your problems stay in the browser. With a free account you can keep saved problems and read a circuit from a photo. AI reads the photo and can make mistakes, so you confirm every part before anything is solved.
```

**Keyword targets:** circuit solver, nodal analysis, AC phasor, complex impedance, power factor, RC transient, RL transient, RLC resonance, Q factor, Bode plot, Laplace transform, Thevenin equivalent, voltage divider, engineering homework, circuit analysis app

**Full description character budget:** keep the Play full description at or under 4,000 characters. The listing above is the submission text.

## Screenshot shot-list and captions

1. Landing page — “Verified circuit solutions for exam week”
2. DC nodal divider showing 8 V — “Independent KCL and power checks before any number”
3. AC phasor with |Z|, P, Q, S, pf — “AC power triangle after a time-domain audit”
4. RLC resonance f0, Q, BW — “Resonance numbers from two agreeing formulas”
5. Bode key-point table — “Magnitude and phase at checked frequencies”
6. Laplace poles and stability — “Poles, zeros, DC gain, and BIBO stability”
7. Withheld ambiguous resistor — “Unclear questions stay withheld”
8. PDF study sheet — “Exam-ready export with real units”

Capture phone screenshots at 1080×1920 or the Play-required phone size. Do not show pricing, checkout, or disabled features.

## TWA verification checklist

- [ ] Published HTTPS origin, not a preview host
- [ ] `manifest.webmanifest` start_url and scope are `/`
- [ ] 192, 512, and maskable icons resolve
- [ ] `/.well-known/assetlinks.json` contains the Play App Signing SHA-256
- [ ] Digital Asset Links tester reports a match for `com.autodration.circuitsage`
- [ ] Offline shell loads `/` after one online visit
- [ ] Internal testing track only
- [ ] Payments remain off

## Data Safety answers

| Question | Answer |
| --- | --- |
| Does the app collect or share user data? | Collects, only from people who make an account. Not shared; Cloudflare processes it for us. No visitor analytics run |
| Account creation | Optional, email and password |
| Personal info | Email address, and a name if given. Used for the account only. Optional, because the account is |
| Photos / files | A circuit photo the person chooses is sent to be read and is not kept (processed ephemerally). Text files stay in the browser |
| App activity | Saved problems and a count of solves per day, for account holders |
| Location | No precise location |
| Financial info | No payments in the current build |
| Data encrypted in transit | Yes, HTTPS on the published site |
| Users can request deletion | Yes: `https://circuitsage.autodration.com/account` deletes the account and everything in it at once, and explains how to ask by email |
| Data sold | No |
| Ads | No |

Hosting notes for the form: Cloudflare hosts the site and may keep standard server logs. Google Fonts receives the font request. Problem text is not sent to Circuit Sage servers unless a signed-in person saves it or types it with a photo.

## Content rating notes

- Educational utility for circuit analysis
- No user-generated public feed
- No violence, sexual content, or gambling
- Academic-integrity reminder: the app is a study aid

Target: Everyone / PEGI 3 equivalent, pending the Play questionnaire.

## Privacy and terms URLs

Use the published HTTPS origin after the site is live. Until then, do not submit the listing.

- Privacy: `https://circuitsage.autodration.com/privacy`
- Terms: `https://circuitsage.autodration.com/terms`
- Contact page: `https://circuitsage.autodration.com/contact`
- Contact: Autodration LLC, Michigan, contact@autodration.com

Do not use a preview host for the Play listing.

## Android TWA / AAB build

Circuit Sage is a PWA. The Play package is a Trusted Web Activity.

1. Publish the web app on HTTPS with `manifest.webmanifest`, `/icon-192.png`, `/icon-512.png`, `/icon-512-maskable.png`, and `/.well-known/assetlinks.json`.
2. Install Bubblewrap: `npm i -g @bubblewrap/cli`
3. `bubblewrap init --manifest https://circuitsage.autodration.com/manifest.webmanifest`
4. Package name: `com.autodration.circuitsage`
5. Build: `bubblewrap build`
6. The signed artifact is `app-release-bundle.aab`
7. Copy the Play App Signing SHA-256 into `public/.well-known/assetlinks.json`, next to the upload-key fingerprint
8. Redeploy the website so Digital Asset Links match the Play certificate
9. In Play Console, create the app, upload the AAB to an **internal testing** track only
10. Do not promote to production until Barbi approves

Capacitor alternative: wrap the production `dist/` build, set the same package name, and produce an AAB with Android Studio. TWA is preferred because the PWA already has the offline shell.

## Payments stay off

Leave `VITE_BILLING_ENABLED` unset and the Worker's `CHECKOUT_ENABLED` at `false`. Stripe checkout code is in `worker/billing.ts`, is unreachable from the UI, and refuses every request while it is off.

Google Play Billing hook, for later:

1. Create Play products only after Barbi approves prices
2. Add a Play Billing client in the TWA/Android wrapper
3. Verify purchases in the Worker
4. Write `subscription_tier` only from that Worker path
5. Then set `VITE_BILLING_ENABLED` and `CHECKOUT_ENABLED` to true

Until then, `/pricing` redirects to the public landing page and no plan cards are shown.

## Before upload checklist

- [ ] Production site is HTTPS and not a preview host
- [ ] Privacy and terms URLs resolve
- [ ] `assetlinks.json` has the real Play SHA-256
- [ ] Internal testing track only
- [ ] Payments remain off
- [ ] Data Safety form matches this document
