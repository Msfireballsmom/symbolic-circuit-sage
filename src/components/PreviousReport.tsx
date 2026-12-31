import StepDisplay from "./StepDisplay";

interface PreviousReportProps {
  steps: string[];
  title?: string;
  results?: { label: string; value: string }[];
  inputs?: string[];
}

/**
 * Shown after an input changes following a solve. The old answers are cleared so
 * nobody reads them as current, but the Report button for that last solve stays
 * available, clearly labelled as the previous solve.
 */
const PreviousReport = ({ steps, title, results, inputs }: PreviousReportProps) => (
  <div className="p-4 rounded-lg bg-card border border-dashed border-border" aria-label="Previous report">
    <p role="status" className="text-xs text-muted-foreground">
      Inputs changed since the last solve, so its answers are hidden. You can still export the previous report, or solve again for current answers.
    </p>
    <StepDisplay steps={steps} defaultExpanded={false} title={title ? `${title} (previous solve)` : 'Previous solve'} results={results} verification="verified" inputs={inputs} />
  </div>
);

export default PreviousReport;
