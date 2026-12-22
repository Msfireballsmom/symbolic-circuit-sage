import { Link, useParams } from "react-router-dom";
import PublicPage from "@/components/PublicPage";
import SeoHead from "@/components/SeoHead";
import { SOLVER_PATH } from "@/lib/site-config";

const GUIDES: Record<string, { title: string; description: string; tool: string; sections: { heading: string; body: string[] }[] }> = {
  "nodal-analysis": {
    title: "Nodal analysis",
    description: "How to solve DC circuits with nodal analysis, then check the voltages in Circuit Sage.",
    tool: `${SOLVER_PATH}?tab=dc`,
    sections: [
      { heading: "What the method does", body: [
        "Nodal analysis writes Kirchhoff’s current law at every node whose voltage is unknown. Ground is node 0. A voltage source to ground fixes that node. A floating voltage source needs a supernode.",
        "Each resistor contributes (V_a − V_b) / R. After the node voltages are known, branch current is the voltage difference divided by resistance, and resistor power is I²R.",
      ]},
      { heading: "A divider you can check by hand", body: [
        "A 12 V source, 1 kΩ from node 1 to node 2, and 2 kΩ from node 2 to ground gives V2 = 12 × 2000 / 3000 = 8 V and 4 mA in the series string.",
        "Open DC Nodal, keep the default divider, and solve. The midpoint should read 8 V, and the report should list the same voltage, current, and power.",
      ]},
      { heading: "When the answer is withheld", body: [
        "A floating node, a missing value, or two different voltage sources on the same nodes cannot produce a certified voltage. Circuit Sage withholds the numbers instead of guessing.",
      ]},
    ],
  },
  "rc-rl-transients": {
    title: "RC and RL transients",
    description: "Series RC and RL step responses, time constants, and checked endpoints.",
    tool: `${SOLVER_PATH}?tab=transient`,
    sections: [
      { heading: "The first-order form", body: [
        "A series RC circuit has τ = RC. A series RL circuit has τ = L/R. After a DC switch, the response is x(t) = x(∞) + [x(0⁺) − x(∞)] e^(−t/τ).",
        "The initial value must be stated. For a capacitor that is v(0). For an inductor that is i(0).",
      ]},
      { heading: "Worked RC step", body: [
        "R = 1 kΩ, C = 1 mF, Vs = 10 V, v(0) = 0. Then τ = 1 s. At t = 10 ms, v = 10(1 − e^(−0.01)) ≈ 0.0995 V. The final value is 10 V, but a 10 ms window has not settled.",
      ]},
      { heading: "What Circuit Sage checks", body: [
        "The first-order tab compares the plotted samples with independent endpoint equations. If those checks disagree, the answer is withheld.",
      ]},
    ],
  },
  "rlc-transients": {
    title: "RLC transients",
    description: "Series and parallel RLC damping, natural frequency, and settled endpoints.",
    tool: `${SOLVER_PATH}?tab=rlc`,
    sections: [
      { heading: "Damping", body: [
        "For series RLC, α = R/(2L) and ω0 = 1/√(LC). Compare α with ω0 to classify overdamped, critically damped, or underdamped motion.",
        "The default series step uses R = 200 Ω, L = 50 mH, C = 200 µF, Vs = 10 V. Then α = 2000 Np/s and ω0 ≈ 316.23 rad/s, so the circuit is overdamped and the capacitor finishes at 10 V.",
      ]},
      { heading: "Short runs", body: [
        "A physically valid waveform can still fail the endpoint audit if t_final is too short. Circuit Sage then shows the waveform and residuals, withholds Verified status, and offers an audited extension of t_final.",
      ]},
    ],
  },
  "bode-plots": {
    title: "Bode plots",
    description: "RC low-pass cutoff and checked decade samples.",
    tool: `${SOLVER_PATH}?tab=bode`,
    sections: [
      { heading: "RC low-pass", body: [
        "H(jω) = 1 / (1 + jωRC). The cutoff is fc = 1/(2πRC). At cutoff the magnitude is about −3 dB. One decade above cutoff the magnitude is near −20 dB.",
        "For R = 1 kΩ and C = 1 µF, fc ≈ 159.15 Hz.",
      ]},
      { heading: "What is checked", body: [
        "Each plotted sample is H(jω) from rectangular arithmetic. A second closed-form magnitude and phase must agree at fc/10, fc/2, fc, 2 fc, and 10 fc before the plot is shown.",
      ]},
    ],
  },
  "ac-phasors": {
    title: "AC phasors and complex impedance",
    description: "How to find impedance magnitude, phase, real power, reactive power, apparent power, and power factor.",
    tool: "/tools/ac-phasor",
    sections: [
      { heading: "What the exam asks", body: [
        "A series or parallel RLC circuit at one frequency becomes a complex impedance. Magnitude and angle come from Z. RMS power uses P, Q, S, and the power factor.",
      ]},
      { heading: "Checked path", body: [
        "Circuit Sage rebuilds v(t) and i(t) from the reported peak phasors and checks KVL or KCL, then the RMS power identities, before any number is shown.",
      ]},
    ],
  },
  "rlc-resonance": {
    title: "RLC resonance, Q, and bandwidth",
    description: "Resonant frequency, quality factor, and bandwidth for series and parallel RLC circuits.",
    tool: "/tools/rlc-resonance",
    sections: [
      { heading: "The three exam numbers", body: [
        "f0 = 1/(2π√(LC)). Series Q = (1/R)√(L/C). Parallel Q = R√(C/L). Bandwidth is f0/Q.",
      ]},
      { heading: "Checked path", body: [
        "Each displayed resonance number must match a second formula. If the formulas disagree, the answer is withheld.",
      ]},
    ],
  },
  thevenin: {
    title: "Thévenin equivalent circuits",
    description: "Find Vth, Rth, and the Norton current from open-circuit voltage and short-circuit current.",
    tool: "/tools/thevenin",
    sections: [
      { heading: "The equivalent", body: [
        "Vth is the open-circuit voltage. Rth = Voc / Isc. The Norton current is Isc, and RN = Rth.",
      ]},
      { heading: "Checked path", body: [
        "The calculator uses the Voc and Isc you enter. A network Thévenin from a confirmed netlist still needs an explicit output node.",
      ]},
    ],
  },
  "laplace-transforms": {
    title: "Laplace transforms",
    description: "Inverse Laplace for strictly proper transfer functions with distinct poles.",
    tool: `${SOLVER_PATH}?tab=laplace`,
    sections: [
      { heading: "Partial fractions", body: [
        "A strictly proper F(s) with distinct poles splits into residues over (s − p). The inverse transform is a sum of exponentials, or damped sinusoids when a pole pair is complex.",
      ]},
      { heading: "A checked example", body: [
        "F(s) = 6 / [(s+2)(s+4)] = 3/(s+2) − 3/(s+4). The impulse response is 3e^(−2t) − 3e^(−4t).",
      ]},
      { heading: "Limits", body: [
        "Repeated poles and denominators above degree 3 are refused. Residues are withheld unless they reproduce F(s).",
      ]},
    ],
  },
};

export default function GuidePage() {
  const { slug = "" } = useParams();
  const guide = GUIDES[slug];
  if (!guide) {
    return (
      <PublicPage title="Guide not found">
        <p>That guide is not in the public set. <Link to="/guides" className="text-primary hover:underline">See the guide list</Link>.</p>
      </PublicPage>
    );
  }
  return (
    <>
      <SeoHead title={guide.title} description={guide.description} path={`/guides/${slug}`} />
      <PublicPage title={guide.title}>
        {guide.sections.map(section => (
          <section key={section.heading} className="space-y-2">
            <h3 className="text-base font-semibold text-foreground">{section.heading}</h3>
            {section.body.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
          </section>
        ))}
        <p>
          <Link to={guide.tool} className="text-primary hover:underline">Open the matching solver</Link>
          {" · "}
          <Link to="/tools" className="text-primary hover:underline">Free calculators</Link>
        </p>
      </PublicPage>
    </>
  );
}
