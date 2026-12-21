// Report export for Circuit Sage solutions: a printable page built only from values the solver returned.
export type ReportVerification = 'verified' | 'unverified';

export interface ReportData {
  title: string;
  steps: string[];
  results?: { label: string; value: string }[];
  /** The inputs the solve used, one line each. */
  inputs?: string[];
  verification?: ReportVerification;
  date?: string;
  /** Open the print dialog when the page loads (popup path only). */
  autoPrint?: boolean;
}

const escape = (value: string) => value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] ?? c));

/** Pure: every user-influenced string is escaped before it reaches the page. */
export function buildReportHtml(data: ReportData): string {
  const title = escape(data.title);
  const steps = data.steps.map(escape);
  const verification = data.verification ?? 'unverified';
  const date = escape(data.date ?? new Date().toLocaleDateString());

  const inputsHTML = data.inputs?.length
    ? `<div class="inputs"><h3>Inputs used</h3>${data.inputs.map(line => `<p class="step">${escape(line)}</p>`).join('')}</div>`
    : '';

  const resultsHTML = data.results?.length
    ? `<div class="results">
        <h3>Results</h3>
        <table>
          <tr><th>Parameter</th><th>Value</th></tr>
          ${data.results.map(r => `<tr><td>${escape(r.label)}</td><td><code>${escape(r.value)}</code></td></tr>`).join('')}
        </table>
      </div>`
    : '';

  const stepsHTML = steps
    .map(step => step.match(/^(STEP \d|═{3,}|FINAL|───)/)
      ? `<h3 class="step-header">${step.replace(/[═─]/g, '')}</h3>`
      : `<p class="step">${step}</p>`)
    .join('');

  return `<!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <title>${title} — Circuit Sage</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: 'Times New Roman', serif; padding: 40px; color: #1a1a1a; line-height: 1.6; }
        h1 { font-size: 20px; margin-bottom: 4px; }
        h2 { font-size: 14px; color: #555; font-weight: normal; margin-bottom: 20px; }
        h3 { font-size: 14px; margin: 16px 0 8px; padding-top: 8px; border-top: 1px solid #ddd; }
        .step-header { font-weight: bold; color: #333; text-transform: uppercase; font-size: 12px; letter-spacing: 0.5px; }
        .step { font-family: 'Courier New', monospace; font-size: 11px; margin: 2px 0; padding: 2px 0; overflow-wrap: anywhere; }
        .results { margin: 16px 0; }
        .results table { width: 100%; border-collapse: collapse; font-size: 12px; }
        .results th, .results td { text-align: left; padding: 4px 8px; border-bottom: 1px solid #eee; }
        .results th { font-weight: bold; background: #f5f5f5; }
        .results code { font-family: 'Courier New', monospace; font-weight: bold; }
        .status { margin: 0 0 12px; font-size: 12px; font-weight: bold; }
        .footer { margin-top: 30px; padding-top: 10px; border-top: 2px solid #333; font-size: 10px; color: #555; text-align: center; }
        @media print { body { padding: 20px; } }
      </style>
    </head>
    <body>
      <h1>${title}</h1>
      <h2>Solved with Circuit Sage — ${date}</h2>
      <p class="status">${verification === 'verified' ? 'Status: Verified' : 'Status: Unverified'}</p>
      ${inputsHTML}
      ${resultsHTML}
      <div class="steps">
        <h3>Step-by-Step Solution</h3>
        ${stepsHTML}
      </div>
      <div class="footer">
        Solved with Circuit Sage — ${verification === 'verified' ? 'Verified: independent equations and applicable physical checks passed' : 'Unverified — not a certified final answer'}
      </div>
      ${data.autoPrint ? '<script>window.onload = () => { window.print(); };</script>' : ''}
    </body>
    </html>`;
}

/**
 * Opens the report in a print window (Save as PDF from the print dialog). When the
 * browser blocks the window, as installed apps often do, the same report is
 * downloaded as an HTML file instead, so the button never does nothing.
 */
export function exportSolutionAsPDF(
  title: string,
  steps: string[],
  results?: { label: string; value: string }[],
  verification: ReportVerification = 'unverified',
  inputs?: string[],
): 'printed' | 'downloaded' {
  const data: ReportData = { title, steps, results, inputs, verification };
  const printWindow = window.open('', '_blank');
  if (printWindow) {
    printWindow.document.write(buildReportHtml({ ...data, autoPrint: true }));
    printWindow.document.close();
    return 'printed';
  }
  const blob = new Blob([buildReportHtml(data)], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${title.replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'circuit-solution'}-circuit-sage.html`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'downloaded';
}
