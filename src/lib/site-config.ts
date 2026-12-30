/** Public support address. If empty, the Contact page says support email is coming soon. */
export const SUPPORT_EMAIL = "contact@autodration.com";
export const SITE_NAME = "Circuit Sage";
export const COPYRIGHT_LINE = "© 2026 Barbi Hartl · Traverse City, Michigan";
export const SOLVER_PATH = "/app";
/** The public address, used for canonical links. Keep sitemap.xml and robots.txt in step. */
export const PUBLIC_SITE_ORIGIN = "https://circuitsage.autodration.com";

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
