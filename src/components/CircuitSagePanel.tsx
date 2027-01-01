import { parseField } from '@/lib/quantity';
import { ExtractionSchema } from "@/lib/extraction-schema";
import { useState, useRef, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Upload, Play, AlertTriangle, CheckCircle, FileText, Trash2, Camera, Loader2, Bookmark } from "lucide-react";
import { parseProblem, formatParsedSummary, formatMethod, type ParsedComponent, type ParsedProblem } from "@/lib/problem-parser";
import {
  solveOhmsLaw, solveSeriesParallel, solveVoltageDivider,
  solveCurrentDivider, solveThevenin, solvePower, solveDC,
  solveTransient, solveAC, solveRLC, QuickResult, DCResult,
  TransientResult, ACResult, RLCResult,
} from "@/lib/circuit-solver";
import { solveMesh, MeshComponent, MeshResult } from "@/lib/mesh-solver";
import { solveOpAmp, solveDiode, solveWithDependentSources, DepSourceResult } from "@/lib/advanced-solvers";
import { callApi } from "@/lib/api";
import { useFreeRun } from "@/hooks/useFreeRun";
import VerifiedSolution from "./VerifiedSolution";
import StepDisplay from "./StepDisplay";
import MatrixDisplay from "./MatrixDisplay";
import { WORKFLOW_AVAILABILITY } from '@/lib/workflow-availability';
import { useSaved } from '@/hooks/useSaved';
import { useAccountId } from '@/hooks/useAuth';
import { shrinkPhoto } from '@/lib/photo';
import { useToast } from '@/components/ui/use-toast';
import { errorMessage } from '@/lib/utils';
import type { z } from 'zod';

type AIExtraction = z.infer<typeof ExtractionSchema>;

interface CircuitSagePanelProps {
  onNavigateToTab?: (tab: string) => void;
  /** Problem text opened from the Saved tab. */
  initialText?: string;
}

type SolverResult = {
  type: 'quick'; data: QuickResult;
} | {
  type: 'dc'; data: DCResult;
} | {
  type: 'mesh'; data: MeshResult;
} | {
  type: 'transient'; data: TransientResult;
} | {
  type: 'ac'; data: ACResult;
} | {
  type: 'rlc'; data: RLCResult;
} | {
  type: 'dep'; data: DepSourceResult;
};

export const EXAMPLE_PROBLEMS = [
  "Find the voltage across R2 using voltage divider. Vs = 12V, R1 = 4kΩ, R2 = 6kΩ",
  "Use nodal analysis. 12V source between node 1 and ground, R1 = 1kΩ between node 1 and node 2, R2 = 2kΩ between node 2 and ground",
  "RC transient circuit. R = 10kΩ, C = 47μF, Vs = 5V, v(0) = 0V",
  "Ohm's law. V = 24V, R = 4.7kΩ, find current and power",
];

const CircuitSagePanel = ({ onNavigateToTab, initialText }: CircuitSagePanelProps) => {
  const { toast } = useToast();
  const [problemText, setProblemText] = useState(initialText ?? "");
  const [parsed, setParsed] = useState<ParsedProblem | null>(null);
  const [result, setResult] = useState<SolverResult | null>(null);
  const [error, setError] = useState("");
  const [parseSteps, setParseSteps] = useState<string[]>([]);
  const [isExtracting, setIsExtracting] = useState(false);
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<ParsedProblem | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { markSolveCompleted } = useFreeRun();
  const accountId = useAccountId();
  const { save, inAccount } = useSaved();
  /** The AI's own summary of the last photo. It must not be sent along as notes for the next one. */
  const photoSummary = useRef('');

  const imageInputRef = useRef<HTMLInputElement>(null);

  const handleParse = () => {
    if (!problemText.trim()) return;
    setError("");
    setResult(null);
    setConfirmed(null);
    const p = parseProblem(problemText);
    setParsed(p);
    setParseSteps(formatParsedSummary(p));
  };

  const handleSaveProblem = async () => {
    const text = problemText.trim();
    const outcome = await save({
      title: text.replace(/\s+/g, ' ').slice(0, 60) || 'Problem',
      description: '',
      category: 'DC',
      kind: 'text',
      problemText: text,
    });
    if (outcome.ok === false) {
      toast({ title: 'Problem not saved', description: outcome.reason, variant: 'destructive' });
      return;
    }
    toast({ title: 'Problem saved', description: `The text is in the Saved tab ${inAccount ? 'of your account' : 'on this browser'}.` });
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!WORKFLOW_AVAILABILITY.photo.enabled) { setError(WORKFLOW_AVAILABILITY.photo.reason); return; }
    const file = e.target.files?.[0];
    e.target.value = ''; // so the same photo can be chosen again
    if (!file) return;
    setError('');
    setResult(null);
    setConfirmed(null);
    setParsed(null);
    setParseSteps([]);
    setUploadedImage(null);
    setIsExtracting(true);
    try {
      const imageBase64 = await shrinkPhoto(file);
      setUploadedImage(imageBase64);
      const notes = problemText === photoSummary.current ? '' : problemText.trim();
      const validated = ExtractionSchema.parse(await callApi<AIExtraction>('circuit-extract', { imageBase64, textPrompt: notes || undefined }));
      const draft = convertAIToParsed(validated);
      setParsed(draft);
      setParseSteps(formatParsedSummary(draft));
      photoSummary.current = validated.problemDescription ?? '';
      setProblemText(photoSummary.current);
    } catch (err) {
      setError(`The photo was not read. ${errorMessage(err)}`);
    } finally {
      setIsExtracting(false);
    }
  };

  const convertAIToParsed = (aiData: AIExtraction): ParsedProblem => {
    const components = (aiData.components || []).map((c): ParsedComponent => ({
      type: mapComponentType(c.type) as ParsedComponent['type'],
      label: c.label || 'Unknown',
      value: c.value,
      nodeA: c.nodeA,
      nodeB: c.nodeB,
      meshes: c.meshes,
      config: c.config,
      gain: c.gain,
      dependentOn: c.dependentOn,
    }));

    return {
      components,
      method: (aiData.analysisMethod || 'unknown') as ParsedProblem['method'],
      frequency: aiData.frequency,
      phase: aiData.phase,
      initialVoltage: aiData.initialVoltage,
      initialCurrent: aiData.initialCurrent,
      sourceVoltage: components.find(c => c.type === 'voltage_source')?.value,
      sourceCurrent: components.find(c => c.type === 'current_source')?.value,
      topology: aiData.topology === 'series' || aiData.topology === 'parallel' ? aiData.topology : undefined,
      findWhat: aiData.findWhat || ['all'],
      rawText: aiData.problemDescription || '',
      confidence: aiData.confidence,
      warnings: aiData.warnings || [],
    };
  };

  const TYPE_LABELS: Record<string, string> = { opamp: 'op-amp', bjt: 'BJT', mosfet: 'MOSFET', voltage_source: 'voltage source', current_source: 'current source', dependent_voltage_source: 'dependent voltage source', dependent_current_source: 'dependent current source' };
  const mapComponentType = (aiType: string): string => {
    const map: Record<string, string> = {
      resistor: 'resistor', capacitor: 'capacitor', inductor: 'inductor',
      voltage_source: 'voltage_source', current_source: 'current_source',
      opamp: 'opamp', diode: 'diode', bjt: 'bjt', mosfet: 'mosfet',
      dependent_voltage_source: 'dependent_voltage_source',
      dependent_current_source: 'dependent_current_source',
      transformer: 'transformer', switch: 'switch',
    };
    return map[aiType] || aiType;
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setConfirmed(null); setParsed(null); setResult(null); setParseSteps([]); setError('');
    if (file.type.startsWith('text/') || file.name.endsWith('.txt') || file.name.endsWith('.md')) {
      const text = await file.text();
      setProblemText(text);
    } else {
      setProblemText(''); setError('PDF and DOCX files are not read. Paste the problem text or upload a plain text file.');
    }
  };

  const handleExample = (example: string) => {
    setProblemText(example);
    setParsed(null);
    setConfirmed(null);
    setResult(null);
    setError("");
    setUploadedImage(null);
  };

  const handleClear = () => {
    setProblemText("");
    setConfirmed(null);
    setParsed(null);
    setResult(null);
    setError("");
    setParseSteps([]);
    setUploadedImage(null);
  };

  return (
    <div className="space-y-6">
      {/* Input Section */}
      <Card className="border-border">
        <CardHeader className="p-4 pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <FileText className="w-4 h-4 text-primary" />
            Paste, Type, or Upload — Auto-Parse & Solve
          </CardTitle>
          <p className="text-[10px] text-muted-foreground">
            Draft extraction only. Confirmed DC networks and first-order RC/RL have a deterministic path; unsupported parts and ambiguous connections withhold answers.
          </p>
        </CardHeader>
        <CardContent className="p-4 pt-2 space-y-4">
          {/* Image preview */}
          {uploadedImage && (
            <div className="relative">
              <img src={uploadedImage} alt="Uploaded circuit" className="max-h-48 rounded-md border border-border" />
              {isExtracting && (
                <div className="absolute inset-0 bg-background/70 rounded-md flex items-center justify-center gap-2">
                  <Loader2 className="w-5 h-5 animate-spin text-primary" />
                  <span className="text-sm text-primary font-medium">Extracting circuit...</span>
                </div>
              )}
            </div>
          )}

          <textarea
            aria-label="Problem text"
            value={problemText}
            onChange={(e) => { setProblemText(e.target.value); setParsed(null); setConfirmed(null); setResult(null); }}
            placeholder={`Paste a circuit with values and node connections.\n\nExample:\nUse nodal analysis. 12V source between node 1 and ground, R1 = 1kΩ between node 1 and node 2, R2 = 2kΩ between node 2 and ground.\n\nMesh and AC phasors have their own tabs. Op-amps and diodes are refused here.`}
            className="w-full h-36 rounded-md bg-muted/50 border border-border p-3 text-sm font-mono text-foreground placeholder:text-muted-foreground resize-y focus:outline-none focus:ring-1 focus:ring-primary"
          />

          <div className="flex flex-wrap gap-2">
            <Button onClick={handleParse} variant="outline" className="gap-2 text-xs" disabled={!problemText.trim()}>
              <Play className="w-3.5 h-3.5" /> Parse Text
            </Button>
            <Button onClick={handleSaveProblem} variant="outline" className="gap-2 text-xs" disabled={!problemText.trim()}>
              <Bookmark className="w-3.5 h-3.5" /> Save problem
            </Button>
            <Button variant="ghost" size="sm" className="gap-1 text-xs" onClick={() => fileInputRef.current?.click()}>
              <Upload className="w-3.5 h-3.5" /> Upload .txt
            </Button>
            {WORKFLOW_AVAILABILITY.photo.enabled && accountId && (
              <Button variant="ghost" size="sm" className="gap-1 text-xs" disabled={isExtracting} onClick={() => imageInputRef.current?.click()}>
                {isExtracting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />} {isExtracting ? 'Reading photo…' : 'Read a photo'}
              </Button>
            )}
            <input ref={imageInputRef} type="file" accept="image/png,image/jpeg,image/webp" aria-label="Circuit photo" className="hidden" onChange={handleImageUpload} />
            <input ref={fileInputRef} type="file" accept=".txt,.md,text/*" className="hidden" onChange={handleFileUpload} />
            {(problemText || uploadedImage) && (
              <Button variant="ghost" size="sm" className="gap-1 text-xs text-destructive" onClick={handleClear}>
                <Trash2 className="w-3.5 h-3.5" /> Clear
              </Button>
            )}
          </div>
          <p role="status" className="text-xs text-muted-foreground">Paste the problem text or upload a .txt file, then confirm the extracted netlist before solving.</p>
          {WORKFLOW_AVAILABILITY.photo.enabled && (
            <p className="text-xs text-muted-foreground">
              {accountId
                ? 'Photos are sent to Cloudflare’s AI to be read. We do not keep them. Check every value: the AI makes mistakes.'
                : <><a href="/login" className="text-primary hover:underline">Sign in</a> to read a circuit from a photo.</>}
            </p>
          )}

          {/* Quick Examples */}
          <div>
            <p className="text-[10px] text-muted-foreground mb-1.5">Try an example:</p>
            <div className="flex flex-wrap gap-1.5">
              {EXAMPLE_PROBLEMS.map((ex, i) => (
                <button
                  key={i}
                  onClick={() => handleExample(ex)}
                  className="px-2 py-1 rounded text-[10px] bg-muted/50 border border-border text-muted-foreground hover:text-foreground hover:border-primary/30 transition-colors truncate max-w-[200px]"
                  title={ex}
                >
                  {ex.slice(0, 40)}…
                </button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Parse Results — Editable Netlist Confirmation */}
      {parseSteps.length > 0 && parsed && (
        <Card className="border-border animate-slide-up">
          <CardHeader className="p-4 pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              Extracted Components — Verify & Edit
              <Badge variant={parsed.confidence > 0.6 ? "default" : "secondary"} className="text-[9px]">
                Draft only — not recognition accuracy
              </Badge>
              {uploadedImage && <Badge variant="outline" className="text-[9px]">AI Extracted</Badge>}
            </CardTitle>
            <p className="text-[10px] text-muted-foreground">Review and correct any values before solving. Click a value to edit.</p>
          </CardHeader>
          <CardContent className="p-4 pt-2 space-y-3">
            {/* Editable component table */}
            <div className="rounded-md border border-border overflow-x-auto">
              <table className="w-full min-w-[420px] text-xs">
                <thead>
                  <tr className="bg-muted/50 border-b border-border">
                    <th className="text-left p-2 font-semibold text-muted-foreground">Component</th>
                    <th className="text-left p-2 font-semibold text-muted-foreground">Label</th>
                    <th className="text-left p-2 font-semibold text-muted-foreground">Value</th>
                    <th className="text-left p-2 font-semibold text-muted-foreground">Node A</th>
                    <th className="text-left p-2 font-semibold text-muted-foreground">Node B</th>
                    <th className="p-2"><span className="sr-only">Remove</span></th>
                  </tr>
                </thead>
                <tbody>
                  {parsed.components.map((comp, i) => (
                    <tr key={i} className="border-b border-border last:border-0 hover:bg-muted/30">
                      <td className="p-2 font-mono text-foreground"><select aria-label={`Type of ${comp.label}`} value={comp.type} className="bg-background text-foreground border border-border" onChange={e => { setConfirmed(null); setParsed({ ...parsed, components: parsed.components.map((c, j) => j === i ? { ...c, type: e.target.value as typeof comp.type } : c) }); }}>
                        {['resistor', 'voltage_source', 'current_source', 'capacitor', 'inductor', 'opamp', 'diode', 'dependent_voltage_source', 'dependent_current_source', 'transformer', 'switch'].map(type => <option key={type} value={type}>{type.replace(/_/g, ' ')}</option>)}
                      </select></td>
                      <td className="p-2">
                        <input
                          aria-label={`Label of component ${i + 1}`}
                          className="w-full bg-transparent border-b border-border/50 focus:border-primary outline-none font-mono text-foreground px-0.5"
                          value={comp.label}
                          onChange={e => {
                            setConfirmed(null);
                            const updated = { ...parsed, components: [...parsed.components] };
                            updated.components[i] = { ...comp, label: e.target.value };
                            setParsed({ ...updated });
                          }}
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="text"
                          inputMode="decimal"
                          aria-label={`Value of ${comp.label}`}
                          step="any"
                          className="w-20 bg-transparent border-b border-border/50 focus:border-primary outline-none font-mono text-foreground px-0.5"
                          value={comp.valueText ?? (Number.isFinite(comp.value) ? String(comp.value) : "")}
                          onChange={e => {
                            setConfirmed(null);
                            const updated = { ...parsed, components: [...parsed.components] };
                            updated.components[i] = { ...comp, valueText: e.target.value };
                            setParsed({ ...updated });
                          }}
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="number"
                          className="w-12 bg-transparent border-b border-border/50 focus:border-primary outline-none font-mono text-foreground px-0.5"
                          aria-label={`Node A of ${comp.label}`}
                          value={comp.nodeA ?? ""}
                          onChange={e => {
                            setConfirmed(null);
                            const updated = { ...parsed, components: [...parsed.components] };
                            updated.components[i] = { ...comp, nodeA: e.target.value.trim() ? Number(e.target.value) : undefined };
                            setParsed({ ...updated });
                          }}
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="number"
                          className="w-12 bg-transparent border-b border-border/50 focus:border-primary outline-none font-mono text-foreground px-0.5"
                          aria-label={`Node B of ${comp.label}`}
                          value={comp.nodeB ?? ""}
                          onChange={e => {
                            setConfirmed(null);
                            const updated = { ...parsed, components: [...parsed.components] };
                            updated.components[i] = { ...comp, nodeB: e.target.value.trim() ? Number(e.target.value) : undefined };
                            setParsed({ ...updated });
                          }}
                        />
                      </td>
                      <td className="p-2">
                        <button
                          aria-label={`Remove ${comp.label}`}
                          className="p-2 text-destructive/80 hover:text-destructive"
                          onClick={() => {
                            setConfirmed(null);
                            const updated = { ...parsed, components: [...parsed.components] };
                            updated.components = parsed.components.filter((_, j) => j !== i);
                            setParsed({ ...updated });
                          }}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            
            {/* Method & analysis info */}
            <div className="flex flex-wrap gap-2 text-[10px]">
              <Badge variant="outline">Method: {formatMethod(parsed.method)}</Badge>
              {parsed.frequency && <Badge variant="outline">f = {parsed.frequency} Hz</Badge>}
              {parsed.sourceVoltage && <Badge variant="outline">Vs = {parsed.sourceVoltage}V</Badge>}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {parsed.method === 'thevenin' && <label className="text-xs text-muted-foreground">Output node (return = ground)
                <input aria-label="Output node" type="number" min={1} className="ml-2 w-20 border border-border bg-background text-foreground" value={parsed.outputNode ?? ''} onChange={e => { setConfirmed(null); setParsed({ ...parsed, outputNode: e.target.value.trim() ? Number(e.target.value) : undefined }); }} />
              </label>}
              <Button
                onClick={() => {
                  try {
                    setError('');
                    const units: Record<string, string> = { resistor: 'Ω', voltage_source: 'V', current_source: 'A', capacitor: 'F', inductor: 'H' };
                    const components = parsed.components.map(c => {
                      if (c.valueText === undefined) return c;
                      const unit = units[c.type] ?? '';
                      const value = parseField(c.valueText, { label: `${c.label} value`, unit, positive: ['resistor', 'capacitor', 'inductor'].includes(c.type) });
                      return { ...c, value };
                    });
                    setConfirmed(structuredClone({ ...parsed, components }));
                  } catch (e) {
                    setConfirmed(null);
                    setError(e instanceof Error ? e.message : 'Check the component values.');
                  }
                }}
                disabled={parsed.method === 'thevenin' && parsed.outputNode === undefined}
                className="gap-2 text-xs"
              >
                <CheckCircle className="w-3.5 h-3.5" /> Confirm netlist &amp; solve
              </Button>
              <p className="text-[10px] text-muted-foreground">
                Image and text reading is not perfect — confirm every type, value, and node
                connection above. Nothing is solved until you do.
              </p>
            </div>

            {parsed.warnings.length > 0 && (
              <div className="p-2 rounded bg-warning/10 border border-warning/30">
                <div className="flex items-start gap-2 text-xs text-warning">
                  <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                  <div>
                    {parsed.warnings.map((w, i) => <p key={i}>{w}</p>)}
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {confirmed && <VerifiedSolution parsed={confirmed} onSolved={markSolveCompleted} />}

      {/* Error */}
      {error && (
        <div role="alert" className="p-3 rounded-lg bg-destructive/10 border border-destructive/30 text-destructive text-sm font-mono">
          Error: {error}
        </div>
      )}


    </div>
  );
};

export default CircuitSagePanel;
