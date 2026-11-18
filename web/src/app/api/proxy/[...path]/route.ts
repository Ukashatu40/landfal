import { NextRequest, NextResponse } from 'next/server';
import { callAsUser, csrfRejected, hasCsrfHeader, relay } from '@/lib/auth/gateway';

export const dynamic = 'force-dynamic';

// Endpoints that must go through our own handlers (they manage the cookies)
// or that are for machines, never for a browser session.
const BLOCKED = [/^auth\/(login|signup|refresh)$/, /^payments\/webhook\//];

async function handle(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  const target = path.join('/');

  if (BLOCKED.some((re) => re.test(target)) || target.includes('..')) {
    return NextResponse.json({ success: false, statusCode: 404, message: 'Not found' }, { status: 404 });
  }

  const isRead = req.method === 'GET' || req.method === 'HEAD';
  if (!isRead && !hasCsrfHeader(req)) return csrfRejected();

  const result = await callAsUser(req, `/${target}${req.nextUrl.search}`, {
    method: req.method,
    body: isRead ? null : await req.arrayBuffer(),
    contentType: req.headers.get('content-type'),
  });
  return relay(result);
}

export { handle as GET, handle as POST, handle as PUT, handle as PATCH, handle as DELETE };
