/**
 * @fileoverview Request-time access policy for the app's public entry page and
 * protected routes.
 */

import { NextResponse } from 'next/server';

import { auth } from '@/auth';
import { APP_ROUTES } from '@/lib/constants/routes';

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
    return NextResponse.redirect(
      new URL(APP_ROUTES.dashboard, request.nextUrl),
    );
  }

  if (isProtectedPath(pathname) && !isLoggedIn) {
    return NextResponse.redirect(new URL(APP_ROUTES.home, request.nextUrl));
  }

  if (isPublicAnonymousPath(pathname)) {
    return NextResponse.next();
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml).*)',
  ],
};
