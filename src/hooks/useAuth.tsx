import { createContext, useContext, useState, ReactNode } from "react";
import type { TierKey } from "@/lib/tier-config";

export interface User { id: string; email?: string }

interface Profile {
  id: string;
  email: string | null;
  full_name: string | null;
  subscription_tier: "free" | "pro";
  stripe_customer_id: string | null;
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
  refreshProfile: () => Promise<void>;
  refreshSubscription: () => Promise<void>;
  incrementSolve: () => Promise<boolean>;
  enterTestMode: (tier: "free" | "pro") => void;
  exitTestMode: () => void;
}

/** Test personas unlock Pro on the device only. Keep them out of published builds. */
export const TEST_MODE_ENABLED =
  import.meta.env.DEV || import.meta.env.VITE_ENABLE_TEST_MODE === "true";

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const TEST_PRO_PROFILE: Profile = {
  id: "test-pro-user",
  email: "pro@circuitsage.test",
  full_name: "Alex Engineer (Pro)",
  subscription_tier: "pro",
  stripe_customer_id: "cus_test_pro",
};

const TEST_FREE_PROFILE: Profile = {
  id: "test-free-user",
  email: "student@circuitsage.test",
  full_name: "Jordan Student (Free)",
  subscription_tier: "free",
  stripe_customer_id: null,
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const dailySolves = 0;
  const loading = false;
  const [isTestMode, setIsTestMode] = useState(false);
  const [testTier, setTestTier] = useState<"free" | "pro" | null>(null);
  const isAdmin = false;

  // There is no account service behind the site right now, so nobody is signed in and nothing is sent anywhere.
  const off = new Error("Sign-in is turned off for now.");
  const signUp = async (_email: string, _password: string, _fullName: string) => ({ error: off });
  const signIn = async (_email: string, _password: string) => ({ error: off });
  const refreshProfile = async () => {};
  const refreshSubscription = async () => {};
  const incrementSolve = async () => false;

  const signOut = async () => {
    if (isTestMode) exitTestMode();
  };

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
      signUp, signIn, signOut, refreshProfile, refreshSubscription, incrementSolve,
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
