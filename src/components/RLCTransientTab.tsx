import { useCountSolve } from "@/hooks/useFreeRun";
import { errorMessage } from '@/lib/utils';
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { solveRLC, RLCInput, RLCResult } from "@/lib/circuit-solver";
import { defaultRLCInput, suggestRLCFinalTime } from "@/lib/rlc-settling";
import { solveResonance } from "@/lib/resonance";
import { RLC_RESIDUAL_TOLERANCE } from "@/lib/rlc-verification";
import StepDisplay from "./StepDisplay";
import { Play, Waves } from "lucide-react";
import { parseField, type FieldRule } from "@/lib/quantity";
import PreviousReport from "./PreviousReport";

const RLCTransientTab = () => {
  const defaults = defaultRLCInput();
  type Field = 'R' | 'L' | 'C' | 'Vs' | 'vC0' | 'iL0' | 'tFinal';
  const [topology, setTopology] = useState<RLCInput['topology']>(defaults.topology);
  const [excitation, setExcitation] = useState<RLCInput['excitation']>(defaults.excitation);
  // Raw text is kept so a typed "-" or a suffix such as "100n" is never lost.
  const [text, setText] = useState<Record<Field, string>>({
    R: String(defaults.R), L: String(defaults.L), C: String(defaults.C), Vs: String(defaults.Vs),
    vC0: String(defaults.vC0), iL0: String(defaults.iL0), tFinal: String(defaults.tFinal),
  });
  const [atRest, setAtRest] = useState(true);
  const [autoFinalTime, setAutoFinalTime] = useState(true);
  const [showVC, setShowVC] = useState(true);
  const [showIL, setShowIL] = useState(true);
  const [result, setResult] = useState<RLCResult | null>(null);
  useCountSolve(result !== null);
  const [previous, setPrevious] = useState<RLCResult | null>(null);
  const [error, setError] = useState('');

  const markEdited = () => {
    if (result) setPrevious(result);
    setResult(null);
  };

  // Parse the text fields; invalid fields become NaN for the suggestion only,
  // and solve() reports them by name.
  const parsedOrNaN = (field: Field, rule: FieldRule) => {
    try { return parseField(text[field], rule); } catch { return NaN; }
  };
  const numericInput = (): RLCInput => ({
    topology, excitation,
    R: parsedOrNaN('R', { label: 'R (Ω)', unit: 'Ω' }),
    L: parsedOrNaN('L', { label: 'L (H)', unit: 'H' }),
    C: parsedOrNaN('C', { label: 'C (F)', unit: 'F' }),
    Vs: excitation === 'step' ? parsedOrNaN('Vs', { label: 'V_source (V)', unit: 'V' }) : 0,
    vC0: parsedOrNaN('vC0', { label: 'v_C(0⁺) (V)', unit: 'V' }),
    iL0: parsedOrNaN('iL0', { label: 'i_L(0⁺) (A)', unit: 'A' }),
    tFinal: parsedOrNaN('tFinal', { label: 't_final (s)', unit: 's' }),
  });
  const numeric = numericInput();
  const suggestion = useMemo(() => {
    try {
      return { time: suggestRLCFinalTime({ ...numeric, vC0: atRest ? 0 : numeric.vC0, iL0: atRest ? 0 : numeric.iL0 }), error: '' };
    } catch (e: unknown) {
      return { time: undefined, error: e instanceof Error ? e.message : 'Cannot suggest t_final.' };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text.R, text.L, text.C, text.Vs, text.vC0, text.iL0, topology, excitation, atRest]);

  const update = (field: Field, val: string) => {
    markEdited();
    setText(prev => ({ ...prev, [field]: val }));
  };

  const solve = (extendedTime?: number) => {
    try {
      setError('');
      const input: RLCInput = {
        topology, excitation,
        R: parseField(text.R, { label: 'R (Ω)', unit: 'Ω', positive: true }),
        L: parseField(text.L, { label: 'L (H)', unit: 'H', positive: true }),
        C: parseField(text.C, { label: 'C (F)', unit: 'F', positive: true }),
        Vs: excitation === 'step' ? parseField(text.Vs, { label: 'V_source (V)', unit: 'V' }) : 0,
        vC0: atRest ? 0 : parseField(text.vC0, { label: 'v_C(0⁺) (V)', unit: 'V' }),
        iL0: atRest ? 0 : parseField(text.iL0, { label: 'i_L(0⁺) (A)', unit: 'A' }),
        tFinal: 1,
      };
      let time = extendedTime;
      if (time === undefined) {
        if (autoFinalTime) {
          if (suggestion.time === undefined) throw new Error(suggestion.error || 'Cannot suggest t_final.');
          time = suggestion.time;
        } else {
          time = parseField(text.tFinal, { label: 't_final (s)', unit: 's', positive: true });
        }
      }
      const solved = solveRLC({ ...input, tFinal: time });
      if (!solved.verification.physicalOk) throw new Error('Physical residuals did not pass. Answer withheld.');
      setResult(solved);
      setPrevious(null);
    } catch (e) {
      setError(errorMessage(e));
      setResult(null);
    }
  };

  const renderChart = () => {
    if (!result) return null;
    if (!showVC && !showIL) return null;
    const maxT = result.pointsVC[result.pointsVC.length - 1].t;
    const W = 600, H = 220, padL = 62, padR = 62, padT = 30, padB = 48;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const niceRange = (vals: number[]) => {
      const lo = Math.min(...vals, 0); let hi = Math.max(...vals, 0);
      if (hi - lo < 1e-15) { hi = lo + 1; }
      const span = hi - lo;
      return { lo: lo - span * 0.05, hi: hi + span * 0.05 };
    };
    const vRange = niceRange(result.pointsVC.map(p => p.value));
    const iRange = niceRange(result.pointsIL.map(p => p.value));
    const toX = (t: number) => padL + (t / maxT) * plotW;
    const toYV = (v: number) => padT + plotH - ((v - vRange.lo) / (vRange.hi - vRange.lo)) * plotH;
    const toYI = (v: number) => padT + plotH - ((v - iRange.lo) / (iRange.hi - iRange.lo)) * plotH;
    const ticks = [0, 0.25, 0.5, 0.75, 1];
    const fmtTick = (v: number) => Math.abs(v) >= 1000 || (Math.abs(v) < 0.01 && v !== 0) ? v.toExponential(1) : String(Number(v.toPrecision(3)));
    const path = (pts: { t: number; value: number }[], toY: (v: number) => number) =>
      pts.map((p, i) => (i === 0 ? 'M' : 'L') + toX(p.t).toFixed(1) + ',' + toY(p.value).toFixed(1)).join(' ');
    const peak = result.pointsVC.reduce((a, p) => (p.value > a.value ? p : a), result.pointsVC[0]);

    return (
      <svg role="img" aria-label="Capacitor voltage and inductor current waveforms" viewBox={'0 0 ' + W + ' ' + H} className="w-full max-w-2xl" preserveAspectRatio="xMidYMid meet">
        {ticks.map(frac => {
          const y = padT + frac * plotH;
          return <line key={frac} x1={padL} x2={W - padR} y1={y} y2={y} className="stroke-border" strokeWidth="0.5" />;
        })}
        <line x1={padL} x2={W - padR} y1={padT + plotH} y2={padT + plotH} className="stroke-muted-foreground" strokeWidth="1" />
        <line x1={padL} x2={padL} y1={padT} y2={padT + plotH} className="stroke-muted-foreground" strokeWidth="1" />
        <line x1={W - padR} x2={W - padR} y1={padT} y2={padT + plotH} className="stroke-muted-foreground" strokeWidth="1" />

        {/* Time axis ticks */}
        {ticks.map(frac => {
          const t = frac * maxT;
          return (
            <g key={'t' + frac}>
              <line x1={toX(t)} x2={toX(t)} y1={padT + plotH} y2={padT + plotH + 4} className="stroke-muted-foreground" strokeWidth="1" />
              <text x={toX(t)} y={padT + plotH + 16} className="fill-muted-foreground text-[9px] font-mono" textAnchor="middle">{fmtTick(t)}</text>
            </g>
          );
        })}
        <text x={padL + plotW / 2} y={H - 6} className="fill-muted-foreground text-[10px] font-mono" textAnchor="middle">Time (s)</text>

        {/* Left axis: capacitor voltage */}
        {showVC && ticks.map(frac => {
          const v = vRange.hi - frac * (vRange.hi - vRange.lo);
          return <text key={'v' + frac} x={padL - 5} y={padT + frac * plotH + 3} className="fill-primary text-[9px] font-mono" textAnchor="end">{fmtTick(v)}</text>;
        })}
        {showVC && <text x={12} y={padT + plotH / 2} transform={'rotate(-90 12 ' + (padT + plotH / 2) + ')'} className="fill-primary text-[10px] font-mono" textAnchor="middle">v_C (V)</text>}

        {/* Right axis: inductor current */}
        {showIL && ticks.map(frac => {
          const v = iRange.hi - frac * (iRange.hi - iRange.lo);
          return <text key={'i' + frac} x={W - padR + 5} y={padT + frac * plotH + 3} className="fill-accent text-[9px] font-mono" textAnchor="start">{fmtTick(v)}</text>;
        })}
        {showIL && <text x={W - 12} y={padT + plotH / 2} transform={'rotate(90 ' + (W - 12) + ' ' + (padT + plotH / 2) + ')'} className="fill-accent text-[10px] font-mono" textAnchor="middle">i_L (A)</text>}

        {showVC && <path d={path(result.pointsVC, toYV)} fill="none" className="stroke-primary" strokeWidth="2" strokeLinecap="round" data-series="vC" />}
        {showIL && <path d={path(result.pointsIL, toYI)} fill="none" className="stroke-accent" strokeWidth="2" strokeLinecap="round" data-series="iL" />}

        {showVC && (
          <text x={Math.min(Math.max(toX(peak.t), padL + 40), W - padR - 40)} y={Math.max(toYV(peak.value) - 6, 10)} className="fill-primary text-[9px] font-mono" textAnchor="middle" data-peak="vC">
            peak {Number(peak.value.toPrecision(4))} V at {Number(peak.t.toPrecision(3))} s
          </text>
        )}

        {/* Legend */}
        {[showVC ? 'v_C(t), left axis' : null, showIL ? 'i_L(t), right axis' : null].filter(Boolean).map((label, di) => (
          <g key={label}>
            <line x1={W - padR - 120} x2={W - padR - 100} y1={padT + 10 + di * 14} y2={padT + 10 + di * 14} className={di === 0 && showVC ? 'stroke-primary' : 'stroke-accent'} strokeWidth="2" />
            <text x={W - padR - 96} y={padT + 14 + di * 14} className="fill-muted-foreground text-[9px] font-mono">{label}</text>
          </g>
        ))}
      </svg>
    );
  };

  const dampingLabel = result ? {
    overdamped: 'Overdamped (α > ω₀)',
    underdamped: 'Underdamped (α < ω₀)',
    critically_damped: 'Critically Damped (α = ω₀)',
  }[result.dampingType] : '';

  const dampingColor = result ? {
    overdamped: 'text-warning',
    underdamped: 'text-primary',
    critically_damped: 'text-success',
  }[result.dampingType] : '';

  return (
    <div className="space-y-6">
      <div className="p-4 rounded-lg bg-card border border-border">
        <h3 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
          <Waves className="w-4 h-4 text-primary" />
          Second-Order RLC Transient Parameters
        </h3>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          <div>
            <Label className="text-xs text-muted-foreground">Topology</Label>
            <Select value={topology} onValueChange={v => { markEdited(); setTopology(v as RLCInput['topology']); }}>
              <SelectTrigger aria-label="Topology" className="h-8 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="series">Series RLC</SelectItem>
                <SelectItem value="parallel">Parallel RLC</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Excitation</Label>
            <Select value={excitation} onValueChange={v => { markEdited(); setExcitation(v as RLCInput['excitation']); }}>
              <SelectTrigger aria-label="Excitation" className="h-8 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="natural">Natural (source-free)</SelectItem>
                <SelectItem value="step">Step Input</SelectItem>
              </SelectContent>
            </Select>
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
          {excitation === 'step' && (
            <div>
              <Label className="text-xs text-muted-foreground">V_source (V)</Label>
              <Input aria-label="V_source (V)" type="text" inputMode="decimal" value={text.Vs} onChange={e => update('Vs', e.target.value)} className="h-8 text-xs font-mono" />
            </div>
          )}
        </div>

        {/* Initial conditions */}
        <div className="mt-4 p-3 rounded-md bg-muted/50 border border-border">
          <div className="flex items-center justify-between mb-2">
            <Label className="text-xs text-muted-foreground">Initial Conditions</Label>
            <div className="flex items-center gap-2">
              <Label className="text-xs text-muted-foreground">At rest</Label>
              <Switch aria-label="At rest" checked={atRest} onCheckedChange={value => { markEdited(); setAtRest(value); }} />
            </div>
          </div>
          {!atRest && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-muted-foreground">v_C(0⁺) (V)</Label>
                <Input aria-label="v_C(0⁺) (V)" type="text" inputMode="decimal" value={text.vC0} onChange={e => update('vC0', e.target.value)} className="h-8 text-xs font-mono" />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">i_L(0⁺) (A)</Label>
                <Input aria-label="i_L(0⁺) (A)" type="text" inputMode="decimal" value={text.iL0} onChange={e => update('iL0', e.target.value)} className="h-8 text-xs font-mono" />
              </div>
            </div>
          )}
        </div>

        <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-4">
          <div>
            <Label htmlFor="rlc-final-time" className="text-xs text-muted-foreground">t_final (s)</Label>
            <Input id="rlc-final-time" type="text" inputMode="decimal" value={autoFinalTime ? (suggestion.time !== undefined ? String(suggestion.time) : '') : text.tFinal} disabled={autoFinalTime} onChange={e => update('tFinal', e.target.value)} className="h-8 text-xs font-mono" />
            {autoFinalTime && suggestion.time !== undefined && <p className="text-[11px] text-muted-foreground mt-1">Auto uses t_final = {suggestion.time} s.</p>}
          </div>
          <div className="flex items-center gap-2">
            <Switch id="rlc-auto-final-time" checked={autoFinalTime} onCheckedChange={value => {
              if (!value && suggestion.time !== undefined) if (suggestion.time !== undefined) setText(prev => ({ ...prev, tFinal: String(suggestion.time) }));
              setAutoFinalTime(value);
              markEdited();
              setError('');
            }} />
            <Label htmlFor="rlc-auto-final-time" className="text-xs text-muted-foreground">Auto t_final</Label>
          </div>
        </div>
        {autoFinalTime && suggestion.error && <p className="mt-2 text-sm text-destructive">{suggestion.error}</p>}

        <Button onClick={() => solve()} className="mt-4 gap-2 w-full sm:w-auto">
          <Play className="w-4 h-4" /> Solve 2nd-Order RLC
        </Button>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/30 text-destructive text-sm font-mono">
          Error: {error}
        </div>
      )}

      {result && !result.verification.ok && result.verification.physicalOk && !result.verification.settled && (
        <div className="space-y-4" aria-label="Unsettled endpoint">
          <p role="status" className="text-warning text-sm">
            The endpoint has not settled at t_final = {result.pointsVC[result.pointsVC.length - 1].t} s.
            The last plotted sample is not the final value. The certified answer is withheld.
          </p>
          {renderChart()}
          <div className="text-sm font-mono space-y-1">
            {result.verification.endpoint.map(check => (
              <p key={check.name}>{check.name}: residual {check.residual.toExponential(6)} {check.unit} (tolerance {(RLC_RESIDUAL_TOLERANCE * Math.max(1e-12, Math.abs(check.scale))).toExponential(2)} {check.unit})</p>
            ))}
          </div>
          {suggestion.time !== undefined ? (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">The endpoint audit passes with t_final = {suggestion.time} s.</p>
              <Button onClick={() => {
                if (suggestion.time !== undefined) setText(prev => ({ ...prev, tFinal: String(suggestion.time) }));
                solve(suggestion.time);
              }}>Extend t_final to {suggestion.time} s and re-solve</Button>
            </div>
          ) : <p className="text-sm text-destructive">{suggestion.error}</p>}
        </div>
      )}

      {result?.verification.ok && (
        <div className="space-y-4 animate-slide-up">
          <p role="status" className={result.verification.ok ? 'text-success text-sm' : 'text-warning text-sm'}>
            {result.verification.ok
              ? 'Verified — tested RLC scope; physical and steady-state residuals pass.'
              : 'Unverified steady-state endpoint — physical equations pass, but t_final has not settled. The last plotted sample is not the final value.'}
          </p>
          <div className="p-4 rounded-lg bg-card border border-border">
            {/* Key results */}
            <div className="flex flex-wrap gap-3 mb-4">
              <div className="px-4 py-2 rounded-md bg-primary/10 border border-primary/30">
                <span className="text-xs text-muted-foreground" title="Neper frequency: how fast the ringing dies away. Larger α means the oscillation fades sooner.">α (damping, nepers/s)</span>
                <p className="text-lg font-mono font-bold text-primary glow-text">{result.alpha.toFixed(2)} Np/s</p>
              </div>
              <div className="px-4 py-2 rounded-md bg-primary/10 border border-primary/30">
                <span className="text-xs text-muted-foreground">ω₀ (Resonant)</span>
                <p className="text-lg font-mono font-bold text-primary">{result.omega0.toFixed(2)} rad/s</p>
              </div>
              {result.omegaD !== undefined && (
                <div className="px-4 py-2 rounded-md bg-accent/10 border border-accent/30">
                  <span className="text-xs text-muted-foreground">ω_d (Damped)</span>
                  <p className="text-lg font-mono font-bold text-accent">{result.omegaD.toFixed(2)} rad/s</p>
                </div>
              )}
              <div className="px-4 py-2 rounded-md bg-secondary border border-border">
                <span className="text-xs text-muted-foreground">Damping</span>
                <p className={`text-sm font-mono font-bold ${dampingColor}`}>{dampingLabel}</p>
              </div>
              {(() => {
                try {
                  const resonance = solveResonance({ topology, R: numeric.R, L: numeric.L, C: numeric.C });
                  return (
                    <>
                      <div className="px-4 py-2 rounded-md bg-primary/10 border border-primary/30">
                        <span className="text-xs text-muted-foreground">f₀</span>
                        <p className="text-lg font-mono font-bold text-primary">{resonance.f0.toFixed(3)} Hz</p>
                      </div>
                      <div className="px-4 py-2 rounded-md bg-primary/10 border border-primary/30">
                        <span className="text-xs text-muted-foreground">Q</span>
                        <p className="text-lg font-mono font-bold text-primary">{resonance.q.toFixed(4)}</p>
                      </div>
                      <div className="px-4 py-2 rounded-md bg-primary/10 border border-primary/30">
                        <span className="text-xs text-muted-foreground">BW</span>
                        <p className="text-lg font-mono font-bold text-primary">{resonance.bandwidthHz.toFixed(3)} Hz</p>
                      </div>
                    </>
                  );
                } catch {
                  return null;
                }
              })()}
            </div>

            {/* Equations */}
            <div className="space-y-2 mb-4">
              <div className="p-3 rounded-md bg-muted/50 border border-border">
                <span className="text-xs text-muted-foreground block mb-1">v_C(t)</span>
                <p className="font-mono text-sm text-equation break-all">{result.equationVC}</p>
              </div>
              <div className="p-3 rounded-md bg-muted/50 border border-border">
                <span className="text-xs text-muted-foreground block mb-1">i_L(t)</span>
                <p className="font-mono text-sm text-equation break-all">{result.equationIL}</p>
              </div>
            </div>

            {/* Plot toggles */}
            <div className="flex items-center gap-4 mb-3">
              <div className="flex items-center gap-2">
                <Switch checked={showVC} onCheckedChange={setShowVC} />
                <Label className="text-xs text-muted-foreground">v_C(t)</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch checked={showIL} onCheckedChange={setShowIL} />
                <Label className="text-xs text-muted-foreground">i_L(t)</Label>
              </div>
            </div>

            {renderChart()}
          </div>

          <div className="p-4 rounded-lg bg-card border border-border">
            <StepDisplay
              steps={result.steps}
              verification="verified"
              title="Second-Order RLC"
              results={[
                { label: 'α', value: `${result.alpha.toFixed(2)} Np/s` },
                { label: 'ω0', value: `${result.omega0.toFixed(2)} rad/s` },
                { label: 'Damping', value: dampingLabel },
                ...(() => {
                  try {
                    const resonance = solveResonance({ topology, R: numeric.R, L: numeric.L, C: numeric.C });
                    return [
                      { label: 'f0', value: `${resonance.f0.toPrecision(6)} Hz` },
                      { label: 'Q', value: resonance.q.toPrecision(6) },
                      { label: 'BW', value: `${resonance.bandwidthHz.toPrecision(6)} Hz` },
                    ];
                  } catch {
                    return [];
                  }
                })(),
              ]}
            />
          </div>
        </div>
      )}
      {!result && previous && (
        <PreviousReport steps={previous.steps} title="2nd-Order RLC Transient" />
      )}
    </div>
  );
};

export default RLCTransientTab;
