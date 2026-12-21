import { Link } from "react-router-dom";
import SolverHeader from "@/components/SolverHeader";
import SiteFooter from "@/components/SiteFooter";
import SeoHead from "@/components/SeoHead";
import QuickSolverTab from "@/components/QuickSolverTab";
import TransientTab from "@/components/TransientTab";
import ErrorBoundary from "@/components/ErrorBoundary";
import { SOLVER_PATH } from "@/lib/site-config";

export default function ToolsPage() {
  return (
    <div className="min-h-screen bg-background grid-bg flex flex-col">
      <SeoHead
        title="Free circuit calculators"
        description="Free Ohm’s law, voltage divider, current divider, Thévenin, power, and RC/RL transient calculators with checked steps."
        path="/tools"
      />
      <SolverHeader />
      <main className="container px-4 py-8 flex-1 space-y-8">
        <div className="max-w-2xl space-y-2">
          <h2 className="text-2xl font-bold text-foreground">Free circuit calculators</h2>
          <p className="text-sm text-muted-foreground">
            These calculators use the same checked engines as the solver tabs. No account is required.
            For nodal nets, mesh rows, AC phasors, RLC, Bode, and Laplace, open the <Link to={SOLVER_PATH} className="text-primary hover:underline">full solvers</Link>.
          </p>
        </div>
        <ErrorBoundary label="Quick calculators" resetKey="tools-quick">
          <QuickSolverTab />
        </ErrorBoundary>
        <ErrorBoundary label="First-order transient" resetKey="tools-transient">
          <TransientTab />
        </ErrorBoundary>
      </main>
      <SiteFooter />
    </div>
  );
}
