// Stripe tier configuration. Price IDs come from the environment (see .env.example); an unset one is blank and cannot be bought.
export const TIERS = {
  student: {
    name: "Student",
    price: "$6.99",
    priceAmount: 6.99,
    interval: "mo",
    price_id: import.meta.env.VITE_STRIPE_PRICE_STUDENT ?? "",
    solvesPerDay: Infinity,
    description: "Or $39.99 a year.",
    features: [
      "DC nodal analysis",
      "First-order RC/RL transients",
      "Second-order RLC",
      "Step-by-step solutions",
      "Browser-local saved problems",
    ],
    excluded: [],
  },
  pro: {
    name: "Pro",
    price: "$11.99",
    priceAmount: 11.99,
    interval: "mo",
    price_id: import.meta.env.VITE_STRIPE_PRICE_PRO ?? "",
    solvesPerDay: Infinity,
    popular: true,
    description: "",
    features: [
      "DC nodal analysis",
      "First-order RC/RL transients",
      "Second-order RLC",
      "Step-by-step solutions",
      "Browser-local saved problems",
      "Snap & Solve — confirmed text only",
      "PDF export — full step-by-step derivation",
    ],
    excluded: [],
  },
  team: {
    name: "Team",
    price: "$5.00",
    priceAmount: 5,
    interval: "seat/mo",
    price_id: import.meta.env.VITE_STRIPE_PRICE_TEAM ?? "",
    solvesPerDay: Infinity,
    description: "",
    features: [
      "Everything in Pro for each seat",
    ],
    excluded: [],
  },
} as const;

export type TierKey = keyof typeof TIERS;

// Map price_id → tier key, skipping prices that are not set. The yearly Student price is the same plan.
export const PRICE_TO_TIER: Record<string, TierKey> = Object.fromEntries(
  [
    ...Object.entries(TIERS).map(([key, tier]) => [tier.price_id, key]),
    [import.meta.env.VITE_STRIPE_PRICE_STUDENT_YEARLY ?? "", "student"],
  ].filter(([priceId]) => priceId)
) as Record<string, TierKey>;

// Feature access by tier
export const TIER_ACCESS = {
  guest: { solves: 1, lifetime: true },
  free: { solves: 0 },
  student: { solves: Infinity },
  pro: { solves: Infinity },
  team: { solves: Infinity },
} as const;

// Which tabs need which minimum tier. Quick calculators and the reference sheet stay free.
export const TAB_TIER_REQUIREMENTS: Record<string, TierKey> = {
  dc: "student",
  mesh: "student",
  transient: "student",
  rlc: "student",
  ac: "student",
  laplace: "pro",
  fourier: "pro",
  bode: "pro",
  sage: "pro",
  exam: "student",
  homework: "pro",
  saved: "student",
};

// Tier hierarchy for comparison
const TIER_ORDER: TierKey[] = ["student", "pro", "team"];

export function tierMeetsRequirement(userTier: TierKey | "free" | null, requiredTier: TierKey): boolean {
  if (!userTier || userTier === "free") return false;
  const userIdx = TIER_ORDER.indexOf(userTier as TierKey);
  const reqIdx = TIER_ORDER.indexOf(requiredTier);
  if (userIdx === -1) return false;
  return userIdx >= reqIdx;
}
