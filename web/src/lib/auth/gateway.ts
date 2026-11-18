import 'server-only';
import { NextRequest, NextResponse } from 'next/server';
import { API_URL } from '@/lib/api/server';
import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  clearSessionCookies,
  setSessionCookies,
  type TokenPair,
} from './session';

/** Writes must carry this header; browsers can't add it to cross-site form posts. */
export function hasCsrfHeader(req: NextRequest): boolean {
  return req.headers.get('x-landfall-csrf') === '1';
}

export function csrfRejected() {
  return NextResponse.json(
    { success: false, statusCode: 403, message: 'Missing CSRF header.' },
    { status: 403 },
  );
}

function clientForwardHeaders(req: NextRequest): Record<string, string> {
  // Pass the visitor's IP on so the API's rate limiter sees real clients, not this server.
  const forwarded = req.headers.get('x-forwarded-for');
  const ip = req.headers.get('x-real-ip');
  return forwarded ? { 'x-forwarded-for': forwarded } : ip ? { 'x-forwarded-for': ip } : {};
}

async function callApi(
  req: NextRequest,
  path: string,
  init: { method: string; body?: BodyInit | null; contentType?: string | null },
  accessToken?: string,
) {
  const headers: Record<string, string> = { ...clientForwardHeaders(req), accept: 'application/json' };
  if (init.contentType) headers['content-type'] = init.contentType;
  if (accessToken) headers.authorization = `Bearer ${accessToken}`;
  return fetch(`${API_URL}${path}`, {
    method: init.method,
    headers,
    body: init.body ?? undefined,
    cache: 'no-store',
  });
}

async function refresh(req: NextRequest, refreshToken: string): Promise<(TokenPair & { user?: unknown }) | null> {
  const res = await callApi(
    req,
    '/auth/refresh',
    { method: 'POST', body: JSON.stringify({ refreshToken }), contentType: 'application/json' },
  );
  if (!res.ok) return null;
  const body = await res.json();
  return body?.data ?? null;
}

/**
 * Calls the API as the signed-in user. If the access token is missing/expired it
 * refreshes once and retries. Returns the final API response plus any new tokens
 * so the caller can persist them on its outgoing response.
 */
export async function callAsUser(
  req: NextRequest,
  path: string,
  init: { method: string; body?: BodyInit | null; contentType?: string | null },
): Promise<{ response: Response; tokens: TokenPair | null; sessionEnded: boolean }> {
  const access = req.cookies.get(ACCESS_COOKIE)?.value;
  const refreshToken = req.cookies.get(REFRESH_COOKIE)?.value;

  let response = access ? await callApi(req, path, init, access) : null;
  if (response && response.status !== 401) {
    return { response, tokens: null, sessionEnded: false };
  }

  if (!refreshToken) {
    response ??= await callApi(req, path, init);
    return { response, tokens: null, sessionEnded: true };
  }

  const fresh = await refresh(req, refreshToken);
  if (!fresh) {
    response ??= await callApi(req, path, init);
    return { response, tokens: null, sessionEnded: true };
  }

  const tokens = { accessToken: fresh.accessToken, refreshToken: fresh.refreshToken };
  return { response: await callApi(req, path, init, tokens.accessToken), tokens, sessionEnded: false };
}

/** Re-emits an API response, applying refreshed cookies (or clearing a dead session). */
export async function relay(
  result: { response: Response; tokens: TokenPair | null; sessionEnded: boolean },
): Promise<NextResponse> {
  const { response, tokens, sessionEnded } = result;
  const text = await response.text();
  const out = new NextResponse(text || null, {
    status: response.status,
    headers: { 'content-type': response.headers.get('content-type') ?? 'application/json' },
  });
  if (tokens) setSessionCookies(out, tokens);
  if (sessionEnded && response.status === 401) clearSessionCookies(out);
  return out;
}

export { callApi };
