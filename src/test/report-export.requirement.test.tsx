// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import DCAnalysisTab from '@/components/DCAnalysisTab';
import { button, click, mount, text, unmountAll } from './helpers/dom';

afterEach(async () => {
  await unmountAll();
  vi.restoreAllMocks();
});

const readBlobText = (blob: Blob): Promise<string> =>
  typeof blob.text === 'function'
    ? blob.text()
    : new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result ?? ''));
        reader.onerror = () => reject(reader.error);
        reader.readAsText(blob);
      });

describe('A solved circuit can be exported as a report with its real results', () => {
  it('A student exports the default divider and the report lists the inputs, the solved values and the Verified status', async () => {
    const write = vi.fn();
    vi.spyOn(window, 'open').mockReturnValue({ document: { write, close: vi.fn() } } as unknown as Window);
    await mount(<DCAnalysisTab />);
    await click(button('Solve Circuit'));
    await click(button('Export report (print or save as PDF)'));
    const html = write.mock.calls[0][0] as string;
    expect(html).toContain('DC Nodal Analysis');
    expect(html).toContain('Status: Verified');
    expect(html).toContain('R2 = 1000 Ω, node 1 → node 2');
    expect(html).toContain('<td>Node 2 voltage</td><td><code>8 V</code></td>');
    expect(html).toContain('<td>Power delivered by sources</td><td><code>48 mW</code></td>');
    expect(html).toContain('Step-by-Step Solution');
  });

  it('A student whose browser blocks the print window still receives the report as a file', async () => {
    vi.spyOn(window, 'open').mockReturnValue(null);
    const blobs: Blob[] = [];
    URL.createObjectURL = vi.fn((blob: Blob) => { blobs.push(blob); return 'blob:report'; });
    URL.revokeObjectURL = vi.fn();
    const downloads: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { downloads.push(this.download); });
    const container = await mount(<DCAnalysisTab />);
    await click(button('Solve Circuit'));
    await click(button('Export report (print or save as PDF)'));
    expect(downloads).toEqual(['dc-nodal-analysis-circuit-sage.html']);
    expect(await readBlobText(blobs[0])).toContain('<td>Node 2 voltage</td><td><code>8 V</code></td>');
    expect(text(container)).toContain('the report was downloaded as a file instead');
  });

  it('A student gets no export control before the circuit has been solved', async () => {
    const container = await mount(<DCAnalysisTab />);
    expect(container.querySelector('[aria-label="Export report (print or save as PDF)"]')).toBeNull();
  });
});
