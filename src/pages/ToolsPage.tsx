import { Link } from "react-router-dom";
import SolverHeader from "@/components/SolverHeader";
import SiteFooter from "@/components/SiteFooter";
import SeoHead from "@/components/SeoHead";
import QuickSolverTab from "@/components/QuickSolverTab";
import TransientTab from "@/components/TransientTab";
import ResonanceCalculator from "@/components/ResonanceCalculator";
import ImpedanceNetworkCalculator from "@/components/ImpedanceNetworkCalculator";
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
            Dedicated pages: <Link to="/tools/ac-phasor" className="text-primary hover:underline">AC phasor</Link>, <Link to="/tools/rlc-resonance" className="text-primary hover:underline">RLC resonance</Link>, <Link to="/tools/bode-plot" className="text-primary hover:underline">Bode plot</Link>, <Link to="/tools/thevenin" className="text-primary hover:underline">Thevenin</Link>, <Link to="/tools/impedance" className="text-primary hover:underline">impedance network</Link>.
            For nodal nets, mesh rows, and Laplace, open the <Link to={SOLVER_PATH} className="text-primary hover:underline">full solvers</Link>.
          </p>
        </div>
        <ErrorBoundary label="Quick calculators" resetKey="tools-quick">
          <QuickSolverTab />
        </ErrorBoundary>
        <ErrorBoundary label="First-order transient" resetKey="tools-transient">
          <TransientTab />
        </ErrorBoundary>
        <ErrorBoundary label="RLC resonance" resetKey="tools-resonance">
          <ResonanceCalculator />
        </ErrorBoundary>
        <ErrorBoundary label="Impedance network" resetKey="tools-impedance">
          <ImpedanceNetworkCalculator />
        </ErrorBoundary>
      </main>
      <SiteFooter />
    </div>
  );
}
