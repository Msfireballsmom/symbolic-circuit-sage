/** Calls the site's own API. Errors carry a message that is safe to show. */
export async function callApi<T>(path: string, body?: unknown, method: 'GET' | 'POST' | 'DELETE' = 'POST'): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/${path}`, {
      method,
      credentials: 'same-origin',
      ...(method === 'GET' ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body ?? {}) }),
    });
  } catch {
    throw new Error('The site could not be reached. Check your connection and try again.');
  }
  const data = await response.json().catch(() => null) as { error?: string } | null;
  if (!response.ok || data === null) throw new Error(data?.error ?? 'The site did not answer properly. Try again in a moment.');
  return data as T;
}
