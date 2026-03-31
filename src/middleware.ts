import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  
  // Skip middleware for static files and API routes
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api/') ||
    pathname.includes('.')
  ) {
    return NextResponse.next();
  }

  // Enforce inactivity logout
  try {
    // Prefer server-set HttpOnly cookie, fall back to legacy client cookie
    const serverCookie = request.cookies.get('sv_lastActivity')?.value;
    const lastActivityCookie = serverCookie || request.cookies.get('lastActivity')?.value;
    if (lastActivityCookie) {
      const lastActivityMs = parseInt(lastActivityCookie);
      if (!Number.isNaN(lastActivityMs)) {
        const elapsed = Date.now() - lastActivityMs;
        const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
        if (elapsed > sevenDaysMs) {
          // Redirect to sign-in and clear cookies
          const response = NextResponse.redirect(new URL('/auth/signin', request.url));
          // Clear both legacy and secure tokens if present
          response.cookies.set('next-auth.session-token', '', { path: '/', maxAge: 0 });
          response.cookies.set('__Secure-next-auth.session-token', '', { path: '/', maxAge: 0 });
          response.cookies.delete('lastActivity');
          response.cookies.delete('sv_lastActivity');
          return response;
        }
      }
    }
  } catch {}

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
}; 
