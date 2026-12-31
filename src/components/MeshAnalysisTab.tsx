import { useCountSolve } from "@/hooks/useFreeRun";
import { errorMessage } from '@/lib/utils';
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { solveMesh, MeshComponent, MeshResult } from "@/lib/mesh-solver";
import { realizeMesh } from "@/lib/mesh-equivalence";
import StepDisplay from "./StepDisplay";
import MatrixDisplay from "./MatrixDisplay";
import NetlistSketch from "./NetlistSketch";
import { Plus, Trash2, Play, GitBranch } from "lucide-react";
import { parseField, formatEngineering } from "@/lib/quantity";
import PreviousReport from "./PreviousReport";

type MeshRow = Omit<MeshComponent, 'value'> & { valueText: string; meshesText: string };
const toRow = (c: MeshComponent): MeshRow => ({ ...c, valueText: String(c.value), meshesText: c.meshes.join(',') });

/** Parse typed rows into solver components, naming the row and field in any error. */
function parseMeshRows(rows: MeshRow[], numMeshes: number): MeshComponent[] {
  return rows.map((row, i) => {
    const name = row.label?.trim() || `row ${i + 1}`;
    const value = parseField(row.valueText, { label: `${name} value`, unit: row.type === 'resistor' ? 'Ω' : 'V', positive: row.type === 'resistor' });
    const parts = row.meshesText.split(',').map(x => x.trim()).filter((x, idx, arr) => !(x === '' && arr.length === 1));
    if (!parts.length || parts.some(x => !/^\d+$/.test(x))) throw new Error(`${name} meshes: “${row.meshesText}” is not a mesh list. Enter one mesh like 1, or two shared meshes like 1,2.`);
    const meshes = parts.map(Number);
    const bad = meshes.find(m => m < 1 || m > numMeshes);
    if (bad !== undefined) throw new Error(`${name} meshes: mesh ${bad} does not exist. This circuit has meshes 1 to ${numMeshes}.`);
    return { type: row.type, value, meshes, label: row.label };
  });
}

const MeshAnalysisTab = () => {
  const [numMeshes, setNumMeshes] = useState(2);
  const [components, setComponents] = useState<MeshRow[]>(() => ([
    { type: 'voltage_source', value: 12, meshes: [1], label: 'Vs' },
    { type: 'resistor', value: 1000, meshes: [1], label: 'R1' },
    { type: 'resistor', value: 2000, meshes: [1, 2], label: 'R2' },
    { type: 'resistor', value: 3000, meshes: [2], label: 'R3' },
  ] as MeshComponent[]).map(toRow));
  const [result, setResult] = useState<MeshResult | null>(null);
  useCountSolve(result !== null);
  const [previous, setPrevious] = useState<MeshResult | null>(null);
  const markEdited = () => {
    if (result) setPrevious(result);
    setResult(null);
  };
  const [error, setError] = useState('');

  const addComponent = () => {
    markEdited();
    setComponents([...components, toRow({ type: 'resistor', value: 1000, meshes: [1], label: `R${components.length + 1}` })]);
  };

  const removeComponent = (i: number) => {
    markEdited();
    setComponents(components.filter((_, idx) => idx !== i));
  };

  const updateComponent = (i: number, field: string, val: string) => {
    markEdited();
    const updated = [...components];
    if (field === 'type') {
      updated[i] = { ...updated[i], type: val as MeshComponent['type'] };
    } else if (field === 'meshes') {
      updated[i] = { ...updated[i], meshesText: val };
    } else if (field === 'value') {
      updated[i] = { ...updated[i], valueText: val };
    } else if (field === 'label') {
      updated[i] = { ...updated[i], label: val };
    }
    setComponents(updated);
  };

  let parsedRows: MeshComponent[] = [];
  let parseError = '';
  try { parsedRows = parseMeshRows(components, numMeshes); } catch (e) { parseError = e instanceof Error ? e.message : 'Check the mesh rows.'; }

  let sketch: ReturnType<typeof realizeMesh> | null = null;
  let sketchError = '';
  try { if (parseError) throw new Error(parseError); sketch = realizeMesh(numMeshes, parsedRows); } catch (error) { sketchError = error instanceof Error ? error.message : 'This mesh list is not a verified row.'; }

  const solve = () => {
    try {
      setError('');
      setResult(solveMesh(numMeshes, parseMeshRows(components, numMeshes)));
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
            <GitBranch className="w-4 h-4 text-primary" />
            Mesh Analysis — KVL Loop Method
          </h3>
          <Button onClick={addComponent} size="sm" variant="outline" className="gap-1.5 text-xs">
            <Plus className="w-3.5 h-3.5" /> Add Component
          </Button>
        </div>

        <div className="mb-4">
          <Label className="text-xs text-muted-foreground">Number of Meshes</Label>
          <Select value={String(numMeshes)} onValueChange={v => { markEdited(); setNumMeshes(parseInt(v)); }}>

            <SelectTrigger aria-label="Number of Meshes" className="h-8 text-xs w-32"><SelectValue /></SelectTrigger>
            <SelectContent>
              {[2, 3, 4, 5].map(n => (
                <SelectItem key={n} value={String(n)}>{n} meshes</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-3">
          {components.map((comp, i) => (
            <div key={i} className="flex flex-wrap items-end gap-2 p-3 rounded-md bg-muted/50 border border-border">
              <div className="w-20">
                <Label className="text-xs text-muted-foreground">Label</Label>
                <Input aria-label="Label"
                  value={comp.label || ''}
                  onChange={e => updateComponent(i, 'label', e.target.value)}
                  className="h-8 text-xs font-mono"
                />
              </div>
              <div className="w-36">
                <Label className="text-xs text-muted-foreground">Type</Label>
                <Select value={comp.type} onValueChange={v => updateComponent(i, 'type', v)}>
                  <SelectTrigger aria-label={`Component ${i + 1} type`} className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="resistor">Resistor (Ω)</SelectItem>
                    <SelectItem value="voltage_source">V Source (V)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="w-24">
                <Label className="text-xs text-muted-foreground">Value</Label>
                <Input aria-label="Value"
                  type="text"
                  inputMode="decimal"
                  value={comp.valueText}
                  onChange={e => updateComponent(i, 'value', e.target.value)}
                  className="h-8 text-xs font-mono"
                />
              </div>
              <div className="w-28">
                <Label className="text-xs text-muted-foreground">Meshes (e.g. 1,2)</Label>
                <Input aria-label={`Meshes for ${comp.label || `component ${i + 1}`}`}
                  value={comp.meshesText}
                  onChange={e => updateComponent(i, 'meshes', e.target.value)}
                  className="h-8 text-xs font-mono"
                  placeholder="1 or 1,2"
                />
              </div>
              <Button variant="ghost" size="sm" aria-label={`Remove ${comp.label || `component ${i + 1}`}`} onClick={() => removeComponent(i)} className="h-8 w-8 p-0 text-destructive/70 hover:text-destructive">
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            </div>
          ))}
        </div>

        <p className="mt-3 text-xs text-muted-foreground">
          One row of clockwise meshes. A shared element uses "1,2" and carries i1 − i2. A positive voltage aids the first listed mesh. Current sources and meshes that share in a loop are refused; use DC Nodal for those.
        </p>
        {sketchError && <p className="mt-2 text-xs text-warning">{sketchError}</p>}

        <Button onClick={solve} className="mt-4 gap-2 w-full sm:w-auto">
          <Play className="w-4 h-4" /> Solve Mesh Equations
        </Button>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/30 text-destructive text-sm font-mono">
          Error: {error}
        </div>
      )}

      {result && (
        <div className="space-y-4 animate-slide-up">
          <div className="p-4 rounded-lg bg-card border border-border">
            <h3 className="text-sm font-semibold text-foreground mb-3">Mesh Currents</h3>
            <div className="flex flex-wrap gap-3 mb-4">
              {result.meshCurrents.map(mc => (
                <div key={mc.mesh} className="px-4 py-2 rounded-md bg-primary/10 border border-primary/30">
                  <span className="text-xs text-muted-foreground">i{mc.mesh}</span>
                  <p className="text-lg font-mono font-bold text-primary glow-text">
                    {formatEngineering(mc.current, 'A')}
                  </p>
                </div>
              ))}
            </div>

            <h4 className="text-xs font-semibold text-muted-foreground mt-4 mb-2">Branch Results</h4>
            <div className="overflow-x-auto">
              <table className="w-full text-xs font-mono">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left py-1.5 text-muted-foreground">Component</th>
                    <th className="text-right py-1.5 text-muted-foreground">Current</th>
                    <th className="text-right py-1.5 text-muted-foreground">Voltage</th>
                    <th className="text-right py-1.5 text-muted-foreground">Power</th>
                  </tr>
                </thead>
                <tbody>
                  {result.branchCurrents.map((bc, i) => (
                    <tr key={i} className="border-b border-border/50">
                      <td className="py-1.5 text-equation">{bc.label}</td>
                      <td className="text-right py-1.5 text-equation">{formatEngineering(bc.current, 'A')}</td>
                      <td className="text-right py-1.5 text-equation">{formatEngineering(bc.voltage, 'V')}</td>
                      <td className="text-right py-1.5 text-equation">{formatEngineering(bc.power, 'W')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex items-center gap-2 text-sm">
              <span className={`w-2 h-2 rounded-full ${result.powerBalance.balanced ? 'bg-success' : 'bg-warning'}`} />
              <span className={result.powerBalance.balanced ? 'text-success' : 'text-warning'}>
                Power Balance: {result.powerBalance.balanced ? 'Verified against nodal analysis' : 'Imbalance Detected'}
              </span>
            </div>
          </div>

          {sketch && <NetlistSketch edges={sketch.edges.filter(edge => edge.kind !== 'wire').map(edge => ({ label: edge.label, nodeA: edge.nodeA, nodeB: edge.nodeB }))} positions={sketch.positions} caption="Row equivalent used for the nodal cross-check. Node 0 is the outer rail. Shared branches run from a junction to that rail." />}
          <MatrixDisplay G={result.matrix.R} I={result.matrix.V} labels={result.matrix.labels} title="Mesh Resistance Matrix [R][I] = [V]" />
          
          <div className="p-4 rounded-lg bg-card border border-border">
            <StepDisplay
              steps={result.steps}
              verification="verified"
              title="Mesh Analysis"
              results={[
                ...result.meshCurrents.map(mc => ({ label: `i${mc.mesh}`, value: `${mc.current.toFixed(6)} A` })),
                ...result.branchCurrents.map(bc => ({ label: `${bc.label} power`, value: `${bc.power.toFixed(6)} W` })),
              ]}
            />
          </div>
        </div>
      )}
      {!result && previous && (
        <PreviousReport steps={previous.steps} title="Mesh Analysis" />
      )}
    </div>
  );
};

export default MeshAnalysisTab;
