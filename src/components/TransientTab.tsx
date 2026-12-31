import { useCountSolve } from "@/hooks/useFreeRun";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { solveTransient, TransientInput, TransientResult } from "@/lib/circuit-solver";
import StepDisplay from "./StepDisplay";
import { Play, Timer } from "lucide-react";
import { solveVerifiedTransient } from '@/lib/verified-transient';
import { withNodeNames } from '@/lib/saved-problems';
import { parseField, formatEngineering, type FieldRule } from "@/lib/quantity";
import PreviousReport from "./PreviousReport";

const TransientTab = () => {
  type Field = 'R' | 'L_or_C' | 'Vs' | 'initialValue' | 'tFinal';
  const [type, setType] = useState<TransientInput['type']>('RC');
  // Defaults: tau = 1 s, and t_final = 5 s = 5 tau so the curve reaches steady state.
  const [text, setText] = useState<Record<Field, string>>({ R: '1000', L_or_C: '0.001', Vs: '10', initialValue: '0', tFinal: '5' });
  const [result, setResult] = useState<TransientResult | null>(null);
  useCountSolve(result !== null);
  const [resultType, setResultType] = useState<TransientInput['type']>('RC');
  const [previous, setPrevious] = useState<TransientResult | null>(null);
  const [error, setError] = useState('');

  const markEdited = () => {
    if (result) setPrevious(result);
    setResult(null);
    setError('');
  };
  const update = (field: Field, val: string) => {
    markEdited();
    setText(prev => ({ ...prev, [field]: val }));
  };

  const solve = () => {
    try {
      setError('');
      const storage = type === 'RC' ? 'C (F)' : 'L (H)';
      const rules: Record<Field, FieldRule> = {
        R: { label: 'R (Ω)', unit: 'Ω', positive: true },
        L_or_C: { label: storage, unit: type === 'RC' ? 'F' : 'H', positive: true },
        Vs: { label: 'V_source (V)', unit: 'V' },
        initialValue: { label: type === 'RC' ? 'v(0⁺) (V)' : 'i(0⁺) (A)', unit: type === 'RC' ? 'V' : 'A' },
        tFinal: { label: 't_final (s)', unit: 's', positive: true },
      };
      const parsed = Object.fromEntries((Object.keys(rules) as Field[]).map(f => [f, parseField(text[f], rules[f])])) as Record<Field, number>;
      setResult(solveVerifiedTransient({ type, ...parsed }));
      setResultType(type);
      setPrevious(null);
    } catch (e) {
      setResult(null);
      setError(e instanceof Error ? e.message : 'Unverified transient.');
    }
  };

  // Simple SVG chart
  const renderChart = () => {
    if (!result) return null;
    const { points } = result;
    const maxT = points[points.length - 1].t;
    const vals = points.map(p => p.value);
    const minV = Math.min(...vals);
    const maxV = Math.max(...vals);
    const range = maxV - minV || 1;
    const W = 600, H = 200, pad = 40;

    const toX = (t: number) => pad + (t / maxT) * (W - 2 * pad);
    const toY = (v: number) => H - pad - ((v - minV) / range) * (H - 2 * pad);

    const pathD = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${toX(p.t).toFixed(1)},${toY(p.value).toFixed(1)}`).join(' ');

    // tau marker
    const tauX = toX(result.tau);
    const tauVal = points.find(p => Math.abs(p.t - result.tau) < maxT / 200)?.value ?? 0;

    return (
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-2xl" preserveAspectRatio="xMidYMid meet">
        {/* Grid lines */}
        {[0, 0.25, 0.5, 0.75, 1].map(frac => (
          <line key={frac} x1={pad} x2={W - pad} y1={pad + frac * (H - 2 * pad)} y2={pad + frac * (H - 2 * pad)} className="stroke-border" strokeWidth="0.5" />
        ))}
        {/* Axes */}
        <line x1={pad} x2={W - pad} y1={H - pad} y2={H - pad} className="stroke-muted-foreground" strokeWidth="1" />
        <line x1={pad} x2={pad} y1={pad} y2={H - pad} className="stroke-muted-foreground" strokeWidth="1" />
        {/* Response curve */}
        <path d={pathD} fill="none" className="stroke-primary" strokeWidth="2.5" strokeLinecap="round" />
        {/* Tau marker */}
        {result.tau < maxT && (
          <>
            <line x1={tauX} x2={tauX} y1={pad} y2={H - pad} className="stroke-accent" strokeWidth="1" strokeDasharray="4,3" />
            <text x={tauX + 4} y={pad + 12} className="fill-accent text-[10px] font-mono">τ</text>
          </>
        )}
        {/* Labels */}
        <text x={W / 2} y={H - 5} className="fill-muted-foreground text-[10px] font-mono" textAnchor="middle">Time (s)</text>
        <text x={5} y={H / 2} className="fill-muted-foreground text-[10px] font-mono" textAnchor="middle" transform={`rotate(-90, 10, ${H / 2})`}>
          {type === 'RC' ? 'v(t)' : 'i(t)'}
        </text>
        {/* Min/Max labels */}
        <text x={pad - 4} y={H - pad + 3} className="fill-muted-foreground text-[9px] font-mono" textAnchor="end">{Number(minV.toPrecision(3))}</text>
        <text x={pad - 4} y={pad + 4} className="fill-muted-foreground text-[9px] font-mono" textAnchor="end">{Number(maxV.toPrecision(3))}</text>
      </svg>
    );
  };

  return (
    <div className="space-y-6">
      <div className="p-4 rounded-lg bg-card border border-border">
        <h3 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
          <Timer className="w-4 h-4 text-primary" />
          First-Order Transient Parameters
        </h3>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          <div>
            <Label className="text-xs text-muted-foreground">Circuit Type</Label>
            <Select value={type} onValueChange={(v) => { markEdited(); setType(v as 'RC' | 'RL'); }}>
              <SelectTrigger aria-label="Circuit Type" className="h-8 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="RC">RC Circuit</SelectItem>
                <SelectItem value="RL">RL Circuit</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">R (Ω)</Label>
            <Input aria-label="R (Ω)" type="text" inputMode="decimal" value={text.R} onChange={e => update('R', e.target.value)} className="h-8 text-xs font-mono" />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">{type === 'RC' ? 'C (F)' : 'L (H)'}</Label>
            <Input aria-label={`${type === 'RC' ? 'C (F)' : 'L (H)'}`} type="text" inputMode="decimal" value={text.L_or_C} onChange={e => update('L_or_C', e.target.value)} className="h-8 text-xs font-mono" step="any" />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">V_source (V)</Label>
            <Input aria-label="V_source (V)" type="text" inputMode="decimal" value={text.Vs} onChange={e => update('Vs', e.target.value)} className="h-8 text-xs font-mono" />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">{type === 'RC' ? 'v(0⁺)' : 'i(0⁺)'}</Label>
            <Input aria-label={`${type === 'RC' ? 'v(0⁺)' : 'i(0⁺)'}`} type="text" inputMode="decimal" value={text.initialValue} onChange={e => update('initialValue', e.target.value)} className="h-8 text-xs font-mono" />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">t_final (s)</Label>
            <Input aria-label="t_final (s)" type="text" inputMode="decimal" value={text.tFinal} onChange={e => update('tFinal', e.target.value)} className="h-8 text-xs font-mono" step="any" />
          </div>
        </div>

        <Button onClick={solve} className="mt-4 gap-2 w-full sm:w-auto">
          <Play className="w-4 h-4" /> Analyze Transient
        </Button>
      </div>

      {error && <p role="alert" className="text-destructive">{error}</p>}
      {result && (
        <div className="space-y-4 animate-slide-up">
          <p role="status" className="text-success text-sm">Verified — explicit series RC/RL; independent endpoint equations, continuity and power checks passed.</p>
          <div className="p-4 rounded-lg bg-card border border-border">
            <div className="flex flex-wrap gap-4 mb-4">
              <div className="px-4 py-2 rounded-md bg-primary/10 border border-primary/30">
                <span className="text-xs text-muted-foreground">Time Constant τ</span>
                <p className="text-lg font-mono font-bold text-primary glow-text">{formatEngineering(result.tau, 's')}</p>
              </div>
              <div className="px-4 py-2 rounded-md bg-accent/10 border border-accent/30">
                <span className="text-xs text-muted-foreground">Final Value</span>
                <p className="text-lg font-mono font-bold text-accent">{formatEngineering(result.finalValue, resultType === 'RC' ? 'V' : 'A')}</p>
              </div>
            </div>

            <div className="p-3 rounded-md bg-muted/50 border border-border mb-4">
              <span className="text-xs text-muted-foreground block mb-1">Response Equation</span>
              <p className="font-mono text-sm text-equation break-all">{result.equation}</p>
            </div>

            {renderChart()}
          </div>

          <div className="p-4 rounded-lg bg-card border border-border">
            <StepDisplay
              steps={result.steps.map(withNodeNames)}
              verification="verified"
              title="First-Order Transient"
              results={[
                { label: 'τ', value: formatEngineering(result.tau, 's') },
                { label: 'Final value', value: formatEngineering(result.finalValue, resultType === 'RC' ? 'V' : 'A') },
              ]}
            />
          </div>
        </div>
      )}
      {!result && previous && (
        <PreviousReport steps={previous.steps} title="First-Order Transient" />
      )}
    </div>
  );
};

export default TransientTab;
