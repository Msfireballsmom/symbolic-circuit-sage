import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, ReactNode } from "react";
import { useAuth } from "@/hooks/useAuth";
import { callApi } from "@/lib/api";
import { PAYMENTS_ENABLED } from "@/lib/feature-flags";

/**
 * Free monthly full run.
 *
 * While plans are on sale, everyone without one gets one complete end-to-end run
 * per calendar month: snap & solve, parsed component review, the full solution,
 * drawings, homework check, save and export. The meter is only charged once the
 * solve actually completes, never on opening a tab. While plans are off sale,
 * nothing is metered and every solver stays open.
 *
 * A signed-in person's solves are also counted per day, whether or not plans are on sale.
 */

interface FreeRunState {
  /** The run has not been used yet this month. */
  available: boolean;
  /** The run was already completed this month. */
  consumed: boolean;
  /** Still asking the server whether this guest has used the run. */
  checking: boolean;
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
  const { user, incrementSolve } = useAuth();
  const period = currentPeriod();
  const userId = user?.id ?? "anonymous";
  const key = storageKey(userId, period);
  // Read during render, so a used run is never shown as available for a moment.
  const [usedKey, setUsedKey] = useState<string | null>(null);
  const consumed = PAYMENTS_ENABLED && (usedKey === key || readUsed(key));

  // A guest who cleared the browser still has a used run on the server.
  const [checkedKey, setCheckedKey] = useState<string | null>(null);
  const checking = PAYMENTS_ENABLED && !user && !consumed && checkedKey !== key;
  useEffect(() => {
    if (!PAYMENTS_ENABLED || user) return;
    callApi<{ used: boolean }>("guest-solve", undefined, "GET")
      .then(({ used }) => { if (used) setUsedKey(key); })
      .catch(() => { /* offline: this browser's own record decides */ })
      .finally(() => setCheckedKey(key));
  }, [user, key]);

  const finish = () => {
    void incrementSolve();
    if (!PAYMENTS_ENABLED || consumed) return;
    try {
      localStorage.setItem(key, "used");
    } catch {
      /* storage unavailable — the run still counts for this session */
    }
    setUsedKey(key);
    if (!user) void callApi("guest-solve").catch(() => {});
  };
  // One stable function: solvers call it from an effect, so a new one would count the same solve twice.
  const latest = useRef(finish);
  latest.current = finish;
  const markSolveCompleted = useCallback(() => latest.current(), []);

  const value = useMemo<FreeRunState>(
    () => ({ available: !consumed && !checking, consumed, checking, period, markSolveCompleted }),
    [consumed, checking, period, markSolveCompleted],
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
