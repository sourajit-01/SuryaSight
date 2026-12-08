export async function accountApi<T>(url: string, { method = 'GET', body, signal }: { method?: string; body?: unknown; signal?: AbortSignal } = {}): Promise<T> {
  const response = await fetch(url, {
    method,
    credentials: 'same-origin',
    cache: 'no-store',
    headers: body === undefined ? { Accept: 'application/json' } : { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
  });
  if (response.status === 401) {
    // Force a full document load when the authenticated session ends.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign('/login?next=' + encodeURIComponent(window.location.pathname));
    throw new Error('Your session ended. Sign in again.');
  }
  if (response.status === 204) return undefined as T;
  const data = await response.json();
  if (!response.ok) throw new Error(typeof data.error === 'string' ? data.error : 'The request could not be completed.');
  return data as T;
}
