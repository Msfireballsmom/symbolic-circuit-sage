import { Link } from "react-router-dom";
import SolverHeader from "@/components/SolverHeader";
import SiteFooter from "@/components/SiteFooter";
import SeoHead from "@/components/SeoHead";
import { Button } from "@/components/ui/button";
import { SITE_NAME, SOLVER_PATH } from "@/lib/site-config";

const GUIDES = [
  { to: "/guides/nodal-analysis", title: "Nodal analysis", blurb: "Write KCL at each unknown node and solve the voltages." },
  { to: "/guides/rc-rl-transients", title: "RC and RL transients", blurb: "Time constants, initial conditions, and the exponential response." },
  { to: "/guides/rlc-transients", title: "RLC transients", blurb: "Damping, natural frequency, and when a short run is not settled." },
  { to: "/guides/bode-plots", title: "Bode plots", blurb: "Cutoff, decade samples, and checked magnitude points." },
  { to: "/guides/laplace-transforms", title: "Laplace transforms", blurb: "Distinct poles, residues, and the inverse transform." },
];

export default function LandingPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        name: SITE_NAME,
        applicationCategory: "EducationalApplication",
        operatingSystem: "Web, Android",
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        description: "Verified step-by-step circuit analysis for engineering students. DC nodal, mesh, AC phasors, RC/RL/RLC transients, Bode, Laplace, quick calculators, homework checks, and confirmed text problems.",
      },
      {
        "@type": "FAQPage",
        mainEntity: [
          { "@type": "Question", name: "Does Circuit Sage show unverified answers?", acceptedAnswer: { "@type": "Answer", text: "No. A number is shown only after an independent check. Incomplete or out-of-scope circuits withhold the answer." } },
          { "@type": "Question", name: "Do I need an account?", acceptedAnswer: { "@type": "Answer", text: "No. Every working solver currently runs free with no account." } },
          { "@type": "Question", name: "Which exam topics are covered?", acceptedAnswer: { "@type": "Answer", text: "DC nodal, mesh, AC phasors, RC/RL/RLC transients, resonance, Bode, Laplace, Thévenin, and confirmed text problems." } },
        ],
      },
    ],
  };

  return (
    <div className="min-h-screen bg-background grid-bg flex flex-col">
      <SeoHead
        title="Circuit Sage — verified circuit analysis for engineering students"
        description="Free verified circuit solvers for nodal analysis, RC/RL/RLC transients, Bode plots, and Laplace. Every displayed number is checked before it is shown."
        path="/"
        jsonLd={jsonLd}
      />
      <SolverHeader />
      <main className="container px-4 py-10 sm:py-14 flex-1 space-y-12">
        <section className="max-w-3xl space-y-4">
          <p className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/30 text-xs font-mono text-primary">
            Verified calculations only
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground">
            Step-by-step circuit solutions students can check
          </h1>
          <p className="text-muted-foreground text-sm sm:text-base leading-relaxed">
            Circuit Sage shows a result only after an independent check. Open the solvers, try a free calculator, or read a guide for the method your homework uses. Every working solver is free and needs no account.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button asChild><Link to={SOLVER_PATH}>Open the solvers</Link></Button>
            <Button asChild variant="outline"><Link to="/tools">Free calculators</Link></Button>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-foreground">Working solvers</h2>
          <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm text-muted-foreground">
            {[
              { tab: "dc", label: "DC nodal analysis" },
              { tab: "mesh", label: "Mesh analysis for a row of resistive meshes" },
              { tab: "ac", label: "Series and parallel AC phasors" },
              { tab: "transient", label: "First-order RC and RL transients" },
              { tab: "rlc", label: "Tested series and parallel RLC cases" },
              { tab: "bode", label: "Bode samples for RC and series RLC filters" },
              { tab: "laplace", label: "Distinct-pole Laplace inversion" },
              { tab: "quick", label: "Quick Ohm, divider, power, and Thévenin calculators" },
              { tab: "homework", label: "Homework numeric checks" },
              { tab: "sage", label: "Confirmed text problems" },
            ].map(item => (
              <li key={item.tab}>
                <Link to={`${SOLVER_PATH}?tab=${item.tab}`} className="block h-full p-3 rounded-lg bg-card border border-border text-foreground hover:border-primary/40">{item.label}</Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-foreground">Homework guides</h2>
          <div className="grid sm:grid-cols-2 gap-3">
            {GUIDES.map(guide => (
              <Link key={guide.to} to={guide.to} className="p-4 rounded-lg bg-card border border-border hover:border-primary/40">
                <p className="font-semibold text-foreground">{guide.title}</p>
                <p className="text-sm text-muted-foreground mt-1">{guide.blurb}</p>
              </Link>
            ))}
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
