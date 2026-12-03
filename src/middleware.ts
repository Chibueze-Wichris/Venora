import { NextResponse, type NextRequest } from 'next/server';
import {
  SESSION_COOKIE,
  getSessionSecret,
  verifySessionToken,
} from '@/server/session';

/**
 * Route guard (edge runtime): verifies the signed session cookie with the
 * same pure `verifySessionToken` the node runtime uses.
 *
 *   no session          → /login?next=<path>
 *   session, no onboarding → /onboarding (wizard is the only free gated route)
 *   session on /login    → /dashboard (or /onboarding mid-wizard)
 *
 * Public: the landing page (`/`), the venue marketplace (`/venues/**` —
 * curated supply is browsable without an account), static assets, and
 * `/login`.
 */
export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const session = await verifySessionToken(
    request.cookies.get(SESSION_COOKIE)?.value,
    getSessionSecret(),
  );

  if (pathname === '/login' || pathname.startsWith('/login/')) {
    if (session) {
      return NextResponse.redirect(
        new URL(session.onboarded ? '/dashboard' : '/onboarding', request.url),
      );
    }
    return NextResponse.next();
  }

  if (!session) {
    const url = new URL('/login', request.url);
    url.searchParams.set('next', `${pathname}${search}`);
    return NextResponse.redirect(url);
  }

  if (!session.onboarded && !pathname.startsWith('/onboarding')) {
    return NextResponse.redirect(new URL('/onboarding', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/events/:path*',
    '/console/:path*',
    '/admin/:path*',
    '/onboarding/:path*',
    '/login',
  ],
};