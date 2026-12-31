import { useCountSolve } from "@/hooks/useFreeRun";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Play, BarChart3 } from "lucide-react";
import StepDisplay from "./StepDisplay";
import { parseField } from '@/lib/quantity';
import PreviousReport from './PreviousReport';
import { solveBode, type BodePoint, type BodeFilter } from '@/lib/bode';

type FilterType = BodeFilter;

const BodePlotTab = () => {
  const [filterType, setFilterType] = useState<FilterType>('rc_lowpass');
  const [R, setR] = useState('1000');
  const [C, setC] = useState('0.000001');
  const [L, setL] = useState('0.1');
  const [fStart, setFStart] = useState('1');
  const [fEnd, setFEnd] = useState('100000');
  const [points, setPoints] = useState<BodePoint[]>([]);
  useCountSolve(points.length > 0);
  const [steps, setSteps] = useState<string[]>([]);
  const [fc, setFc] = useState<number | null>(null);
  const [checkpoints, setCheckpoints] = useState<{ freq: number; magDb: number; phaseDeg: number }[]>([]);
  const [error, setError] = useState('');
  const [previous, setPrevious] = useState<{ steps: string[] } | null>(null);
  const markEdited = () => {
    if (steps.length) setPrevious({ steps });
    setPoints([]);
    setSteps([]);
  };

  const solve = () => {
    setError(''); setPoints([]); setSteps([]); setFc(null); setCheckpoints([]);
    let r: number, c: number, l: number, fs: number, fe: number;
    try {
      r = parseField(R, { label: 'R (Ω)', unit: 'Ω', positive: true });
      c = parseField(C, { label: 'C (F)', unit: 'F', positive: true });
      l = (filterType === 'rlc_bandpass' || filterType === 'rlc_series') ? parseField(L, { label: 'L (H)', unit: 'H', positive: true }) : 0.1;
      fs = parseField(fStart, { label: 'f_start (Hz)', unit: 'Hz', positive: true });
      fe = parseField(fEnd, { label: 'f_end (Hz)', unit: 'Hz', positive: true });
      if (fe <= fs) throw new Error(`Frequency range is reversed or empty: f_start is ${fStart} Hz and f_end is ${fEnd} Hz. f_end must be greater than f_start, for example 100 to 10000.`);
    } catch (e) { setError(e instanceof Error ? e.message : 'Invalid quantities.'); return; }

    try {
      const solved = solveBode(filterType, r, l, c, fs, fe);
      const newSteps = [
        'Bode samples are H(jω), checked against a second magnitude formula.',
        ...solved.steps,
      ];
      if (filterType === 'rc_lowpass') newSteps.push('Passband is near 0 dB. One decade above cutoff is near −20 dB.');
      else if (filterType === 'rc_highpass') newSteps.push('Stopband rises near +20 dB/decade. Passband is near 0 dB.');
      else newSteps.push('The peak is at resonance. Values away from resonance fall off.');
      setPoints(solved.points);
      setFc(solved.fc);
      setCheckpoints(solved.checkpoints);
      setSteps(newSteps);
      setPrevious(null);
    } catch (e) { setError(e instanceof Error ? e.message : 'Answer withheld.'); }
  };

  const renderBodePlot = () => {
    if (points.length === 0) return error ? <p role="alert" className="text-destructive">{error}</p> : null;

    const W = 640, H = 180, pad = 50, padR = 20;
    const plotW = W - pad - padR;
    const plotH = H - 40;

    const logFreqs = points.map(p => Math.log10(p.freq));
    const minLogF = logFreqs[0];
    const maxLogF = logFreqs[logFreqs.length - 1];

    const toX = (logF: number) => pad + ((logF - minLogF) / (maxLogF - minLogF)) * plotW;

    // Magnitude plot
    const mags = points.map(p => p.magDb);
    const minMag = Math.min(...mags);
    const maxMag = Math.max(...mags);
    const magRange = (maxMag - minMag) || 1;
    const toYmag = (db: number) => 20 + ((maxMag - db) / magRange) * plotH;

    const magPath = points.map((p, i) =>
      `${i === 0 ? 'M' : 'L'}${toX(logFreqs[i]).toFixed(1)},${toYmag(p.magDb).toFixed(1)}`
    ).join(' ');

    // Phase plot
    const phases = points.map(p => p.phaseDeg);
    const minPh = Math.min(...phases);
    const maxPh = Math.max(...phases);
    const phRange = (maxPh - minPh) || 1;
    const toYph = (deg: number) => 20 + ((maxPh - deg) / phRange) * plotH;

    const phPath = points.map((p, i) =>
      `${i === 0 ? 'M' : 'L'}${toX(logFreqs[i]).toFixed(1)},${toYph(p.phaseDeg).toFixed(1)}`
    ).join(' ');

    // Grid lines (decades)
    const decades: number[] = [];
    for (let d = Math.ceil(minLogF); d <= Math.floor(maxLogF); d++) decades.push(d);

    return (
      <div className="space-y-4">
        {/* Magnitude */}
        <div className="p-3 rounded-md bg-muted/30 border border-border">
          <h4 className="text-xs font-semibold text-foreground mb-2">Magnitude (dB) vs Frequency</h4>
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full" preserveAspectRatio="xMidYMid meet">
            {decades.map(d => (
              <g key={`mg${d}`}>
                <line x1={toX(d)} x2={toX(d)} y1={20} y2={20 + plotH} className="stroke-border" strokeWidth="0.5" />
                <text x={toX(d)} y={H - 5} className="fill-muted-foreground text-[9px] font-mono" textAnchor="middle">
                  {Math.pow(10, d) >= 1000 ? `${(Math.pow(10, d) / 1000).toFixed(0)}k` : Math.pow(10, d).toFixed(0)}
                </text>
              </g>
            ))}
            <line x1={pad} x2={pad + plotW} y1={20 + plotH} y2={20 + plotH} className="stroke-muted-foreground" strokeWidth="1" />
            <line x1={pad} x2={pad} y1={20} y2={20 + plotH} className="stroke-muted-foreground" strokeWidth="1" />
            <text x={pad - 4} y={24} className="fill-muted-foreground text-[9px] font-mono" textAnchor="end">{maxMag.toFixed(0)}</text>
            <text x={pad - 4} y={20 + plotH} className="fill-muted-foreground text-[9px] font-mono" textAnchor="end">{minMag.toFixed(0)}</text>
            <path d={magPath} fill="none" className="stroke-primary" strokeWidth="2" />
            <text x={W / 2} y={H - 1} className="fill-muted-foreground text-[9px] font-mono" textAnchor="middle">Frequency (Hz)</text>
            <text x={8} y={20 + plotH / 2} className="fill-muted-foreground text-[9px] font-mono" textAnchor="middle" transform={`rotate(-90, 8, ${20 + plotH / 2})`}>|H| (dB)</text>
          </svg>
        </div>

        {/* Phase */}
        <div className="p-3 rounded-md bg-muted/30 border border-border">
          <h4 className="text-xs font-semibold text-foreground mb-2">Phase (°) vs Frequency</h4>
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full" preserveAspectRatio="xMidYMid meet">
            {decades.map(d => (
              <g key={`ph${d}`}>
                <line x1={toX(d)} x2={toX(d)} y1={20} y2={20 + plotH} className="stroke-border" strokeWidth="0.5" />
                <text x={toX(d)} y={H - 5} className="fill-muted-foreground text-[9px] font-mono" textAnchor="middle">
                  {Math.pow(10, d) >= 1000 ? `${(Math.pow(10, d) / 1000).toFixed(0)}k` : Math.pow(10, d).toFixed(0)}
                </text>
              </g>
            ))}
            <line x1={pad} x2={pad + plotW} y1={20 + plotH} y2={20 + plotH} className="stroke-muted-foreground" strokeWidth="1" />
            <line x1={pad} x2={pad} y1={20} y2={20 + plotH} className="stroke-muted-foreground" strokeWidth="1" />
            <text x={pad - 4} y={24} className="fill-muted-foreground text-[9px] font-mono" textAnchor="end">{maxPh.toFixed(0)}°</text>
            <text x={pad - 4} y={20 + plotH} className="fill-muted-foreground text-[9px] font-mono" textAnchor="end">{minPh.toFixed(0)}°</text>
            <path d={phPath} fill="none" className="stroke-accent" strokeWidth="2" />
            <text x={W / 2} y={H - 1} className="fill-muted-foreground text-[9px] font-mono" textAnchor="middle">Frequency (Hz)</text>
            <text x={8} y={20 + plotH / 2} className="fill-muted-foreground text-[9px] font-mono" textAnchor="middle" transform={`rotate(-90, 8, ${20 + plotH / 2})`}>∠H (°)</text>
          </svg>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="p-4 rounded-lg bg-card border border-border">
        <h3 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-primary" />
          Bode Plot — Frequency Response
        </h3>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          <div>
            <Label className="text-xs text-muted-foreground">Filter Type</Label>
            <Select value={filterType} onValueChange={v => { markEdited(); setFilterType(v as FilterType); }}>
              <SelectTrigger aria-label="Filter Type" className="h-8 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="rc_lowpass">RC Low-Pass</SelectItem>
                <SelectItem value="rc_highpass">RC High-Pass</SelectItem>
                <SelectItem value="rlc_bandpass">RLC Band-Pass</SelectItem>
                <SelectItem value="rlc_series">RLC (V across C)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">R (Ω)</Label>
            <Input aria-label="R (Ω)" type="text" inputMode="decimal" value={R} onChange={e => { markEdited(); setR(e.target.value); }} className="h-8 text-xs font-mono" />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">C (F)</Label>
            <Input aria-label="C (F)" type="text" inputMode="decimal" value={C} onChange={e => { markEdited(); setC(e.target.value); }} className="h-8 text-xs font-mono" step="any" />
          </div>
          {(filterType === 'rlc_bandpass' || filterType === 'rlc_series') && (
            <div>
              <Label className="text-xs text-muted-foreground">L (H)</Label>
              <Input aria-label="L (H)" type="text" inputMode="decimal" value={L} onChange={e => { markEdited(); setL(e.target.value); }} className="h-8 text-xs font-mono" step="any" />
            </div>
          )}
          <div>
            <Label className="text-xs text-muted-foreground">f_start (Hz)</Label>
            <Input aria-label="f_start (Hz)" type="text" inputMode="decimal" value={fStart} onChange={e => { markEdited(); setFStart(e.target.value); }} className="h-8 text-xs font-mono" />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">f_end (Hz)</Label>
            <Input aria-label="f_end (Hz)" type="text" inputMode="decimal" value={fEnd} onChange={e => { markEdited(); setFEnd(e.target.value); }} className="h-8 text-xs font-mono" />
          </div>
        </div>

        <Button onClick={solve} className="mt-4 gap-2 w-full sm:w-auto">
          <Play className="w-4 h-4" /> Generate Bode Plot
        </Button>
      </div>

      {error && <p role="alert" className="p-3 rounded-lg bg-destructive/10 border border-destructive/30 text-destructive text-sm">{error}</p>}
      {points.length === 0 && previous && <PreviousReport steps={previous.steps} title="Bode Plot" />}
      {points.length > 0 && (
        <div className="space-y-4 animate-slide-up">
          <div className="p-4 rounded-lg bg-card border border-border">
            {renderBodePlot()}
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-xs font-mono">
                <thead>
                  <tr className="border-b border-border text-muted-foreground">
                    <th className="text-left py-1">f (Hz)</th>
                    <th className="text-right py-1">|H| (dB)</th>
                    <th className="text-right py-1">∠H (°)</th>
                  </tr>
                </thead>
                <tbody>
                  {checkpoints.map(point => (
                    <tr key={point.freq} className="border-b border-border/50">
                      <td className="py-1">{point.freq.toPrecision(6)}</td>
                      <td className="text-right py-1">{point.magDb.toFixed(3)}</td>
                      <td className="text-right py-1">{point.phaseDeg.toFixed(3)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="p-4 rounded-lg bg-card border border-border">
            <StepDisplay
              steps={steps}
              verification="verified"
              title="Bode Plot"
              results={[
                ...(fc !== null ? [{ label: 'fc', value: `${fc.toPrecision(6)} Hz` }] : []),
                ...checkpoints.map(point => ({ label: `${point.freq.toPrecision(6)} Hz`, value: `${point.magDb.toFixed(3)} dB, ${point.phaseDeg.toFixed(3)}°` })),
              ]}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default BodePlotTab;
