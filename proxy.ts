/**
 * @fileoverview Request-time access policy for the app's public entry page and
 * protected routes.
 */

import {
  NextResponse,
  type NextFetchEvent,
  type NextRequest,
} from 'next/server';

import { auth } from '@/auth';
import { createContentSecurityPolicy } from '@/next.config';
import { APP_ROUTES } from '@/lib/constants/routes';
import { getClientIp } from '@/lib/rate-limit/client-ip';
import {
  enforceRateLimit,
  type RateLimitResult,
} from '@/lib/rate-limit/limiter';
import { RATE_LIMIT_POLICY_NAMES } from '@/lib/rate-limit/policies';
import {
  createRateLimitPageResponse,
  createRateLimitResponse,
} from '@/lib/rate-limit/responses';

const HOST_MISMATCH_STATUS = 421;
const HOST_ALLOWLIST_CONFIGURATION_ERROR_STATUS = 503;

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

function nextWithContentSecurityPolicy(request: NextRequest) {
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

const PUBLIC_DOCUMENT_PATHS: ReadonlySet<string> = new Set([
  APP_ROUTES.home,
  APP_ROUTES.about,
  APP_ROUTES.excelAlternativeWealthTracking,
  APP_ROUTES.modifiedDietzCalculator,
  APP_ROUTES.performancePortfolioCalculator,
  APP_ROUTES.xirrPortfolioCalculator,
  APP_ROUTES.twrCalculator,
  APP_ROUTES.cookies,
  APP_ROUTES.demo,
  APP_ROUTES.portfolioCsvImport,
  APP_ROUTES.legalNotice,
  APP_ROUTES.calculationMethod,
  APP_ROUTES.tools,
  APP_ROUTES.privacy,
  APP_ROUTES.subscriptionTerms,
  APP_ROUTES.assuranceVieTracking,
  APP_ROUTES.ctoTracking,
  APP_ROUTES.wealthTracking,
  APP_ROUTES.manualWealthTracking,
  APP_ROUTES.noBankConnectionWealthTracking,
  APP_ROUTES.peaTracking,
  APP_ROUTES.capitalGainsTracking,
  APP_ROUTES.stockPortfolioTracking,
  APP_ROUTES.support,
  APP_ROUTES.wealthDashboard,
  APP_ROUTES.terms,
]);

const SESSION_INDEPENDENT_PATHS: ReadonlySet<string> = new Set([
  APP_ROUTES.authError,
  APP_ROUTES.publicHeaderSession,
  '/api/billing/checkout',
  '/api/billing/portal',
  '/api/billing/webhook',
  APP_ROUTES.billingWithdrawal,
  APP_ROUTES.billingWithdrawalReceipt,
  '/api/cron/billing-withdrawals',
  '/api/cron/legal-acceptance-purge',
  '/api/cron/portfolio-import-cleanup',
  '/api/cron/session-cleanup',
  '/api/health/live',
  '/api/health/ready',
  '/api/observability/valuation-client-slow',
  '/icon.svg',
  '/manifest.webmanifest',
  '/opengraph-image.png',
]);

function isSessionIndependentPath(pathname: string) {
  return (
    PUBLIC_DOCUMENT_PATHS.has(pathname) ||
    SESSION_INDEPENDENT_PATHS.has(pathname)
  );
}

function isProtectedPath(pathname: string) {
  return (
    pathname === APP_ROUTES.dashboard ||
    pathname.startsWith(`${APP_ROUTES.dashboard}/`) ||
    pathname === APP_ROUTES.accounts ||
    pathname.startsWith(`${APP_ROUTES.accounts}/`) ||
    pathname === APP_ROUTES.settings ||
    pathname.startsWith(`${APP_ROUTES.settings}/`) ||
    pathname === APP_ROUTES.checkoutPlan ||
    pathname === APP_ROUTES.admin ||
    pathname.startsWith(`${APP_ROUTES.admin}/`)
  );
}

const authProxy = auth((request) => {
  const pathname = request.nextUrl.pathname;
  const isLoggedIn = Boolean(request.auth?.user);

  if (isProtectedPath(pathname) && !isLoggedIn) {
    return withContentSecurityPolicy(
      NextResponse.redirect(new URL(APP_ROUTES.home, request.nextUrl)),
    );
  }

  return nextWithContentSecurityPolicy(request);
});

// Apply host validation and rate limiting before choosing whether an explicitly
// classified route can bypass Auth.js. All unclassified paths remain fail-closed
// behind the authenticated proxy wrapper.
export async function proxy(request: NextRequest, event: NextFetchEvent) {
  const hostResponse = enforceAllowedHost(request);

  if (hostResponse) {
    return hostResponse;
  }

  const rateLimitResponse = await enforceProxyRateLimits(request);

  if (rateLimitResponse) {
    return rateLimitResponse;
  }

  if (isSessionIndependentPath(request.nextUrl.pathname)) {
    return nextWithContentSecurityPolicy(request);
  }

  return authProxy(request, event as never);
}

function enforceAllowedHost(request: NextRequest) {
  const allowedHosts = getConfiguredAllowedHosts(process.env.APP_ALLOWED_HOSTS);

  if (!allowedHosts.size) {
    if (isHostAllowlistRequired()) {
      return withContentSecurityPolicy(
        new NextResponse('Host allowlist is not configured.', {
          status: HOST_ALLOWLIST_CONFIGURATION_ERROR_STATUS,
        }),
      );
    }

    return null;
  }

  const requestHost = getRequestHost(request);

  if (requestHost && allowedHosts.has(requestHost)) {
    return null;
  }

  return withContentSecurityPolicy(
    new NextResponse('Misdirected request.', {
      status: HOST_MISMATCH_STATUS,
    }),
  );
}

function isHostAllowlistRequired() {
  return (
    process.env.NODE_ENV === 'production' ||
    process.env.VERCEL_ENV === 'production'
  );
}

function getConfiguredAllowedHosts(rawHosts?: string) {
  return new Set(
    (rawHosts ?? '')
      .split(',')
      .map((host) => host.trim().toLowerCase())
      .filter(Boolean),
  );
}

function getRequestHost(request: NextRequest) {
  return (
    getFirstForwardedHeaderValue(request.headers.get('x-forwarded-host')) ??
    getFirstForwardedHeaderValue(request.headers.get('host')) ??
    request.nextUrl.host.toLowerCase()
  );
}

function getFirstForwardedHeaderValue(value: string | null) {
  return value?.split(',')[0]?.trim().toLowerCase() || null;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml).*)',
  ],
};

async function enforceProxyRateLimits(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  if (isHealthPath(pathname)) {
    return null;
  }

  const actor = getClientIp(request);
  const globalResult = await enforceRateLimit({
    actor,
    actorType: 'ip',
    policyName: RATE_LIMIT_POLICY_NAMES.globalRequest,
  });

  if (!globalResult.ok) {
    return createProxyRateLimitResponse(request, globalResult);
  }

  const routePolicyName = getRouteRateLimitPolicy(pathname);

  if (!routePolicyName) {
    return null;
  }

  const routeResult = await enforceRateLimit({
    actor,
    actorType: 'ip',
    policyName: routePolicyName,
    route: pathname,
  });

  return routeResult.ok
    ? null
    : createProxyRateLimitResponse(request, routeResult);
}

function isHealthPath(pathname: string) {
  return pathname === '/api/health/live' || pathname === '/api/health/ready';
}

function getRouteRateLimitPolicy(pathname: string) {
  if (pathname.startsWith('/api/auth/callback/')) {
    return RATE_LIMIT_POLICY_NAMES.authCallback;
  }

  if (pathname === '/api/auth/signin' || pathname === '/api/auth/signout') {
    return RATE_LIMIT_POLICY_NAMES.authSignin;
  }

  if (pathname.startsWith('/api/auth/')) {
    return RATE_LIMIT_POLICY_NAMES.authRead;
  }

  if (
    pathname === '/api/cron/billing-withdrawals' ||
    pathname === '/api/cron/portfolio-import-cleanup' ||
    pathname === '/api/cron/legal-acceptance-purge' ||
    pathname === '/api/cron/session-cleanup'
  ) {
    return RATE_LIMIT_POLICY_NAMES.cronEndpoint;
  }

  if (
    pathname === APP_ROUTES.accountDeletionReauthCallback ||
    pathname === APP_ROUTES.adminSensitiveAuthCallback
  ) {
    return RATE_LIMIT_POLICY_NAMES.sensitiveMutation;
  }

  return null;
}

function createProxyRateLimitResponse(
  request: NextRequest,
  result: Exclude<RateLimitResult, { ok: true }>,
) {
  if (prefersHtmlRateLimitResponse(request)) {
    return withContentSecurityPolicy(createRateLimitPageResponse(result));
  }

  return createRateLimitResponse(result);
}

function prefersHtmlRateLimitResponse(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  if (pathname.startsWith('/api/')) {
    return false;
  }

  const accept = request.headers.get('accept') ?? '';

  return accept.includes('text/html') || accept === '';
}
