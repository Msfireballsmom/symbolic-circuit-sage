/** Public support address. Leave empty until the owner sets one; the Contact page then says support email is coming soon. */
export const SUPPORT_EMAIL = "";
export const SITE_NAME = "Circuit Sage";
export const COPYRIGHT_LINE = "© 2026 Barbi Hartl · Traverse City, Michigan";
export const SOLVER_PATH = "/app";
/** Set this to the published HTTPS origin before Play submission and sitemap pings. */
export const PUBLIC_SITE_ORIGIN = "";

export const PUBLIC_ROUTES = [
  "/",
  "/app",
  "/tools",
  "/tools/ac-phasor",
  "/tools/rlc-resonance",
  "/tools/bode-plot",
  "/tools/thevenin",
  "/tools/impedance",
  "/guides",
  "/guides/ac-phasors",
  "/guides/rlc-resonance",
  "/guides/thevenin",
  "/guides/nodal-analysis",
  "/guides/rc-rl-transients",
  "/guides/rlc-transients",
  "/guides/bode-plots",
  "/guides/laplace-transforms",
  "/referrals",
  "/contact",
  "/privacy",
  "/terms",
] as const;
