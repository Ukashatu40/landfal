import { NextRequest, NextResponse } from 'next/server';
import { csrfRejected, hasCsrfHeader } from '@/lib/auth/gateway';
import { clearSessionCookies } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  if (!hasCsrfHeader(req)) return csrfRejected();
  const out = NextResponse.json({ success: true });
  clearSessionCookies(out);
  return out;
}
