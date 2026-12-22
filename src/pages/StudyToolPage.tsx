import type { ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import SolverHeader from "@/components/SolverHeader";
import SiteFooter from "@/components/SiteFooter";
import SeoHead from "@/components/SeoHead";
import ACPhasorTab from "@/components/ACPhasorTab";
import BodePlotTab from "@/components/BodePlotTab";
import QuickSolverTab from "@/components/QuickSolverTab";
import ResonanceCalculator from "@/components/ResonanceCalculator";
import ImpedanceNetworkCalculator from "@/components/ImpedanceNetworkCalculator";
import ErrorBoundary from "@/components/ErrorBoundary";
import { SOLVER_PATH } from "@/lib/site-config";

const TOOLS: Record<string, { title: string; description: string; body: ReactNode }> = {
  "ac-phasor": {
    title: "AC phasor solver",
    description: "Certified series and parallel RLC phasors with magnitude, phase, P, Q, S, and power factor.",
    body: <ACPhasorTab />,
  },
  "rlc-resonance": {
    title: "RLC resonance calculator",
    description: "Certified resonant frequency, Q-factor, and bandwidth for series and parallel RLC circuits.",
    body: <ResonanceCalculator />,
  },
  "bode-plot": {
    title: "Bode plot calculator",
    description: "Certified Bode magnitude and phase key points for RC and series RLC filters.",
    body: <BodePlotTab />,
  },
  thevenin: {
    title: "Thevenin equivalent calculator",
    description: "Certified Thévenin and Norton values from open-circuit voltage and short-circuit current.",
    body: <QuickSolverTab />,
  },
  impedance: {
    title: "Complex impedance calculator",
    description: "Certified series and parallel combinations of complex impedances.",
    body: <ImpedanceNetworkCalculator />,
  },
};

export default function StudyToolPage() {
  const { slug = "" } = useParams();
  const tool = TOOLS[slug];
  if (!tool) {
    return (
      <div className="min-h-screen bg-background grid-bg flex flex-col">
        <SolverHeader />
        <main className="container px-4 py-10 flex-1">
          <p>That calculator is not in the certified set. <Link to="/tools" className="text-primary hover:underline">See free tools</Link>.</p>
        </main>
        <SiteFooter />
      </div>
    );
  }
  return (
    <div className="min-h-screen bg-background grid-bg flex flex-col">
      <SeoHead title={tool.title} description={tool.description} path={`/tools/${slug}`} />
      <SolverHeader />
      <main className="container px-4 py-8 flex-1 space-y-4">
        <h2 className="text-2xl font-bold text-foreground">{tool.title}</h2>
        <p className="text-sm text-muted-foreground">{tool.description} Open the <Link to={SOLVER_PATH} className="text-primary hover:underline">full solvers</Link> for nodal, mesh, and transient work.</p>
        <ErrorBoundary label={tool.title} resetKey={slug}>{tool.body}</ErrorBoundary>
      </main>
      <SiteFooter />
    </div>
  );
}
