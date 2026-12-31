import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import SolverHeader from "@/components/SolverHeader";
import SiteFooter from "@/components/SiteFooter";
import SeoHead from "@/components/SeoHead";
import DCAnalysisTab from "@/components/DCAnalysisTab";
import TransientTab from "@/components/TransientTab";
import RLCTransientTab from "@/components/RLCTransientTab";
import CircuitSagePanel from "@/components/CircuitSagePanel";
import SavedProblemsTab from "@/components/SavedProblemsTab";
import TierGate from "@/components/TierGate";
import { useAuth } from "@/hooks/useAuth";
import { AUTH_ENABLED, PAYMENTS_ENABLED } from "@/lib/feature-flags";
import { TAB_TIER_REQUIREMENTS, tierMeetsRequirement } from "@/lib/tier-config";
import TestModeBanner from "@/components/TestModeBanner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Zap, Timer, BookOpen, Activity, Bookmark, FileText, Crown, GitBranch, Waves, BarChart3, Sigma, Calculator, BookCheck } from "lucide-react";
import MeshAnalysisTab from "@/components/MeshAnalysisTab";
import ACPhasorTab from "@/components/ACPhasorTab";
import BodePlotTab from "@/components/BodePlotTab";
import LaplaceTab from "@/components/LaplaceTab";
import QuickSolverTab from "@/components/QuickSolverTab";
import CheckHomeworkTab from "@/components/CheckHomeworkTab";
import ET310Coverage from '@/components/ET310Coverage';
import ErrorBoundary from "@/components/ErrorBoundary";
import type { SavedProblem, SavedDCComponent } from "@/lib/saved-problems";

/** Each tab gets its own boundary and a reset key, so one broken panel cannot blank the app. */
const Tab = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <ErrorBoundary label={label} resetKey={label}>
    {children}
  </ErrorBoundary>
);

const TAB_IDS = ["dc", "mesh", "ac", "transient", "rlc", "bode", "laplace", "quick", "homework", "sage", "saved", "reference"] as const;

const Index = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get("tab") ?? "dc";
  const [activeTab, setActiveTab] = useState(TAB_IDS.includes(requested as typeof TAB_IDS[number]) ? requested : "dc");
  useEffect(() => {
    const next = searchParams.get("tab");
    if (next && TAB_IDS.includes(next as typeof TAB_IDS[number])) setActiveTab(next);
  }, [searchParams]);
  /** Keeps the tab in the address, so reload, back and copied links return to the same solver. */
  const chooseTab = (tab: string) => {
    setActiveTab(tab);
    setSearchParams(previous => {
      const next = new URLSearchParams(previous);
      next.set("tab", tab);
      return next;
    });
  };
  // A saved item opened from the Saved tab; the target tab mounts with it.
  const [dcLoad, setDcLoad] = useState<SavedDCComponent[] | undefined>();
  const [textLoad, setTextLoad] = useState<string | undefined>();

  const openSaved = (problem: SavedProblem) => {
    if (problem.kind === 'dc' && problem.dcComponents) {
      setDcLoad(problem.dcComponents);
      chooseTab('dc');
    } else if (problem.kind === 'text' && problem.problemText) {
      setTextLoad(problem.problemText);
      chooseTab('sage');
    }
  };

  const { subscription } = useAuth();
  // A crown marks tabs the current plan does not include. TierGate does the locking.
  const isLocked = (tabId: string) => {
    const required = TAB_TIER_REQUIREMENTS[tabId];
    return AUTH_ENABLED && PAYMENTS_ENABLED && !!required && !tierMeetsRequirement(subscription?.tier ?? null, required);
  };

  return (
    <div className="min-h-screen bg-background grid-bg">
      <SeoHead title="Circuit solvers" description="Free checked solvers for DC nodal, mesh, AC phasor, transient, Bode and Laplace problems." path="/app" />
      <TestModeBanner />
      <SolverHeader />

      {/* Hero */}
      <section className="border-b border-border bg-card/30">
        <div className="container px-4 py-10 sm:py-14">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/30 text-xs font-mono text-primary mb-4">
              <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse-glow" />
              Verified calculations only
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground mb-3">
              Circuit calculations within
              <span className="text-primary glow-text"> tested scope</span>
            </h1>
            <p className="text-muted-foreground text-sm sm:text-base max-w-xl leading-relaxed">
              Confirm circuit values and connections before solving. Working solvers: DC nodal, a row of meshes, series and parallel AC phasors, first-order transients, tested RLC cases, Bode samples, distinct-pole Laplace, quick calculators, homework checks, and confirmed text. Every working solver is free and needs no account.
            </p>
          </div>
        </div>
      </section>

      {/* Solver Tabs */}
      <main className="container px-4 py-8">
        <Tabs value={activeTab} onValueChange={chooseTab} className="space-y-6">
          <TabsList aria-label="Solvers" className="bg-card border border-border h-auto p-1 w-full flex-nowrap justify-start overflow-x-auto overscroll-x-contain [scrollbar-width:thin] [&>*]:shrink-0">
            {import.meta.env.DEV && <TabsTrigger value="coverage" className="text-xs">ET310 Coverage</TabsTrigger>}
            <TabsTrigger value="dc" className="gap-2 min-h-10 text-xs sm:text-sm data-[state=active]:bg-primary/10 data-[state=active]:text-primary">
              <Zap className="w-4 h-4" />
              <span className="hidden sm:inline">DC</span> Nodal
              {isLocked("dc") && <Crown className="w-3 h-3 text-primary/50" />}
            </TabsTrigger>
            <TabsTrigger value="mesh" className="gap-2 min-h-10 text-xs sm:text-sm data-[state=active]:bg-primary/10 data-[state=active]:text-primary">
              <GitBranch className="w-4 h-4" />
              Mesh
              {isLocked("mesh") && <Crown className="w-3 h-3 text-primary/50" />}
            </TabsTrigger>
            <TabsTrigger value="ac" className="gap-2 min-h-10 text-xs sm:text-sm data-[state=active]:bg-primary/10 data-[state=active]:text-primary">
              <Waves className="w-4 h-4" />
              <span className="hidden sm:inline">AC</span> Phasor
              {isLocked("ac") && <Crown className="w-3 h-3 text-primary/50" />}
            </TabsTrigger>
            <TabsTrigger value="transient" className="gap-2 min-h-10 text-xs sm:text-sm data-[state=active]:bg-primary/10 data-[state=active]:text-primary">
              <Timer className="w-4 h-4" />
              <span className="hidden sm:inline">1st-Order</span> Transient
              {isLocked("transient") && <Crown className="w-3 h-3 text-primary/50" />}
            </TabsTrigger>
            <TabsTrigger value="rlc" className="gap-2 min-h-10 text-xs sm:text-sm data-[state=active]:bg-primary/10 data-[state=active]:text-primary">
              <Activity className="w-4 h-4" />
              <span className="hidden sm:inline">2nd-Order</span> RLC
              {isLocked("rlc") && <Crown className="w-3 h-3 text-primary/50" />}
            </TabsTrigger>
            <TabsTrigger value="bode" className="gap-2 min-h-10 text-xs sm:text-sm data-[state=active]:bg-primary/10 data-[state=active]:text-primary">
              <BarChart3 className="w-4 h-4" />
              Bode
              {isLocked("bode") && <Crown className="w-3 h-3 text-primary/50" />}
            </TabsTrigger>
            <TabsTrigger value="laplace" className="gap-2 min-h-10 text-xs sm:text-sm data-[state=active]:bg-primary/10 data-[state=active]:text-primary">
              <Sigma className="w-4 h-4" />
              Laplace
              {isLocked("laplace") && <Crown className="w-3 h-3 text-primary/50" />}
            </TabsTrigger>
            <TabsTrigger value="quick" className="gap-2 min-h-10 text-xs sm:text-sm data-[state=active]:bg-primary/10 data-[state=active]:text-primary">
              <Calculator className="w-4 h-4" />
              Quick
            </TabsTrigger>
            <TabsTrigger value="homework" className="gap-2 min-h-10 text-xs sm:text-sm data-[state=active]:bg-primary/10 data-[state=active]:text-primary">
              <BookCheck className="w-4 h-4" />
              Homework
              {isLocked("homework") && <Crown className="w-3 h-3 text-primary/50" />}
            </TabsTrigger>
            <TabsTrigger value="sage" className="gap-2 min-h-10 text-xs sm:text-sm data-[state=active]:bg-accent/10 data-[state=active]:text-accent">
              <FileText className="w-4 h-4" />
              Snap & Solve
              {isLocked("sage") && <Crown className="w-3 h-3 text-primary/50" />}
            </TabsTrigger>
            <TabsTrigger value="saved" className="gap-2 min-h-10 text-xs sm:text-sm data-[state=active]:bg-primary/10 data-[state=active]:text-primary">
              <Bookmark className="w-4 h-4" />
              Saved
              {isLocked("saved") && <Crown className="w-3 h-3 text-primary/50" />}
            </TabsTrigger>
            <TabsTrigger value="reference" className="gap-2 min-h-10 text-xs sm:text-sm data-[state=active]:bg-primary/10 data-[state=active]:text-primary">
              <BookOpen className="w-4 h-4" />
              Reference
            </TabsTrigger>
          </TabsList>

          {import.meta.env.DEV && <TabsContent value="coverage"><Tab label="ET310 Coverage"><ET310Coverage /></Tab></TabsContent>}
          <TabsContent value="dc"><Tab label="DC Nodal"><TierGate tabId="dc"><DCAnalysisTab initialComponents={dcLoad} /></TierGate></Tab></TabsContent>
          <TabsContent value="mesh"><Tab label="Mesh"><TierGate tabId="mesh"><MeshAnalysisTab /></TierGate></Tab></TabsContent>
          <TabsContent value="ac"><Tab label="AC Phasor"><TierGate tabId="ac"><ACPhasorTab /></TierGate></Tab></TabsContent>
          <TabsContent value="transient"><Tab label="1st-Order Transient"><TierGate tabId="transient"><TransientTab /></TierGate></Tab></TabsContent>
          <TabsContent value="rlc"><Tab label="2nd-Order RLC"><TierGate tabId="rlc"><RLCTransientTab /></TierGate></Tab></TabsContent>
          <TabsContent value="bode"><Tab label="Bode"><TierGate tabId="bode"><BodePlotTab /></TierGate></Tab></TabsContent>
          <TabsContent value="laplace"><Tab label="Laplace"><TierGate tabId="laplace"><LaplaceTab /></TierGate></Tab></TabsContent>
          <TabsContent value="quick"><Tab label="Quick"><TierGate tabId="quick"><QuickSolverTab /></TierGate></Tab></TabsContent>
          <TabsContent value="homework"><Tab label="Homework"><TierGate tabId="homework"><CheckHomeworkTab /></TierGate></Tab></TabsContent>
          <TabsContent value="sage"><Tab label="Snap & Solve"><TierGate tabId="sage"><CircuitSagePanel onNavigateToTab={chooseTab} initialText={textLoad} /></TierGate></Tab></TabsContent>
          <TabsContent value="saved"><Tab label="Saved"><TierGate tabId="saved"><SavedProblemsTab onOpen={openSaved} /></TierGate></Tab></TabsContent>
          <TabsContent value="reference">
            <Tab label="Reference">
            <div className="p-6 rounded-lg bg-card border border-border space-y-6">
              <h3 className="text-lg font-bold text-foreground">Quick Reference — Circuit Formulas</h3>
              <div className="grid sm:grid-cols-2 gap-6">
                <div className="space-y-3">
                  <h4 className="text-sm font-semibold text-primary">DC Analysis</h4>
                  <div className="space-y-1 font-mono text-xs text-equation">
                    <p>Ohm's Law: V = IR</p>
                    <p>KVL: ΣV_loop = 0</p>
                    <p>KCL: ΣI_node = 0</p>
                    <p>Power: P = VI = I²R = V²/R</p>
                    <p>Series: R_eq = ΣR_i</p>
                    <p>Parallel: 1/R_eq = Σ(1/R_i)</p>
                    <p>Voltage Divider: V_out = V_s × R₂/(R₁+R₂)</p>
                    <p>Current Divider: I₁ = I_s × R₂/(R₁+R₂)</p>
                  </div>
                </div>
                <div className="space-y-3">
                  <h4 className="text-sm font-semibold text-primary">Network Theorems</h4>
                  <div className="space-y-1 font-mono text-xs text-equation">
                    <p>Thévenin: V_th = V_oc, R_th = V_oc/I_sc</p>
                    <p>Norton: I_N = I_sc, R_N = R_th</p>
                    <p>Max Power: R_L = R_th</p>
                    <p>P_max = V_th²/(4R_th)</p>
                    <p>Superposition: analyze one source at a time</p>
                  </div>
                </div>
                <div className="space-y-3">
                  <h4 className="text-sm font-semibold text-primary">Transient Analysis</h4>
                  <div className="space-y-1 font-mono text-xs text-equation">
                    <p>RC: τ = RC</p>
                    <p>RL: τ = L/R</p>
                    <p>Natural: x(t) = x(0)e^(-t/τ)</p>
                    <p>Step: x(t) = x(∞) + [x(0)-x(∞)]e^(-t/τ)</p>
                    <p>At t = τ: 63.2% of final value</p>
                    <p>At t = 5τ: ~steady state (99.3%)</p>
                  </div>
                </div>
                <div className="space-y-3">
                  <h4 className="text-sm font-semibold text-primary">AC / Phasor Domain</h4>
                  <div className="space-y-1 font-mono text-xs text-equation">
                    <p>Z_R = R</p>
                    <p>Z_L = jωL</p>
                    <p>Z_C = 1/(jωC) = -j/(ωC)</p>
                    <p>V = IZ (Ohm's Law for phasors)</p>
                    <p>ω = 2πf</p>
                    <p>P = VIcosθ, Q = VIsinθ, S = VI</p>
                  </div>
                </div>
                <div className="space-y-3">
                  <h4 className="text-sm font-semibold text-primary">Laplace Transform</h4>
                  <div className="space-y-1 font-mono text-xs text-equation">
                    <p>L&#123;e^(-at)&#125; = 1/(s+a)</p>
                    <p>L&#123;cos(ωt)&#125; = s/(s²+ω²)</p>
                    <p>Inductor: V(s) = sLI(s) - Li(0⁻)</p>
                    <p>Capacitor: V(s) = I(s)/(sC) + v(0⁻)/s</p>
                  </div>
                </div>
                <div className="space-y-3">
                  <h4 className="text-sm font-semibold text-primary">Fourier & Bode</h4>
                  <div className="space-y-1 font-mono text-xs text-equation">
                    <p>f(t) = a₀ + Σ[aₙcos(nω₀t) + bₙsin(nω₀t)]</p>
                    <p>RC Low-Pass: f_c = 1/(2πRC)</p>
                    <p>Roll-off: -20 dB/decade (1st order)</p>
                    <p>Q = f₀/BW = (1/R)√(L/C)</p>
                  </div>
                </div>
              </div>
            </div>
            </Tab>
          </TabsContent>
        </Tabs>
      </main>

      {/* Footer */}
      <SiteFooter />
    </div>
  );
};

export default Index;
