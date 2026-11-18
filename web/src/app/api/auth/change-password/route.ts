import { NextRequest, NextResponse } from 'next/server';
import { callAsUser, csrfRejected, hasCsrfHeader } from '@/lib/auth/gateway';
import { setSessionCookies } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

/**
 * Changing the password revokes every old token on the API, which returns a
 * fresh pair for this session — store it so the user stays signed in.
 */
export async function POST(req: NextRequest) {
  if (!hasCsrfHeader(req)) return csrfRejected();

  const { response } = await callAsUser(req, '/auth/change-password', {
    method: 'POST',
    body: await req.text(),
    contentType: 'application/json',
  });
  const body = await response.json().catch(() => null);

  if (!response.ok) {
    return NextResponse.json(body ?? { message: 'Could not change password' }, { status: response.status });
  }

  const out = NextResponse.json({ success: true, message: body?.message });
  if (body?.data?.accessToken) setSessionCookies(out, body.data);
  return out;
}
