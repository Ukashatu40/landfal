import 'server-only';
import type { Meta } from './types';

const API_URL = process.env.API_URL ?? 'http://localhost:8002/api/v1';

export interface ServerResult<T> {
  data: T;
  meta?: Meta;
}

/**
 * Fetches PUBLIC API data for server components. Returns null on any failure
 * so a page can render an empty state instead of crashing when the API is down.
 */
export async function publicGet<T>(
  path: string,
  query?: Record<string, string | number | boolean | undefined | null>,
  revalidate = 60,
): Promise<ServerResult<T> | null> {
  const url = new URL(`${API_URL}${path}`);
  for (const [k, v] of Object.entries(query ?? {})) {
    if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
  }
  try {
    // A sleeping free-tier API can take a minute to wake: render without its data
    // rather than hang the page.
    const res = await fetch(url, { next: { revalidate }, signal: AbortSignal.timeout(10_000) });
    if (!res.ok) return null;
    const body = await res.json();
    return { data: body.data as T, meta: body.meta as Meta | undefined };
  } catch {
    return null;
  }
}

export { API_URL };
