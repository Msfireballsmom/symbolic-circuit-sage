import { useCountSolve } from "@/hooks/useFreeRun";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { solveAC, ACInput, ACResult, polarString, complexEngineering, complexMag, complexAngle } from "@/lib/circuit-solver";
import StepDisplay from "./StepDisplay";
import { Play, Waves } from "lucide-react";
import { parseField, formatEngineering, type FieldRule } from "@/lib/quantity";
import PreviousReport from "./PreviousReport";

const ACPhasorTab = () => {
  type Field = 'Vm' | 'phase' | 'frequency' | 'R' | 'L' | 'C';
  const RULES: Record<Field, FieldRule> = {
    Vm: { label: 'V_peak (V)', unit: 'V' },
    phase: { label: 'Phase (°)', unit: '' },
    frequency: { label: 'Frequency (Hz)', unit: 'Hz', positive: true },
    R: { label: 'R (Ω)', unit: 'Ω', positive: true },
    L: { label: 'L (H)', unit: 'H', positive: true, allowZero: true },
    C: { label: 'C (F)', unit: 'F', positive: true, allowZero: true },
  };
  // Raw text is kept so a typed "-" or a suffix such as "159n" is never lost.
  const [text, setText] = useState<Record<Field, string>>({ Vm: '170', phase: '0', frequency: '60', R: '100', L: '0.5', C: '0.00001' });
  const [config, setConfig] = useState<ACInput['config']>('series');
  const [result, setResult] = useState<ACResult | null>(null);
  useCountSolve(result !== null);
  const [previous, setPrevious] = useState<ACResult | null>(null);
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
      const parsed = Object.fromEntries((Object.keys(RULES) as Field[]).map(f => [f, parseField(text[f], RULES[f])])) as Record<Field, number>;
      const solved = solveAC({ ...parsed, config });
      setResult(solved);
      setPrevious(null);
    } catch (e) {
      setResult(null);
      setError(e instanceof Error ? e.message : 'Invalid AC input.');
    }
  };

  const PhasorDiagram = () => {
    if (!result) return null;
    const vectors = (config === 'parallel'
      ? [
          { c: result.currentR, label: 'I_R', color: 'hsl(185, 80%, 50%)' },
          { c: result.currentL, label: 'I_L', color: 'hsl(38, 90%, 55%)' },
          { c: result.currentC, label: 'I_C', color: 'hsl(0, 72%, 55%)' },
        ]
      : [
          { c: result.voltageR, label: 'V_R', color: 'hsl(185, 80%, 50%)' },
          { c: result.voltageL, label: 'V_L', color: 'hsl(38, 90%, 55%)' },
          { c: result.voltageC, label: 'V_C', color: 'hsl(0, 72%, 55%)' },
        ]).filter(v => complexMag(v.c) > 1e-6);

    const maxMag = Math.max(...vectors.map(v => complexMag(v.c)), 1);
    const scale = 80 / maxMag;
    const cx = 120, cy = 100;

    return (
      <svg viewBox="0 0 240 200" className="w-full max-w-xs">
        {/* Axes */}
        <line x1={20} x2={220} y1={cy} y2={cy} className="stroke-border" strokeWidth="0.5" />
        <line x1={cx} x2={cx} y1={10} y2={190} className="stroke-border" strokeWidth="0.5" />
        <text x={225} y={cy + 4} className="fill-muted-foreground text-[8px] font-mono">Re</text>
        <text x={cx + 3} y={8} className="fill-muted-foreground text-[8px] font-mono">Im</text>
        {/* Vectors */}
        {vectors.map((v, i) => {
          const x2 = cx + v.c.re * scale;
          const y2 = cy - v.c.im * scale;
          return (
            <g key={i}>
              <line x1={cx} y1={cy} x2={x2} y2={y2} stroke={v.color} strokeWidth="2" markerEnd="url(#arrow)" />
              <text x={x2 + (v.c.re >= 0 ? 4 : -28)} y={y2 - 4} fill={v.color} className="text-[8px] font-mono">{v.label}</text>
            </g>
          );
        })}
        <defs>
          <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" className="fill-foreground" />
          </marker>
        </defs>
      </svg>
    );
  };

  return (
    <div className="space-y-6">
      <div className="p-4 rounded-lg bg-card border border-border">
        <h3 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
          <Waves className="w-4 h-4 text-primary" />
          AC Phasor — Series or Parallel RLC
        </h3>
        <p className="text-xs text-muted-foreground mb-4">Peak phasors. R stays positive. Set L or C to 0 to omit that element. The answer is withheld unless time-domain samples and the RMS power split agree.</p>
        <div className="mb-4 max-w-xs">
          <Label className="text-xs text-muted-foreground">Configuration</Label>
          <Select value={config} onValueChange={value => { markEdited(); setConfig(value as ACInput['config']); }}>
            <SelectTrigger aria-label="Configuration" className="h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="series">Series — one current</SelectItem>
              <SelectItem value="parallel">Parallel — one voltage</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          {error && <p role="alert" className="text-destructive">{error}</p>}
          <div>
            <Label className="text-xs text-muted-foreground">V_peak (V)</Label>
            <Input aria-label="V_peak (V)" type="text" inputMode="decimal" value={text.Vm} onChange={e => update('Vm', e.target.value)} className="h-8 text-xs font-mono" />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Phase (°)</Label>
            <Input aria-label="Phase (°)" type="text" inputMode="decimal" value={text.phase} onChange={e => update('phase', e.target.value)} className="h-8 text-xs font-mono" />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Frequency (Hz)</Label>
            <Input aria-label="Frequency (Hz)" type="text" inputMode="decimal" value={text.frequency} onChange={e => update('frequency', e.target.value)} className="h-8 text-xs font-mono" />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">R (Ω)</Label>
            <Input aria-label="R (Ω)" type="text" inputMode="decimal" value={text.R} onChange={e => update('R', e.target.value)} className="h-8 text-xs font-mono" />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">L (H)</Label>
            <Input aria-label="L (H)" type="text" inputMode="decimal" value={text.L} onChange={e => update('L', e.target.value)} className="h-8 text-xs font-mono" step="any" />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">C (F)</Label>
            <Input aria-label="C (F)" type="text" inputMode="decimal" value={text.C} onChange={e => update('C', e.target.value)} className="h-8 text-xs font-mono" step="any" />
          </div>
        </div>

        <Button onClick={solve} className="mt-4 gap-2 w-full sm:w-auto">
          <Play className="w-4 h-4" /> Solve AC Circuit
        </Button>
      </div>

      {result && (
        <div className="space-y-4 animate-slide-up">
          <div className="p-4 rounded-lg bg-card border border-border">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
              <div className="px-3 py-2 rounded-md bg-primary/10 border border-primary/30">
                <span className="text-xs text-muted-foreground">|Z|</span>
                <p className="text-sm font-mono font-bold text-primary">{formatEngineering(complexMag(result.impedance), 'Ω')}</p>
              </div>
              <div className="px-3 py-2 rounded-md bg-primary/10 border border-primary/30">
                <span className="text-xs text-muted-foreground">∠Z</span>
                <p className="text-sm font-mono font-bold text-primary">{complexAngle(result.impedance).toFixed(1)}°</p>
              </div>
              <div className="px-3 py-2 rounded-md bg-accent/10 border border-accent/30">
                <span className="text-xs text-muted-foreground">P (Real)</span>
                <p className="text-sm font-mono font-bold text-accent">{formatEngineering(result.powerReal, 'W')}</p>
              </div>
              <div className="px-3 py-2 rounded-md bg-success/10 border border-success/30">
                <span className="text-xs text-muted-foreground">PF</span>
                <p className="text-sm font-mono font-bold text-success">{result.powerFactor.toFixed(4)}</p>
              </div>
              <div className="px-3 py-2 rounded-md bg-primary/10 border border-primary/30">
                <span className="text-xs text-muted-foreground">Q (Reactive)</span>
                <p className="text-sm font-mono font-bold text-primary">{result.powerReactive.toFixed(2)} VAR</p>
              </div>
              <div className="px-3 py-2 rounded-md bg-primary/10 border border-primary/30">
                <span className="text-xs text-muted-foreground">S (Apparent)</span>
                <p className="text-sm font-mono font-bold text-primary">{result.powerApparent.toFixed(2)} VA</p>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="p-3 rounded-md bg-muted/50 border border-border">
                <h4 className="text-xs font-semibold text-muted-foreground mb-2">Impedance & Current</h4>
                <p className="font-mono text-xs text-equation">Z = {complexEngineering(result.impedance, '')} Ω</p>
                <p className="font-mono text-xs text-equation">Z = {polarString(result.impedance, 'Ω')}</p>
                <p className="font-mono text-xs text-equation mt-1">I = {complexEngineering(result.current, '')} A</p>
                <p className="font-mono text-xs text-equation">I = {polarString(result.current, 'A')}</p>
              </div>
              <div className="flex justify-center items-center">
                <PhasorDiagram />
              </div>
            </div>
          </div>

          <div className="p-4 rounded-lg bg-card border border-border">
            <StepDisplay
              steps={result.steps}
              verification="verified"
              title="AC Phasor"
              results={[
                { label: '|Z|', value: `${complexMag(result.impedance).toFixed(4)} Ω` },
                { label: '∠Z', value: `${complexAngle(result.impedance).toFixed(2)}°` },
                { label: 'I', value: complexEngineering(result.current, 'A') },
                { label: 'P', value: `${result.powerReal.toFixed(4)} W` },
                { label: 'Q', value: `${result.powerReactive.toFixed(4)} VAR` },
                { label: 'S', value: `${result.powerApparent.toFixed(4)} VA` },
                { label: 'pf', value: result.powerFactor.toFixed(4) },
              ]}
            />
          </div>
        </div>
      )}
      {!result && previous && (
        <PreviousReport steps={previous.steps} title="AC Phasor Analysis" />
      )}
    </div>
  );
};

export default ACPhasorTab;
