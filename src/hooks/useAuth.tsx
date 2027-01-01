import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from "react";
import { callApi } from "@/lib/api";
import { AUTH_ENABLED, PAYMENTS_ENABLED } from "@/lib/feature-flags";
import { PRICE_TO_TIER, type TierKey } from "@/lib/tier-config";
import { errorMessage } from "@/lib/utils";

export interface User { id: string; email?: string }

interface Profile {
  id: string;
  email: string | null;
  full_name: string | null;
  subscription_tier: "free" | "pro";
}

interface Subscription {
  subscribed: boolean;
  tier: TierKey | null;
  subscriptionEnd: string | null;
}

interface AuthContextType {
  user: User | null;
  profile: Profile | null;
  subscription: Subscription | null;
  dailySolves: number;
  isPro: boolean;
  isAdmin: boolean;
  loading: boolean;
  isTestMode: boolean;
  testTier: "free" | "pro" | null;
  signUp: (email: string, password: string, fullName: string) => Promise<{ error: Error | null }>;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  deleteAccount: (password: string) => Promise<{ error: Error | null }>;
  refreshProfile: () => Promise<void>;
  refreshSubscription: () => Promise<void>;
  incrementSolve: () => Promise<boolean>;
  enterTestMode: (tier: "free" | "pro") => void;
  exitTestMode: () => void;
}

/** Test personas unlock Pro on the device only. Keep them out of published builds. */
export const TEST_MODE_ENABLED =
  import.meta.env.DEV || import.meta.env.VITE_ENABLE_TEST_MODE === "true";

/** What the API returns about the signed-in person. */
interface Account {
  user: User | null;
  profile?: Profile | null;
  isAdmin?: boolean;
  dailySolves?: number;
}

/**
 * Set while someone is signed in on this device, so guests never cause a request.
 * It grants nothing: the session itself is in a cookie that scripts cannot read.
 */
const SIGNED_IN_HINT = "circuit-sage:signed-in";
const hasHint = () => {
  try { return localStorage.getItem(SIGNED_IN_HINT) === "1"; } catch { return false; }
};
const setHint = (on: boolean) => {
  try { if (on) localStorage.setItem(SIGNED_IN_HINT, "1"); else localStorage.removeItem(SIGNED_IN_HINT); } catch { /* storage blocked: sign-in lasts until the page closes */ }
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const TEST_PRO_PROFILE: Profile = {
  id: "test-pro-user",
  email: "pro@circuitsage.test",
  full_name: "Alex Engineer (Pro)",
  subscription_tier: "pro",
};

const TEST_FREE_PROFILE: Profile = {
  id: "test-free-user",
  email: "student@circuitsage.test",
  full_name: "Jordan Student (Free)",
  subscription_tier: "free",
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [dailySolves, setDailySolves] = useState(0);
  const [loading, setLoading] = useState(() => AUTH_ENABLED && hasHint());
  const [isTestMode, setIsTestMode] = useState(false);
  const [testTier, setTestTier] = useState<"free" | "pro" | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const show = useCallback((account: Account) => {
    setUser(account.user);
    setProfile(account.profile ?? null);
    setIsAdmin(account.isAdmin === true);
    setDailySolves(account.dailySolves ?? 0);
    if (!account.user) setSubscription(null);
    setHint(!!account.user);
  }, []);

  const refreshProfile = useCallback(async () => {
    show(await callApi<Account>("me", undefined, "GET"));
  }, [show]);

  const refreshSubscription = useCallback(async () => {
    if (!PAYMENTS_ENABLED) return;
    const found = await callApi<{ subscribed: boolean; price_id: string | null; subscription_end: string | null }>("check-subscription");
    setSubscription({
      subscribed: found.subscribed,
      tier: found.price_id ? PRICE_TO_TIER[found.price_id] ?? null : null,
      subscriptionEnd: found.subscription_end,
    });
  }, []);

  // Restores the session after a reload.
  useEffect(() => {
    if (!AUTH_ENABLED || !hasHint()) return;
    refreshProfile()
      .then(refreshSubscription)
      .catch(() => { /* offline: the solvers still work, and the next visit tries again */ })
      .finally(() => setLoading(false));
  }, [refreshProfile, refreshSubscription]);

  const enter = async (path: string, body: object) => {
    try {
      show(await callApi<Account>(path, body));
    } catch (error) {
      return { error: new Error(errorMessage(error)) };
    }
    await refreshSubscription().catch(() => {});
    return { error: null };
  };
  const signUp = (email: string, password: string, fullName: string) => enter("sign-up", { email, password, fullName });
  const signIn = (email: string, password: string) => enter("sign-in", { email, password });

  const signOut = async () => {
    if (isTestMode) return exitTestMode();
    await callApi("sign-out");
    show({ user: null });
  };

  const deleteAccount = async (password: string) => {
    try {
      await callApi("delete-account", { password });
    } catch (error) {
      return { error: new Error(errorMessage(error)) };
    }
    show({ user: null });
    return { error: null };
  };

  const signedInId = isTestMode ? null : user?.id ?? null;
  const incrementSolve = useCallback(async () => {
    if (!signedInId) return false;
    try {
      const { solveCount } = await callApi<{ solveCount: number }>("increment-daily-solve");
      setDailySolves(solveCount);
      return true;
    } catch {
      return false; // The count is a courtesy; a missed one must not interrupt a solved problem.
    }
  }, [signedInId]);

  const enterTestMode = (tier: "free" | "pro") => {
    if (!TEST_MODE_ENABLED) return;
    setIsTestMode(true);
    setTestTier(tier);
    setProfile(tier === "pro" ? TEST_PRO_PROFILE : TEST_FREE_PROFILE);
    setUser({ id: tier === "pro" ? "test-pro-user" : "test-free-user" } as User);
    setSubscription(tier === "pro" ? { subscribed: true, tier: "pro", subscriptionEnd: null } : null);
  };

  const exitTestMode = () => {
    setIsTestMode(false);
    setTestTier(null);
    setProfile(null);
    setUser(null);
    setSubscription(null);
  };

  const isPro = isTestMode
    ? testTier === "pro"
    : (subscription?.tier === "pro" || subscription?.tier === "team");

  return (
    <AuthContext.Provider value={{
      user, profile, subscription, dailySolves,
      isPro, isAdmin, loading, isTestMode, testTier,
      signUp, signIn, signOut, deleteAccount, refreshProfile, refreshSubscription, incrementSolve,
      enterTestMode, exitTestMode,
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
};

/** The signed-in person, or null for guests and test personas. Safe to use outside the provider. */
export const useAccountId = (): string | null => {
  const ctx = useContext(AuthContext);
  return ctx && !ctx.isTestMode ? ctx.user?.id ?? null : null;
};
