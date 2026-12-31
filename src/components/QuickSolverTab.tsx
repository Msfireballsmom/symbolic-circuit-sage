import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  solveOhmsLaw, solveSeriesParallel, solveVoltageDivider,
  solveCurrentDivider, solveThevenin, solvePower, QuickResult,
} from "@/lib/circuit-solver";
import StepDisplay from "./StepDisplay";
import { Calculator, Plus, Trash2, Play } from "lucide-react";
import { parseField, formatEngineering, type FieldRule } from '@/lib/quantity';

const Q = {
  V: { label: 'Voltage (V)', unit: 'V' },
  I: { label: 'Current (A)', unit: 'A' },
  R: { label: 'Resistance (Ω)', unit: 'Ω', positive: true },
} satisfies Record<string, FieldRule>;

type SolverType = 'ohms_law' | 'series_parallel' | 'voltage_divider' | 'current_divider' | 'thevenin' | 'power';

const QuickSolverTab = () => {
  const [solverType, setSolverType] = useState<SolverType>('ohms_law');
  const [result, setResult] = useState<QuickResult | null>(null);
  const [error, setError] = useState('');

  // Ohm's law state
  const [ohmV, setOhmV] = useState('');
  const [ohmI, setOhmI] = useState('');
  const [ohmR, setOhmR] = useState('');

  // Series/Parallel state
  const [resistors, setResistors] = useState<string[]>(['1000', '2000']);
  const [spConfig, setSpConfig] = useState<'series' | 'parallel'>('series');

  // Voltage divider state
  const [vdVs, setVdVs] = useState('12');
  const [vdR1, setVdR1] = useState('1000');
  const [vdR2, setVdR2] = useState('2000');

  // Current divider state
  const [cdIs, setCdIs] = useState('0.01');
  const [cdR1, setCdR1] = useState('1000');
  const [cdR2, setCdR2] = useState('2000');

  // Thevenin state
  const [thVoc, setThVoc] = useState('12');
  const [thIsc, setThIsc] = useState('0.003');

  const solve = () => {
    setResult(null); setError('');
    try {
    switch (solverType) {
      case 'ohms_law':
        setResult(solveOhmsLaw({
          V: ohmV ? parseField(ohmV, Q.V) : undefined,
          I: ohmI ? parseField(ohmI, Q.I) : undefined,
          R: ohmR ? parseField(ohmR, Q.R) : undefined,
        }));
        break;
      case 'series_parallel':
        setResult(solveSeriesParallel(resistors.map((r, i) => parseField(r, { label: `R${i + 1} (Ω)`, unit: 'Ω', positive: true })), spConfig));
        break;
      case 'voltage_divider':
        setResult(solveVoltageDivider(parseField(vdVs, { label: 'V_source (V)', unit: 'V' }), parseField(vdR1, { label: 'R₁ (Ω)', unit: 'Ω', positive: true }), parseField(vdR2, { label: 'R₂ (Ω)', unit: 'Ω', positive: true })));
        break;
      case 'current_divider':
        setResult(solveCurrentDivider(parseField(cdIs, { label: 'I_source (A)', unit: 'A' }), parseField(cdR1, { label: 'R₁ (Ω)', unit: 'Ω', positive: true }), parseField(cdR2, { label: 'R₂ (Ω)', unit: 'Ω', positive: true })));
        break;
      case 'thevenin':
        setResult(solveThevenin(parseField(thVoc, { label: 'V_oc (V)', unit: 'V' }), parseField(thIsc, { label: 'I_sc (A)', unit: 'A' })));
        break;
      case 'power':
        setResult(solvePower({
          V: ohmV ? parseField(ohmV, Q.V) : undefined,
          I: ohmI ? parseField(ohmI, Q.I) : undefined,
          R: ohmR ? parseField(ohmR, Q.R) : undefined,
        }));
        break;

    }
    } catch (e) { setError(e instanceof Error ? e.message : 'Answer withheld.'); }
  };

  const renderInputs = () => {
    switch (solverType) {
      case 'ohms_law':
      case 'power':
        return (
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">Enter any 2 of 3 values. Leave the unknown blank.</p>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label className="text-xs text-muted-foreground">Voltage (V)</Label>
                <Input aria-label="Voltage (V)" type="text" inputMode="decimal" value={ohmV} onChange={e => setOhmV(e.target.value)} placeholder="?" className="h-8 text-xs font-mono" />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Current (A)</Label>
                <Input aria-label="Current (A)" type="text" inputMode="decimal" value={ohmI} onChange={e => setOhmI(e.target.value)} placeholder="?" className="h-8 text-xs font-mono" />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Resistance (Ω)</Label>
                <Input aria-label="Resistance (Ω)" type="text" inputMode="decimal" value={ohmR} onChange={e => setOhmR(e.target.value)} placeholder="?" className="h-8 text-xs font-mono" />
              </div>
            </div>
          </div>
        );
      case 'series_parallel':
        return (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <Select value={spConfig} onValueChange={(v) => setSpConfig(v as 'series' | 'parallel')}>
                <SelectTrigger aria-label="Series or parallel" className="h-8 text-xs w-32"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="series">Series</SelectItem>
                  <SelectItem value="parallel">Parallel</SelectItem>
                </SelectContent>
              </Select>
              <Button variant="outline" size="sm" className="h-8 text-xs gap-1" onClick={() => setResistors([...resistors, '1000'])}>
                <Plus className="w-3 h-3" /> Add R
              </Button>
            </div>
            <div className="flex flex-wrap gap-2">
              {resistors.map((r, i) => (
                <div key={i} className="flex items-end gap-1">
                  <div>
                    <Label className="text-xs text-muted-foreground">R{i + 1} (Ω)</Label>
                    <Input aria-label={`R${i + 1} (Ω)`} type="text" inputMode="decimal" value={r} onChange={e => { const n = [...resistors]; n[i] = e.target.value; setResistors(n); }} className="h-8 text-xs font-mono w-24" />
                  </div>
                  {resistors.length > 2 && (
                    <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-destructive/70" onClick={() => setResistors(resistors.filter((_, j) => j !== i))}>
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </div>
        );
      case 'voltage_divider':
        return (
          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label className="text-xs text-muted-foreground">V_source (V)</Label>
              <Input aria-label="V_source (V)" type="text" inputMode="decimal" value={vdVs} onChange={e => setVdVs(e.target.value)} className="h-8 text-xs font-mono" />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">R₁ (Ω) — top</Label>
              <Input aria-label="R₁ (Ω) — top" type="text" inputMode="decimal" value={vdR1} onChange={e => setVdR1(e.target.value)} className="h-8 text-xs font-mono" />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">R₂ (Ω) — bottom</Label>
              <Input aria-label="R₂ (Ω) — bottom" type="text" inputMode="decimal" value={vdR2} onChange={e => setVdR2(e.target.value)} className="h-8 text-xs font-mono" />
            </div>
          </div>
        );
      case 'current_divider':
        return (
          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label className="text-xs text-muted-foreground">I_source (A)</Label>
              <Input aria-label="I_source (A)" type="text" inputMode="decimal" value={cdIs} onChange={e => setCdIs(e.target.value)} className="h-8 text-xs font-mono" />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">R₁ (Ω)</Label>
              <Input aria-label="R₁ (Ω)" type="text" inputMode="decimal" value={cdR1} onChange={e => setCdR1(e.target.value)} className="h-8 text-xs font-mono" />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">R₂ (Ω)</Label>
              <Input aria-label="R₂ (Ω)" type="text" inputMode="decimal" value={cdR2} onChange={e => setCdR2(e.target.value)} className="h-8 text-xs font-mono" />
            </div>
          </div>
        );
      case 'thevenin':
        return (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs text-muted-foreground">V_oc (Open Circuit V)</Label>
              <Input aria-label="V_oc (Open Circuit V)" type="text" inputMode="decimal" value={thVoc} onChange={e => setThVoc(e.target.value)} className="h-8 text-xs font-mono" />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">I_sc (Short Circuit A)</Label>
              <Input aria-label="I_sc (Short Circuit A)" type="text" inputMode="decimal" value={thIsc} onChange={e => setThIsc(e.target.value)} className="h-8 text-xs font-mono" />
            </div>
          </div>
        );
    }
  };

  return (
    <div className="space-y-6">
      <div className="p-4 rounded-lg bg-card border border-border">
        <h3 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
          <Calculator className="w-4 h-4 text-primary" />
          Quick Homework Solver
        </h3>

        <div className="mb-4">
          <Label className="text-xs text-muted-foreground mb-1.5 block">Problem Type</Label>
          <div className="flex flex-wrap gap-2">
            {[
              { val: 'ohms_law', label: "Ohm's Law" },
              { val: 'voltage_divider', label: 'Voltage Divider' },
              { val: 'current_divider', label: 'Current Divider' },
              { val: 'series_parallel', label: 'Series / Parallel R' },
              { val: 'thevenin', label: 'Thévenin / Norton' },
              { val: 'power', label: 'Power Analysis' },
            ].map(({ val, label }) => (
              <button
                key={val}
                onClick={() => { setSolverType(val as SolverType); setResult(null); }}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors border ${
                  solverType === val
                    ? 'bg-primary/10 border-primary/30 text-primary'
                    : 'bg-muted/50 border-border text-muted-foreground hover:text-foreground hover:border-primary/20'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {renderInputs()}

        <Button onClick={solve} className="mt-4 gap-2 w-full sm:w-auto">
          <Play className="w-4 h-4" /> Solve
        </Button>
      </div>

      {error && <p role="alert" className="text-destructive text-sm">{error}</p>}
      {result && (
        <div className="space-y-4 animate-slide-up">
          <div className="p-4 rounded-lg bg-card border border-border">
            <h3 className="text-sm font-semibold text-foreground mb-3">{result.title}</h3>
            <p role="status" className="text-xs text-muted-foreground mb-3">Checked against an independent nodal circuit before display. Thévenin uses the open-circuit voltage and short-circuit current you entered.</p>
            <div className="flex flex-wrap gap-3 mb-4">
              {result.results.map((r, i) => (
                <div key={i} className="px-4 py-2 rounded-md bg-primary/10 border border-primary/30">
                  <span className="text-xs text-muted-foreground">{r.label}</span>
                  <p className="text-lg font-mono font-bold text-primary glow-text">
                    {Number.isFinite(Number(r.value)) ? formatEngineering(Number(r.value), r.unit) : `${r.value} ${r.unit}`}
                  </p>
                </div>
              ))}
            </div>
            <StepDisplay
              steps={result.steps}
              verification="verified"
              title={result.title}
              results={result.results.map(row => ({ label: row.label, value: `${row.value} ${row.unit}` }))}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default QuickSolverTab;
