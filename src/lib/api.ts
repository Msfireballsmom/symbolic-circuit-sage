/** The account and AI service is not connected, so nothing on the site calls a server. */
export async function callApi<T>(_path: string, _body?: unknown): Promise<T> {
  throw new Error("This feature is turned off for now.");
}
