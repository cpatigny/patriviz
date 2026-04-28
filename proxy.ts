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

// Apply the public-entry redirect policy before rendering any matched page:
// - signed-in users should not stay on `/`
// - anonymous users should only be able to see the public entry page
export const proxy = auth((request) => {
  const isLoggedIn = Boolean(request.auth?.user);
  const isOnPublicEntry = isPublicEntryPath(request.nextUrl.pathname);

  if (isOnPublicEntry && isLoggedIn) {
    return NextResponse.redirect(
      new URL(APP_ROUTES.dashboard, request.nextUrl),
    );
  }

  if (!isPublicAnonymousPath(request.nextUrl.pathname) && !isLoggedIn) {
    return NextResponse.redirect(new URL(APP_ROUTES.home, request.nextUrl));
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml).*)',
  ],
};
