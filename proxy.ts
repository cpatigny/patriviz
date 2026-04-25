/**
 * @fileoverview Request-time access policy for the private app's public login
 * page and protected routes.
 */

import { NextResponse } from 'next/server';

import { auth } from '@/auth';
import { APP_ROUTES } from '@/lib/constants/routes';

// Apply the login redirect policy before rendering any matched page:
// - signed-in users should not stay on /login
// - anonymous users should only be able to see /login
export const proxy = auth((request) => {
  const isLoggedIn = Boolean(request.auth?.user);
  const isOnLogin = request.nextUrl.pathname.startsWith(APP_ROUTES.login);

  if (isOnLogin && isLoggedIn) {
    return NextResponse.redirect(
      new URL(APP_ROUTES.dashboard, request.nextUrl),
    );
  }

  if (!isOnLogin && !isLoggedIn) {
    return NextResponse.redirect(new URL(APP_ROUTES.login, request.nextUrl));
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml).*)',
  ],
};
