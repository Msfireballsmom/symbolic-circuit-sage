// Stripe tier configuration. Price IDs come from the environment (see .env.example); an unset one is blank and cannot be bought.
export const TIERS = {
  basic: {
    name: "Basic",
    price: "$7.99",
    priceAmount: 7.99,
    interval: "mo",
    price_id: import.meta.env.VITE_STRIPE_PRICE_BASIC ?? "",
    solvesPerDay: 5,
    description: "",
    features: [
      "Reference sheet",
      "Step-by-step solutions",
    ],
    excluded: [],
  },
  student: {
    name: "Student",
    price: "$11.99",
    priceAmount: 11.99,
    interval: "mo",
    price_id: import.meta.env.VITE_STRIPE_PRICE_STUDENT ?? "",
    solvesPerDay: Infinity,
    description: "",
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
    price: "$15.99",
    priceAmount: 15.99,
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
    price: "$89.99",
    priceAmount: 89.99,
    interval: "mo",
    price_id: import.meta.env.VITE_STRIPE_PRICE_TEAM ?? "",
    solvesPerDay: Infinity,
    description: "",
    features: [],
    excluded: [],
  },
} as const;

export type TierKey = keyof typeof TIERS;

// Map price_id → tier key, skipping prices that are not set
export const PRICE_TO_TIER: Record<string, TierKey> = Object.fromEntries(
  Object.entries(TIERS).filter(([, tier]) => tier.price_id).map(([key, tier]) => [tier.price_id, key as TierKey])
) as Record<string, TierKey>;

// Feature access by tier
export const TIER_ACCESS = {
  guest: { solves: 1, lifetime: true },
  free: { solves: 0 },
  basic: { solves: 5 },
  student: { solves: Infinity },
  pro: { solves: Infinity },
  team: { solves: Infinity },
} as const;

// Which tabs are gated by which minimum tier
export const TAB_TIER_REQUIREMENTS: Record<string, TierKey> = {
  quick: "basic",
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
const TIER_ORDER: TierKey[] = ["basic", "student", "pro", "team"];

export function tierMeetsRequirement(userTier: TierKey | "free" | null, requiredTier: TierKey): boolean {
  if (!userTier || userTier === "free") return false;
  const userIdx = TIER_ORDER.indexOf(userTier as TierKey);
  const reqIdx = TIER_ORDER.indexOf(requiredTier);
  if (userIdx === -1) return false;
  return userIdx >= reqIdx;
}
