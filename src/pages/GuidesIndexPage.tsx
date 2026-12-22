import { Link } from "react-router-dom";
import PublicPage from "@/components/PublicPage";
import SeoHead from "@/components/SeoHead";

const GUIDES = [
  { to: "/guides/nodal-analysis", title: "Nodal analysis", blurb: "KCL, supernodes, and checked node voltages." },
  { to: "/guides/rc-rl-transients", title: "RC and RL transients", blurb: "Series first-order circuits with explicit initial conditions." },
  { to: "/guides/rlc-transients", title: "RLC transients", blurb: "Overdamped, critically damped, and underdamped responses." },
  { to: "/guides/bode-plots", title: "Bode plots", blurb: "RC filters and series RLC frequency response." },
  { to: "/guides/laplace-transforms", title: "Laplace transforms", blurb: "Partial fractions for distinct poles." },
  { to: "/guides/ac-phasors", title: "AC phasors", blurb: "Impedance, phase, and AC power." },
  { to: "/guides/rlc-resonance", title: "RLC resonance", blurb: "f0, Q, and bandwidth." },
  { to: "/guides/thevenin", title: "Thévenin equivalents", blurb: "Vth, Rth, and Norton current." },
];

export default function GuidesIndexPage() {
  return (
    <>
      <SeoHead
        title="Circuit analysis guides"
        description="Student guides for nodal analysis, RC/RL/RLC transients, Bode plots, and Laplace transforms, with links to free verified calculators."
        path="/guides"
      />
      <PublicPage title="Circuit analysis guides">
        <p>These pages explain the method, then send you to a free calculator or the matching solver. A displayed number is shown only after the same independent check used in the app.</p>
        <div className="grid gap-3">
          {GUIDES.map(guide => (
            <Link key={guide.to} to={guide.to} className="p-4 rounded-lg bg-card border border-border hover:border-primary/40">
              <p className="font-semibold text-foreground">{guide.title}</p>
              <p className="mt-1">{guide.blurb}</p>
            </Link>
          ))}
        </div>
      </PublicPage>
    </>
  );
}
