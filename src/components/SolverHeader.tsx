import { Zap, Crown, Tag, UserRound } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import SolveCounter from "@/components/SolveCounter";
import { TIERS, TierKey } from "@/lib/tier-config";
import { AUTH_ENABLED, PAYMENTS_ENABLED, SALES_UI_ENABLED } from "@/lib/feature-flags";
import { SOLVER_PATH } from "@/lib/site-config";

const TIER_LABELS: Record<string, string> = {
  student: "STUDENT",
  pro: "PRO",
  team: "TEAM",
};

const NAV = [
  { to: SOLVER_PATH, label: "Solvers" },
  { to: "/tools", label: "Free tools" },
  { to: "/guides", label: "Guides" },
  { to: "/contact", label: "Contact" },
];

const SolverHeader = () => {
  const { user, profile, subscription, loading, isTestMode, signOut } = useAuth();
  const navigate = useNavigate();

  const tier = subscription?.tier;
  const tierLabel = tier ? TIER_LABELS[tier] || tier.toUpperCase() : "FREE";
  const hasPaid = !!tier;

  return (
    <header className="border-b border-border bg-background sticky top-0 z-50">
      <div className="container flex flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-3">
        <Link to="/" className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-primary/10 border border-primary/30 flex items-center justify-center glow-primary">
            <Zap className="w-5 h-5 text-primary" />
          </div>
          <div>
            <p className="text-lg font-bold leading-6 tracking-tight text-foreground">
              Circuit <span className="text-primary glow-text">Sage</span>
            </p>
            <p className="text-xs text-muted-foreground -mt-0.5">Step-by-step circuit analysis</p>
          </div>
        </Link>

        <nav aria-label="Main" className="order-last w-full sm:order-none sm:w-auto sm:ml-auto flex flex-wrap gap-1">
          {NAV.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `inline-flex min-h-9 items-center rounded-md px-2.5 text-sm transition-colors ${isActive ? "bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground"}`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-3 empty:hidden">

          <SolveCounter />

          {SALES_UI_ENABLED && (
            <Button variant="ghost" size="sm" className="h-7 px-2 text-xs gap-1 text-muted-foreground hover:text-primary" onClick={() => navigate("/pricing")}>
            <Tag className="w-3 h-3" aria-hidden="true" /> Pricing
          </Button>
          )}

          {AUTH_ENABLED && !user && !loading && (
            <Link to="/login" className="inline-flex min-h-9 items-center rounded-md px-2.5 text-sm text-muted-foreground transition-colors hover:text-foreground">Sign in</Link>
          )}

          {AUTH_ENABLED && user && (
            <div className="flex items-center gap-2">
              {hasPaid ? (
                <span className="flex items-center gap-1 px-2 py-1 rounded-md bg-primary/10 border border-primary/30 text-primary text-[10px] font-semibold">
                  <Crown className="w-3 h-3" /> {tierLabel}
                </span>
              ) : PAYMENTS_ENABLED && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 px-2 text-[10px] gap-1 text-muted-foreground hover:text-primary"
                  onClick={() => navigate("/pricing")}
                >
                  <Crown className="w-3 h-3" /> Upgrade
                </Button>
              )}
              {isTestMode ? (
                <Button variant="ghost" size="sm" className="h-9 px-2 text-xs" onClick={() => void signOut()}>Sign out</Button>
              ) : (
                <Link to="/account" className="inline-flex min-h-9 items-center gap-1.5 rounded-md px-2 text-sm text-muted-foreground transition-colors hover:text-foreground">
                  <UserRound className="w-4 h-4" aria-hidden="true" />
                  <span className="truncate max-w-[120px]">{profile?.full_name || 'Account'}</span>
                </Link>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default SolverHeader;
