import { NextResponse, type NextRequest } from 'next/server';

const STAFF = ['ADMIN', 'SUPER_ADMIN', 'CONTENT_ADMIN', 'APPLICATION_MANAGER', 'FINANCE_ADMIN'];

function roleFromToken(token?: string): string | null {
  try {
    const part = token?.split('.')[1];
    if (!part) return null;
    const json = atob(part.replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(json).role ?? null;
  } catch {
    return null;
  }
}

/**
 * Cheap, optimistic gate so signed-out visitors never see portal chrome.
 * It reads claims without verifying them; every API call is authorized by
 * the API itself, so this only improves navigation, it is not a security boundary.
 */
export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const hasSession = req.cookies.has('lf_rt') || req.cookies.has('lf_at');

  if (!hasSession) {
    const url = new URL('/login', req.url);
    url.searchParams.set('next', pathname + search);
    return NextResponse.redirect(url);
  }

  const role = roleFromToken(req.cookies.get('lf_at')?.value ?? req.cookies.get('lf_rt')?.value);
  if (role) {
    if (pathname.startsWith('/admin') && !STAFF.includes(role)) {
      return NextResponse.redirect(new URL('/portal', req.url));
    }
    if (pathname.startsWith('/portal') && STAFF.includes(role)) {
      return NextResponse.redirect(new URL('/admin', req.url));
    }
  }
  return NextResponse.next();
}

export const config = { matcher: ['/portal/:path*', '/admin/:path*'] };
