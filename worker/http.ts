/** An error whose message is safe to show to the person using the site. */
export class RequestError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...headers,
    },
  });
}

export function errorResponse(error: unknown): Response {
  if (error instanceof RequestError) {
    return json({ error: error.message }, error.status, error.status === 429 ? { 'Retry-After': '900' } : {});
  }
  // Type only: messages can quote a person's input.
  console.error('[circuit-sage] unexpected', error instanceof Error ? error.name : typeof error);
  return json({ error: 'Something went wrong on our side. Nothing was changed; try again in a moment.' }, 500);
}

/** Reads JSON with a hard size limit, so an oversized upload stops before it fills memory. */
export async function readBody(req: Request, maxBytes: number): Promise<unknown> {
  if (!req.headers.get('content-type')?.toLowerCase().startsWith('application/json')) throw new RequestError(415, 'JSON input required.');
  const reader = req.body?.getReader();
  if (!reader) throw new RequestError(400, 'Request body missing.');
  let bytes = 0;
  const parts: string[] = [];
  const decoder = new TextDecoder();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > maxBytes) {
      await reader.cancel();
      throw new RequestError(413, 'Input exceeds the upload limit.');
    }
    parts.push(decoder.decode(value, { stream: true }));
  }
  parts.push(decoder.decode());
  try { return JSON.parse(parts.join('')); } catch { throw new RequestError(400, 'Malformed JSON input.'); }
}
