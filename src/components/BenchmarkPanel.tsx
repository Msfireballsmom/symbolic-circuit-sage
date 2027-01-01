import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { runAITests, type AITestReport, type AITestResult } from '@/lib/ai-test-runner';
import { callApi } from '@/lib/api';
import { errorMessage } from '@/lib/utils';

interface Run { id: string; total_tests: number; passed: number; failed: number; errors: number; created_at: string }

/** Administrators: generate fresh problems, solve them with the checked solvers, and keep the report. */
export default function BenchmarkPanel() {
  const [runs, setRuns] = useState<Run[]>([]);
  const [results, setResults] = useState<AITestResult[]>([]);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  const load = useCallback(async () => {
    try {
      setRuns((await callApi<{ items: Run[] }>('benchmark-runs', undefined, 'GET')).items);
    } catch (error) {
      setNote(`Past runs could not be loaded: ${errorMessage(error)}`);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const run = async () => {
    setBusy(true);
    setNote('');
    setResults([]);
    try {
      const report: AITestReport = await runAITests(result => setResults(list => [...list.filter(r => r.id !== result.id), result]));
      await callApi('benchmark-runs', { runType: 'ai', passed: report.passed, failed: report.failed, errors: report.errors, durationMs: report.durationMs, results: report.results });
      setNote('Report saved.');
      await load();
    } catch (error) {
      setNote(`The report was not saved: ${errorMessage(error)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-4 text-sm">
      <h2 className="text-lg font-semibold text-foreground">AI-written test problems</h2>
      <p className="text-muted-foreground">Writes one nodal and one mesh problem, then solves each with the checked solvers. A problem passes only when the AI’s own answers match ours, so a fail usually means the AI got its arithmetic wrong.</p>
      <Button onClick={() => void run()} disabled={busy}>{busy ? 'Running…' : 'Run test'}</Button>
      {note && <p role="status" className="text-muted-foreground">{note}</p>}
      {results.map(r => (
        <div key={r.id} className="rounded-md border border-border bg-card p-3 space-y-1">
          <p className="font-semibold text-foreground">{r.title} — {r.status}</p>
          {r.problemDescription && <p className="text-muted-foreground">{r.problemDescription}</p>}
          {(r.error || r.solverOutput) && <pre className="whitespace-pre-wrap font-mono text-xs text-muted-foreground">{r.error ?? r.solverOutput}</pre>}
        </div>
      ))}
      <h3 className="font-semibold text-foreground">Past runs</h3>
      {runs.length === 0 ? <p className="text-muted-foreground">None yet.</p> : (
        <ul className="space-y-1 text-muted-foreground">
          {runs.map(r => <li key={r.id}>{new Date(r.created_at).toLocaleString()}: {r.passed} passed, {r.failed} failed, {r.errors} errors</li>)}
        </ul>
      )}
    </section>
  );
}
