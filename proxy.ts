/**
 * @fileoverview Request-time access policy for the app's public entry page and
 * protected routes.
 */

import { NextResponse } from 'next/server';

import { auth } from '@/auth';
import { createContentSecurityPolicy } from '@/next.config';
import { APP_ROUTES } from '@/lib/constants/routes';

function createCspNonce() {
  return Buffer.from(crypto.randomUUID()).toString('base64');
}

function createContentSecurityPolicyHeader() {
  const nonce = createCspNonce();
  const csp = createContentSecurityPolicy(process.env.NODE_ENV, nonce);

  return { csp, nonce };
}

function withContentSecurityPolicy(response: NextResponse) {
  const { csp, nonce } = createContentSecurityPolicyHeader();

  response.headers.set('Content-Security-Policy', csp);
  response.headers.set('x-nonce', nonce);

  return response;
}

function nextWithContentSecurityPolicy(
  request: Parameters<Parameters<typeof auth>[0]>[0],
) {
  const { csp, nonce } = createContentSecurityPolicyHeader();
  const requestHeaders = new Headers(request.headers);

  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('Content-Security-Policy', csp);

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });

  response.headers.set('Content-Security-Policy', csp);
  response.headers.set('x-nonce', nonce);

  return response;
}

function isPublicEntryPath(pathname: string) {
  return pathname === APP_ROUTES.home;
}

function isPublicAnonymousPath(pathname: string) {
  return pathname === APP_ROUTES.home || pathname === APP_ROUTES.authError;
}

function isProtectedPath(pathname: string) {
  return (
    pathname === APP_ROUTES.dashboard ||
    pathname.startsWith(`${APP_ROUTES.dashboard}/`) ||
    pathname === APP_ROUTES.accounts ||
    pathname.startsWith(`${APP_ROUTES.accounts}/`) ||
    pathname === APP_ROUTES.settings ||
    pathname === APP_ROUTES.admin ||
    pathname.startsWith(`${APP_ROUTES.admin}/`)
  );
}

// Apply the public-entry redirect policy before rendering any matched page:
// - signed-in users should not stay on `/`
// - anonymous users should not access protected app surfaces
export const proxy = auth((request) => {
  const pathname = request.nextUrl.pathname;
  const isLoggedIn = Boolean(request.auth?.user);

  if (isPublicEntryPath(pathname) && isLoggedIn) {
    return withContentSecurityPolicy(
      NextResponse.redirect(new URL(APP_ROUTES.dashboard, request.nextUrl)),
    );
  }

  if (isProtectedPath(pathname) && !isLoggedIn) {
    return withContentSecurityPolicy(
      NextResponse.redirect(new URL(APP_ROUTES.home, request.nextUrl)),
    );
  }

  if (isPublicAnonymousPath(pathname)) {
    return nextWithContentSecurityPolicy(request);
  }

  return nextWithContentSecurityPolicy(request);
});

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml).*)',
  ],
};
