import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import StepDisplay from "@/components/StepDisplay";
import { solveResonance, type ResonanceResult } from "@/lib/resonance";

export default function ResonanceCalculator() {
  const [topology, setTopology] = useState<"series" | "parallel">("series");
  const [R, setR] = useState("200");
  const [L, setL] = useState("0.05");
  const [C, setC] = useState("0.0002");
  const [result, setResult] = useState<ResonanceResult | null>(null);
  const [error, setError] = useState("");

  const solve = () => {
    try {
      setError("");
      setResult(solveResonance({ topology, R: Number(R), L: Number(L), C: Number(C) }));
    } catch (reason) {
      setResult(null);
      setError(reason instanceof Error ? reason.message : "Answer withheld.");
    }
  };

  return (
    <div className="p-4 rounded-lg bg-card border border-border space-y-4">
      <h3 className="text-sm font-semibold text-foreground">RLC resonance, Q, and bandwidth</h3>
      <p className="text-xs text-muted-foreground">Certified calculator. ω0, Q, and bandwidth are shown only after a second formula agrees.</p>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div>
          <Label className="text-xs text-muted-foreground">Topology</Label>
          <Select value={topology} onValueChange={value => { setTopology(value as "series" | "parallel"); setResult(null); }}>
            <SelectTrigger aria-label="Topology" className="h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="series">Series</SelectItem>
              <SelectItem value="parallel">Parallel</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label className="text-xs text-muted-foreground">R (Ω)</Label>
          <Input aria-label="Resonance R (Ω)" value={R} onChange={e => setR(e.target.value)} className="h-8 text-xs font-mono" />
        </div>
        <div>
          <Label className="text-xs text-muted-foreground">L (H)</Label>
          <Input aria-label="Resonance L (H)" value={L} onChange={e => setL(e.target.value)} className="h-8 text-xs font-mono" />
        </div>
        <div>
          <Label className="text-xs text-muted-foreground">C (F)</Label>
          <Input aria-label="Resonance C (F)" value={C} onChange={e => setC(e.target.value)} className="h-8 text-xs font-mono" />
        </div>
      </div>
      <Button type="button" onClick={solve}>Solve resonance</Button>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {result && (
        <div className="space-y-3">
          <p className="text-sm font-mono text-primary">f0 = {result.f0.toPrecision(6)} Hz · Q = {result.q.toPrecision(6)} · BW = {result.bandwidthHz.toPrecision(6)} Hz</p>
          <StepDisplay
            steps={result.steps}
            verification="verified"
            title="RLC resonance"
            results={[
              { label: "f0", value: `${result.f0.toPrecision(6)} Hz` },
              { label: "Q", value: result.q.toPrecision(6) },
              { label: "BW", value: `${result.bandwidthHz.toPrecision(6)} Hz` },
            ]}
          />
        </div>
      )}
    </div>
  );
}
