import { NextRequest, NextResponse } from 'next/server';
import { callApi, csrfRejected, hasCsrfHeader } from '@/lib/auth/gateway';
import { setSessionCookies } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  if (!hasCsrfHeader(req)) return csrfRejected();

  const res = await callApi(req, '/auth/signup', {
    method: 'POST',
    body: await req.text(),
    contentType: 'application/json',
  });
  const body = await res.json().catch(() => null);

  if (!res.ok || !body?.data?.accessToken) {
    return NextResponse.json(body ?? { message: 'Sign-up failed' }, { status: res.status || 500 });
  }

  const { accessToken, refreshToken, user } = body.data;
  const out = NextResponse.json({ success: true, data: { user } }, { status: 201 });
  setSessionCookies(out, { accessToken, refreshToken });
  return out;
}
