import { NextRequest, NextResponse } from 'next/server';
import { callAsUser, relay } from '@/lib/auth/gateway';

export const dynamic = 'force-dynamic';

/** Current user, or 401. Refreshes the session transparently when needed. */
export async function GET(req: NextRequest) {
  const result = await callAsUser(req, '/auth/me', { method: 'GET' });
  if (result.response.status === 401) {
    // Signed-out is a normal state, not an error: answer 200 so browsers don't log a failure.
    return NextResponse.json({ success: true, data: null });
  }
  return relay(result);
}
