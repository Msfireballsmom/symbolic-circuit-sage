# Google Play handoff for Circuit Sage

This document is for David’s Google Play Console. Do **not** publish the listing publicly and do **not** turn on real payments until Barbi approves.

`AUTH_ENABLED`, `PAYMENTS_ENABLED`, and `SALES_UI_ENABLED` stay `false` in `src/lib/feature-flags.ts`. Every working solver currently runs free with no account.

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

Photo upload, Fourier series, and practice exams are not part of this release.

Problems stay in the browser. No account is required in the current build.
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

- [ ] Published HTTPS origin, not a Lovable preview host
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
| Does the app collect or share user data? | Yes, limited hosting/analytics on the published website |
| Account creation | No, in the current build |
| Personal info | No name, email, or phone is required |
| Photos / files | Text files only; photo upload is off |
| Location | No precise location |
| Financial info | No payments in the current build |
| Data encrypted in transit | Yes, HTTPS on the published site |
| Users can request deletion | Browser-local saved problems can be deleted in the Saved tab or by clearing site data |
| Data sold | No |
| Ads | No |

Hosting notes for the form: Lovable visitor analytics records page visits without cookies or IP storage. Google Fonts receives the font request. Problem text is not sent to Circuit Sage servers.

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

Do not use a Lovable preview host for the Play listing.

## Android TWA / AAB build

Circuit Sage is a PWA. The Play package is a Trusted Web Activity.

1. Publish the web app on HTTPS with `manifest.webmanifest`, `/icon-192.png`, `/icon-512.png`, `/icon-512-maskable.png`, and `/.well-known/assetlinks.json`.
2. Install Bubblewrap: `npm i -g @bubblewrap/cli`
3. `bubblewrap init --manifest https://circuitsage.autodration.com/manifest.webmanifest`
4. Package name: `com.autodration.circuitsage`
5. Build: `bubblewrap build`
6. The signed artifact is `app-release-bundle.aab`
7. Copy the Play App Signing SHA-256 into `public/.well-known/assetlinks.json`, replacing `REPLACE_WITH_PLAY_APP_SIGNING_SHA256`
8. Redeploy the website so Digital Asset Links match the Play certificate
9. In Play Console, create the app, upload the AAB to an **internal testing** track only
10. Do not promote to production until Barbi approves

Capacitor alternative: wrap the production `dist/` build, set the same package name, and produce an AAB with Android Studio. TWA is preferred because the PWA already has the offline shell.

## Payments stay off

Leave `PAYMENTS_ENABLED = false` and `AUTH_ENABLED = false`. Stripe checkout code remains in the repo and is unreachable from the UI.

Google Play Billing hook, for later:

1. Create Play products only after Barbi approves prices
2. Add a Play Billing client in the TWA/Android wrapper
3. Verify purchases on a service-role backend
4. Write `subscription_tier` only from that service-role path
5. Then set `AUTH_ENABLED`, `PAYMENTS_ENABLED`, and `SALES_UI_ENABLED` to true

Until then, `/pricing` redirects to the public landing page and no plan cards are shown.

## Before upload checklist

- [ ] Production site is HTTPS and not a preview host
- [ ] Privacy and terms URLs resolve
- [ ] `assetlinks.json` has the real Play SHA-256
- [ ] Internal testing track only
- [ ] Payments remain off
- [ ] Data Safety form matches this document
