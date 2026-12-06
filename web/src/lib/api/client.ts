'use client';

import { ApiError } from './errors';
import type { Meta } from './types';

/** Header the proxy requires on every write, so cross-site forms can't forge requests. */
const CSRF_HEADER = { 'x-landfall-csrf': '1' };

export interface ApiResult<T> {
  data: T;
  meta?: Meta;
  message?: string;
}

async function parse(res: Response): Promise<ApiResult<unknown>> {
  const text = await res.text();
  let body: { message?: string | string[]; data?: unknown; meta?: Meta } | null = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    /* non-JSON error page */
  }

  if (!res.ok) {
    const raw = body?.message ?? res.statusText;
    const details = Array.isArray(raw) ? raw : [];
    const message = Array.isArray(raw) ? raw[0] : String(raw);
    if (res.status === 401 && typeof window !== 'undefined') {
      // The proxy already tried to refresh; the session is genuinely gone.
      const here = window.location.pathname + window.location.search;
      if (!window.location.pathname.startsWith('/login')) {
        // A hard navigation on purpose: it discards every cached query from the dead session.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.href = `/login?next=${encodeURIComponent(here)}`;
      }
    }
    throw new ApiError(res.status, message, details);
  }
  // Unwrap the envelope, keeping a deliberate `data: null` ("none yet") as null.
  const data = body !== null && 'data' in body ? body.data : body;
  return { data, meta: body?.meta, message: typeof body?.message === 'string' ? body.message : undefined };
}

type Query = Record<string, string | number | boolean | undefined | null>;

function withQuery(path: string, query?: Query) {
  if (!query) return path;
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
  }
  const s = qs.toString();
  return s ? `${path}${path.includes('?') ? '&' : '?'}${s}` : path;
}

async function request<T>(method: string, path: string, body?: unknown, query?: Query) {
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
  const res = await fetch(`/api/proxy${withQuery(path, query)}`, {
    method,
    headers: {
      ...CSRF_HEADER,
      ...(body && !isForm ? { 'content-type': 'application/json' } : {}),
    },
    body: body ? (isForm ? (body as FormData) : JSON.stringify(body)) : undefined,
    credentials: 'same-origin',
  });
  return (await parse(res)) as ApiResult<T>;
}

export const api = {
  get: <T>(path: string, query?: Query) => request<T>('GET', path, undefined, query),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body ?? {}),
  postForm: <T>(path: string, body: FormData) => request<T>('POST', path, body),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, body ?? {}),
  patchForm: <T>(path: string, body: FormData) => request<T>('PATCH', path, body),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, body ?? {}),
  delete: <T>(path: string) => request<T>('DELETE', path),
};

/** For auth endpoints handled by our own route handlers (they set cookies). */
export async function authRequest<T = unknown>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api/auth/${path}`, {
    method: 'POST',
    headers: { ...CSRF_HEADER, 'content-type': 'application/json' },
    body: JSON.stringify(body ?? {}),
    credentials: 'same-origin',
  });
  const parsed = await parse(res);
  return parsed.data as T;
}
