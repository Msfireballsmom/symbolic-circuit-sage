import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import StepDisplay from "@/components/StepDisplay";
import { solveImpedanceNetwork, type ImpedanceNetworkResult } from "@/lib/impedance-network";

export default function ImpedanceNetworkCalculator() {
  const [config, setConfig] = useState<"series" | "parallel">("series");
  const [z1, setZ1] = useState("30,40");
  const [z2, setZ2] = useState("10,-20");
  const [result, setResult] = useState<ImpedanceNetworkResult | null>(null);
  const [error, setError] = useState("");

  const parse = (text: string) => {
    const [re, im] = text.split(",").map(part => Number(part.trim()));
    return { re, im };
  };

  const solve = () => {
    try {
      setError("");
      setResult(solveImpedanceNetwork([parse(z1), parse(z2)], config));
    } catch (reason) {
      setResult(null);
      setError(reason instanceof Error ? reason.message : "Answer withheld.");
    }
  };

  return (
    <div className="p-4 rounded-lg bg-card border border-border space-y-4">
      <h3 className="text-sm font-semibold text-foreground">Complex impedance network</h3>
      <p className="text-xs text-muted-foreground">Enter each impedance as R,X in ohms. The equivalent is withheld unless polar and rectangular magnitudes agree.</p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant={config === "series" ? "default" : "outline"} onClick={() => { setConfig("series"); setResult(null); }}>Series</Button>
        <Button type="button" variant={config === "parallel" ? "default" : "outline"} onClick={() => { setConfig("parallel"); setResult(null); }}>Parallel</Button>
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        <div>
          <Label className="text-xs text-muted-foreground">Z1 (R,X)</Label>
          <Input aria-label="Z1 (R,X)" value={z1} onChange={e => setZ1(e.target.value)} className="h-8 text-xs font-mono" />
        </div>
        <div>
          <Label className="text-xs text-muted-foreground">Z2 (R,X)</Label>
          <Input aria-label="Z2 (R,X)" value={z2} onChange={e => setZ2(e.target.value)} className="h-8 text-xs font-mono" />
        </div>
      </div>
      <Button type="button" onClick={solve}>Solve impedance network</Button>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {result && (
        <div className="space-y-3">
          <p className="text-sm font-mono text-primary">|Z| = {result.magnitude.toPrecision(6)} Ω · ∠Z = {result.angleDeg.toPrecision(6)}°</p>
          <StepDisplay
            steps={result.steps}
            verification="verified"
            title="Impedance network"
            results={[
              { label: "|Z|", value: `${result.magnitude.toPrecision(6)} Ω` },
              { label: "∠Z", value: `${result.angleDeg.toPrecision(6)}°` },
            ]}
          />
        </div>
      )}
    </div>
  );
}
