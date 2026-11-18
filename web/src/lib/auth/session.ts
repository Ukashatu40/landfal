import 'server-only';
import type { NextResponse } from 'next/server';

export const ACCESS_COOKIE = 'lf_at';
export const REFRESH_COOKIE = 'lf_rt';

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

interface JwtClaims {
  exp?: number;
  role?: string;
  sub?: number | string;
}

/** Reads claims WITHOUT verifying — only for cookie lifetimes and UI routing. The API is the authority. */
export function decodeClaims(token: string | undefined): JwtClaims | null {
  if (!token) return null;
  try {
    const payload = token.split('.')[1];
    return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as JwtClaims;
  } catch {
    return null;
  }
}

const secure = process.env.NODE_ENV === 'production';

function cookieOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    secure,
    sameSite: 'lax' as const,
    path: '/',
    maxAge: Math.max(60, Math.floor(maxAgeSeconds)),
  };
}

export function setSessionCookies(res: NextResponse, tokens: TokenPair): void {
  const now = Math.floor(Date.now() / 1000);
  const accessExp = decodeClaims(tokens.accessToken)?.exp ?? now + 3600;
  const refreshExp = decodeClaims(tokens.refreshToken)?.exp ?? now + 30 * 86400;
  res.cookies.set(ACCESS_COOKIE, tokens.accessToken, cookieOptions(accessExp - now));
  res.cookies.set(REFRESH_COOKIE, tokens.refreshToken, cookieOptions(refreshExp - now));
}

export function clearSessionCookies(res: NextResponse): void {
  for (const name of [ACCESS_COOKIE, REFRESH_COOKIE]) {
    res.cookies.set(name, '', { ...cookieOptions(60), maxAge: 0 });
  }
}
