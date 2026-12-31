import { createContext, useCallback, useContext, useEffect, useMemo, useState, ReactNode } from "react";
import { useAuth } from "@/hooks/useAuth";
import { AUTH_ENABLED } from "@/lib/feature-flags";

/**
 * Free monthly full run.
 *
 * Every student — signed in, no subscription — gets one complete end-to-end run
 * per calendar month: snap & solve, parsed component review, the full solution,
 * drawings, homework check, save and export. The meter is only charged once the
 * solve actually completes, never on opening a tab.
 */

interface FreeRunState {
  /** The run has not been used yet this month. */
  available: boolean;
  /** The run was already completed this month. */
  consumed: boolean;
  /** Calendar month the entitlement belongs to, e.g. "2026-08". */
  period: string;
  /** Charge the meter. Call this only after a solve produced a real result. */
  markSolveCompleted: () => void;
}

const FreeRunContext = createContext<FreeRunState | undefined>(undefined);

function currentPeriod(d = new Date()): string {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

function storageKey(userId: string, period: string) {
  return `circuit-sage:free-run:${userId}:${period}`;
}

function readUsed(key: string): boolean {
  try {
    return localStorage.getItem(key) === "used";
  } catch {
    return false;
  }
}

export const FreeRunProvider = ({ children }: { children: ReactNode }) => {
  const { user } = useAuth();
  const period = currentPeriod();
  const userId = user?.id ?? "anonymous";
  const key = storageKey(userId, period);
  // Read during render, so a used run is never shown as available for a moment.
  const [usedKey, setUsedKey] = useState<string | null>(null);
  const consumed = AUTH_ENABLED && (usedKey === key || readUsed(key));

  const markSolveCompleted = useCallback(() => {
    if (!AUTH_ENABLED || consumed) return;
    try {
      localStorage.setItem(key, "used");
    } catch {
      /* storage unavailable — the run still counts for this session */
    }
    setUsedKey(key);
  }, [consumed, key]);

  const value = useMemo<FreeRunState>(
    () => ({ available: !consumed, consumed, period, markSolveCompleted }),
    [consumed, period, markSolveCompleted],
  );

  return <FreeRunContext.Provider value={value}>{children}</FreeRunContext.Provider>;
};

export const useFreeRun = (): FreeRunState => {
  const ctx = useContext(FreeRunContext);
  if (!ctx) throw new Error("useFreeRun must be used within FreeRunProvider");
  return ctx;
};

/** Counts the free run once a solver shows a result. Quick calculators and the reference sheet never call this. */
export const useCountSolve = (finished: boolean): void => {
  const mark = useContext(FreeRunContext)?.markSolveCompleted;
  useEffect(() => {
    if (finished) mark?.();
  }, [finished, mark]);
};
