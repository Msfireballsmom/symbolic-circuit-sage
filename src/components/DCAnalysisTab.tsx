import { useCountSolve } from "@/hooks/useFreeRun";
import { useSaved } from "@/hooks/useSaved";
import { errorMessage } from '@/lib/utils';
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { solveDC, DCComponent, DCResult } from "@/lib/circuit-solver";
import StepDisplay from "./StepDisplay";
import MatrixDisplay from "./MatrixDisplay";
import { NodeVoltageGraph } from "./ResultGraph";
import NetlistSketch from "./NetlistSketch";
import { Plus, Trash2, Play, Zap, Bookmark } from "lucide-react";
import { formatEngineering, parseField } from "@/lib/quantity";
import PreviousReport from "./PreviousReport";
import { componentName, componentWarnings, describeDCComponents, SAVED_TITLE_MAX, withComponentNames, type SavedDCComponent } from "@/lib/saved-problems";
import { useToast } from "@/components/ui/use-toast";

type EditableComponent = DCComponent & { id: string; valueText: string; nodeAText: string; nodeBText: string };
let nextRowId = 1;
const withRowId = (c: Omit<DCComponent, 'id'>): EditableComponent => ({ ...c, id: `row-${nextRowId++}`, valueText: Number.isFinite(c.value) ? String(c.value) : '', nodeAText: Number.isFinite(c.nodeA) ? String(c.nodeA) : '', nodeBText: Number.isFinite(c.nodeB) ? String(c.nodeB) : '' });

const UNIT_OF = { resistor: 'Ω', voltage_source: 'V', current_source: 'A' } as const;

/** Turn the typed text into numbers, naming the row and field in any error. */
function parseRows(components: EditableComponent[]): DCComponent[] {
  return components.map((c, index) => {
    const name = `${TYPE_NAME[c.type]}${index + 1}`;
    const value = parseField(c.valueText, { label: `${name} value`, unit: UNIT_OF[c.type], positive: c.type === 'resistor', allowZero: true });
    const node = (text: string, which: string) => {
      const t = text.trim();
      if (!/^\d+$/.test(t)) throw new Error(`${name} ${which} node is “${t || 'empty'}”. Enter a whole node number, 0 or higher (0 is ground).`);
      return Number(t);
    };
    return { type: c.type, value, nodeA: node(c.nodeAText, 'positive'), nodeB: node(c.nodeBText, 'negative') };
  });
}

const DEFAULT_CIRCUIT: SavedDCComponent[] = [
  { type: 'voltage_source', value: 12, nodeA: 1, nodeB: 0 },
  { type: 'resistor', value: 1000, nodeA: 1, nodeB: 2 },
  { type: 'resistor', value: 2000, nodeA: 2, nodeB: 0 },
];

const TYPE_NAME = { resistor: 'R', voltage_source: 'V', current_source: 'I' } as const;

const DCAnalysisTab = ({ initialComponents }: { initialComponents?: SavedDCComponent[] }) => {
  const { toast } = useToast();
  const { save, inAccount } = useSaved();
  const [components, setComponents] = useState<EditableComponent[]>(() => (initialComponents?.length ? initialComponents : DEFAULT_CIRCUIT).map(withRowId));
  const [saveName, setSaveName] = useState('');
  const [result, setResult] = useState<DCResult | null>(null);
  useCountSolve(result !== null);
  const [previous, setPrevious] = useState<{ steps: string[]; inputs: string[] } | null>(null);
  const [solvedInputs, setSolvedInputs] = useState<string[]>([]);
  const [solvedRows, setSolvedRows] = useState<DCComponent[]>([]);
  const markEdited = () => {
    if (result) setPrevious({ steps: result.steps, inputs: solvedInputs });
    setResult(null);
  };
  const [error, setError] = useState('');

  const addComponent = () => {
    markEdited();
    setComponents([...components, withRowId({ type: 'resistor', value: 1000, nodeA: 1, nodeB: 0 })]);
  };

  const removeComponent = (id: string) => {
    markEdited();
    setComponents(components.filter((c) => c.id !== id));
  };

  const updateComponent = (id: string, field: 'type' | 'value' | 'nodeA' | 'nodeB', val: string | number) => {
    markEdited();
    setComponents(components.map((c) => {
      if (c.id !== id) return c;
      if (field === 'type') return { ...c, type: val as DCComponent['type'] };
      if (field === 'value') return { ...c, valueText: String(val) };
      if (field === 'nodeA') return { ...c, nodeAText: String(val) };
      return { ...c, nodeBText: String(val) };
    }));
  };

  const saveCircuit = async () => {
    let rows: DCComponent[];
    try {
      rows = parseRows(components);
    } catch (e) {
      toast({ title: 'Circuit not saved', description: e instanceof Error ? e.message : 'Check the component values.', variant: 'destructive' });
      return;
    }
    const outcome = await save({
      title: saveName.trim() || `DC circuit, ${components.length} components`,
      description: '',
      category: 'DC',
      kind: 'dc',
      dcComponents: rows.map(({ type, value, nodeA, nodeB }) => ({ type, value, nodeA, nodeB })),
    });
    if (outcome.ok === false) {
      toast({ title: 'Circuit not saved', description: outcome.reason, variant: 'destructive' });
      return;
    }
    setSaveName('');
    toast({ title: 'Circuit saved', description: `“${outcome.saved.title}” is in the Saved tab ${inAccount ? 'of your account' : 'on this browser'}.` });
  };

  const solve = () => {
    try {
      setError('');
      const rows = parseRows(components);
      const r = solveDC(rows);
      setSolvedInputs(describeDCComponents(rows));
      setSolvedRows(rows);
      setResult(r);
      setPrevious(null);
    } catch (e) {
      setError(errorMessage(e));
      setResult(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="p-4 rounded-lg bg-card border border-border">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <Zap className="w-4 h-4 text-primary" />
            Circuit Components
          </h3>
          <Button onClick={addComponent} size="sm" variant="outline" className="gap-1.5 text-xs">
            <Plus className="w-3.5 h-3.5" /> Add
          </Button>
        </div>

        <div className="space-y-3">
          {components.map((comp, index) => { const name = `${TYPE_NAME[comp.type]}${index + 1}`; return (
            <div key={comp.id} role="group" aria-label={`Component ${name}`} className="flex flex-wrap items-end gap-2 p-3 rounded-md bg-muted/50 border border-border">
              <div className="w-36">
                <Label className="text-xs text-muted-foreground">Type</Label>
                <Select value={comp.type} onValueChange={(v) => updateComponent(comp.id, 'type', v)}>
                  <SelectTrigger aria-label={`${name} type`} className="h-10 sm:h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="resistor">Resistor (Ω)</SelectItem>
                    <SelectItem value="voltage_source">V Source (V)</SelectItem>
                    <SelectItem value="current_source">I Source (A)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="w-24">
                <Label className="text-xs text-muted-foreground">Value</Label>
                <Input aria-label={`${name} value`} inputMode="decimal" step="any" type="text" value={comp.valueText} onChange={e => updateComponent(comp.id, 'value', e.target.value)} className="h-10 sm:h-8 text-xs font-mono" />
              </div>
              <div className="w-16">
                <Label className="text-xs text-muted-foreground">Node+</Label>
                <Input aria-label={`${name} positive node`} inputMode="numeric" type="text" value={comp.nodeAText} onChange={e => updateComponent(comp.id, 'nodeA', e.target.value)} className="h-10 sm:h-8 text-xs font-mono" />
              </div>
              <div className="w-16">
                <Label className="text-xs text-muted-foreground">Node−</Label>
                <Input aria-label={`${name} negative node`} inputMode="numeric" type="text" value={comp.nodeBText} onChange={e => updateComponent(comp.id, 'nodeB', e.target.value)} className="h-10 sm:h-8 text-xs font-mono" />
              </div>
              <Button variant="ghost" size="sm" aria-label={`Remove ${name}`} onClick={() => removeComponent(comp.id)} className="h-10 w-10 sm:h-8 sm:w-8 p-0 text-destructive/80 hover:text-destructive">
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            </div>
          ); })}
        </div>

        <NetlistSketch
          edges={components.map((comp, index) => ({ label: componentName(comp.type, index), nodeA: Number(comp.nodeAText) || 0, nodeB: Number(comp.nodeBText) || 0 }))}
          caption="Nodes you entered. Node 0 is ground. This drawing is the netlist, not a separate solver."
        />

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button onClick={solve} className="gap-2 w-full sm:w-auto">
            <Play className="w-4 h-4" /> Solve Circuit
          </Button>
          <div className="flex flex-1 min-w-[240px] items-center gap-2 sm:justify-end">
            <Input
              aria-label="Name for the saved circuit"
              placeholder="Name (optional)"
              value={saveName}
              maxLength={SAVED_TITLE_MAX}
              onChange={e => setSaveName(e.target.value)}
              className="h-10 text-xs sm:max-w-[220px]"
            />
            <Button onClick={saveCircuit} variant="outline" className="gap-2 text-xs shrink-0">
              <Bookmark className="w-4 h-4" /> Save circuit
            </Button>
          </div>
        </div>
      </div>

      {error && (
        <div role="alert" className="p-3 rounded-lg bg-destructive/10 border border-destructive/30 text-destructive text-sm font-mono">
          Error: {withComponentNames(error)}
        </div>
      )}

      {result && (
        <div className="space-y-4 animate-slide-up">
          {componentWarnings(solvedRows).length > 0 && (
            <div role="status" className="p-3 rounded-lg bg-warning/10 border border-warning/30 text-warning text-sm space-y-1">
              {componentWarnings(solvedRows).map(text => <p key={text}>{text}</p>)}
            </div>
          )}
          <div className="p-4 rounded-lg bg-card border border-border">
            <h3 className="text-sm font-semibold text-foreground mb-3">Node Voltages</h3>
            <div className="flex flex-wrap gap-3">
              {result.nodeVoltages.map(nv => (
                <div key={nv.node} className="px-4 py-2 rounded-md bg-primary/10 border border-primary/30">
                  <span className="text-xs text-muted-foreground">Node {nv.node} voltage</span>
                  <p className="text-lg font-mono font-bold text-primary glow-text">{formatEngineering(nv.voltage, 'V')}</p>
                </div>
              ))}
            </div>

            {result.branchCurrents.length > 0 && (
              <div className="mt-4">
                <h4 className="text-xs font-semibold text-muted-foreground mb-2">Component Currents</h4>
                <div className="flex flex-wrap gap-3">
                  {result.branchCurrents.map((bc, i) => (
                    <div key={i} className="px-4 py-2 rounded-md bg-muted/50 border border-border">
                      <span className="text-xs text-muted-foreground">Current through {componentName(components[i].type, i)}</span>
                      <p className="text-base font-mono font-bold text-foreground">{formatEngineering(bc.current, 'A')}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-4 flex items-center gap-2 text-sm">

              <span className={`w-2 h-2 rounded-full ${result.powerBalance.balanced ? 'bg-success' : 'bg-warning'}`} />
              <span className={result.powerBalance.balanced ? 'text-success' : 'text-warning'}>
                Power Balance: {result.powerBalance.balanced ? 'Verified ✓' : 'Imbalance Detected ⚠'}
              </span>
            </div>

            {/* Verification Residuals */}
            {result.residuals && result.residuals.length > 0 && (
              <div className="mt-3 p-3 rounded-lg bg-muted/30 border border-border">
                <h4 className="text-xs font-semibold text-muted-foreground mb-2">Verification Residuals</h4>
                <div className="space-y-1">
                  {result.residuals.map((r, i) => (
                    <div key={i} className="flex items-center gap-2 text-xs font-mono">
                      <span className={`w-1.5 h-1.5 rounded-full ${r.pass ? 'bg-success' : 'bg-warning'}`} />
                      <span className="text-muted-foreground w-12">{r.type}</span>
                      <span className="text-foreground">{r.location}</span>
                      <span className={`ml-auto ${r.pass ? 'text-success' : 'text-warning'}`}>
                        {r.value.toExponential(2)} {r.pass ? '✓' : '⚠'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Graph */}
          <div className="p-4 rounded-lg bg-card border border-border">
            <h4 className="text-xs font-semibold text-muted-foreground mb-1">Node Voltage Graph</h4>
            <NodeVoltageGraph
              data={result.nodeVoltages.map(nv => ({ label: `Node ${nv.node}`, value: nv.voltage }))}
            />
          </div>

          {result.matrix.G.length > 0 && <MatrixDisplay G={result.matrix.G} I={result.matrix.I} labels={result.matrix.labels} />}
          <div className="p-4 rounded-lg bg-card border border-border">
            <StepDisplay
              steps={result.steps.map(withComponentNames)}
              verification="verified"
              title="DC Nodal Analysis"
              inputs={solvedInputs}
              results={[
                ...result.nodeVoltages.map(nv => ({ label: `Node ${nv.node} voltage`, value: formatEngineering(nv.voltage, 'V') })),
                ...result.branchCurrents.map((bc, i) => ({ label: `Current through ${componentName(components[i].type, i)}`, value: formatEngineering(bc.current, 'A') })),
                { label: 'Power delivered by sources', value: formatEngineering(result.powerBalance.delivered, 'W') },
                { label: 'Power absorbed', value: formatEngineering(result.powerBalance.absorbed, 'W') },
              ]}
            />
          </div>
        </div>
      )}
      {!result && previous && (
        <PreviousReport steps={previous.steps} title="DC Nodal Analysis" inputs={previous.inputs} />
      )}
    </div>
  );
};

export default DCAnalysisTab;
