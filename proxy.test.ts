/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { RATE_LIMIT_POLICY_NAMES } from './lib/rate-limit/policies';

type ProxyRequest = {
  auth?: { user?: { email?: string | null } | null } | null;
  headers: Headers;
  nextUrl: URL;
};

const mockEnforceRateLimit = jest.fn();
let mockAuthHandler:
  | ((request: ProxyRequest) => Response | Promise<Response | void> | void)
  | undefined;
const mockAuthProxy = jest.fn<
  (
    request: ProxyRequest,
    event?: unknown,
  ) => Response | Promise<Response | void> | void
>((request) => mockAuthHandler?.(request));

const PUBLIC_DOCUMENT_PATHS = [
  '/',
  '/privacy-policy',
  '/terms',
  '/demo',
  '/demo/comptes',
  '/demo/comptes/demo-pea',
] as const;

const SESSION_INDEPENDENT_HANDLER_PATHS = [
  '/api/billing/checkout',
  '/api/billing/portal',
  '/api/billing/webhook',
  '/api/billing/withdrawal',
  '/api/billing/withdrawal/receipt',
  '/api/cron/billing-withdrawals',
  '/api/cron/legal-acceptance-purge',
  '/api/cron/portfolio-import-cleanup',
  '/api/cron/session-cleanup',
  '/api/observability/valuation-client-slow',
  '/api/public-header-session',
] as const;

const PROTECTED_PATHS = [
  '/demo/unknown',
  '/demo/comptes/demo-pea/secret',
  '/demo-evil',
  '/outils',
  '/a-propos',
  '/calculateur-twr',
  '/support',
  '/future-unclassified-page',
  '/dashboard',
  '/dashboard/activity',
  '/accounts',
  '/accounts/account-1',
  '/settings',
  '/settings/billing',
  '/settings/export',
  '/checkout/plan',
  '/admin',
  '/admin/accounts',
] as const;

jest.mock('@/auth', () => ({
  auth: (
    handler: (
      request: ProxyRequest,
    ) => Response | Promise<Response | void> | void,
  ) => {
    mockAuthHandler = handler;

    return mockAuthProxy;
  },
}));

jest.mock('@/lib/rate-limit/limiter', () => ({
  enforceRateLimit: mockEnforceRateLimit,
}));

async function runProxy(request: ProxyRequest) {
  const { proxy } = await import('./proxy');

  return (await proxy(request as never, {} as never)) as Response;
}

describe('proxy', () => {
  beforeEach(() => {
    delete process.env.APP_ALLOWED_HOSTS;
    delete process.env.VERCEL_ENV;
    mockAuthProxy.mockClear();
    mockEnforceRateLimit.mockReset();
    mockEnforceRateLimit.mockResolvedValue({
      actorHash: 'actor-hash',
      limit: 3_000,
      ok: true,
      policyName: RATE_LIMIT_POLICY_NAMES.globalRequest,
      remaining: 2_999,
      resetAt: new Date('2026-01-01T00:05:00.000Z'),
    } as never);
  });

  it('rejects requests outside the configured host allowlist before auth work', async () => {
    process.env.APP_ALLOWED_HOSTS = 'patriviz.test,www.patriviz.test';

    const response = await runProxy({
      auth: null,
      headers: new Headers({
        host: 'evil.example',
        'x-forwarded-for': '203.0.113.10',
      }),
      nextUrl: new URL('https://evil.example/dashboard'),
    });

    expect(response.status).toBe(421);
    expect(mockEnforceRateLimit).not.toHaveBeenCalled();
    expect(mockAuthProxy).not.toHaveBeenCalled();
  });

  it('fails closed in production when no host allowlist is configured', async () => {
    process.env.VERCEL_ENV = 'production';

    const response = await runProxy({
      auth: null,
      headers: new Headers({
        host: 'patriviz.test',
        'x-forwarded-for': '203.0.113.10',
      }),
      nextUrl: new URL('https://patriviz.test/dashboard'),
    });

    expect(response.status).toBe(503);
    expect(mockEnforceRateLimit).not.toHaveBeenCalled();
    expect(mockAuthProxy).not.toHaveBeenCalled();
  });

  it('accepts requests for configured forwarded hosts', async () => {
    process.env.APP_ALLOWED_HOSTS = 'patriviz.test';

    const response = await runProxy({
      auth: null,
      headers: new Headers({
        host: 'internal.vercel.test',
        'x-forwarded-for': '203.0.113.10',
        'x-forwarded-host': 'patriviz.test',
      }),
      nextUrl: new URL('https://internal.vercel.test/dashboard'),
    });

    expect(response.status).toBe(307);
    expect(mockEnforceRateLimit).toHaveBeenCalled();
  });

  it('leaves the initial public entry response anonymous for signed-in browsers', async () => {
    const response = await runProxy({
      auth: { user: { email: 'owner@example.com' } },
      headers: new Headers({ 'x-forwarded-for': '203.0.113.10' }),
      nextUrl: new URL('https://patriviz.test/'),
    });

    expect(response.status).toBe(200);
    expect(response.headers.get('location')).toBeNull();
    expect(mockAuthProxy).not.toHaveBeenCalled();
  });

  it.each([null, { user: { email: 'owner@example.com' } }])(
    'returns 404 for retired subscription terms regardless of session %#',
    async (auth) => {
      const response = await runProxy({
        auth,
        headers: new Headers({ 'x-forwarded-for': '203.0.113.10' }),
        nextUrl: new URL('https://patriviz.test/subscription-terms'),
      });

      expect(response.status).toBe(404);
      expect(response.headers.get('set-cookie')).toBeNull();
      expect(response.headers.get('cache-control')).toContain('no-store');
      expect(mockAuthProxy).not.toHaveBeenCalled();
    },
  );

  it.each(PROTECTED_PATHS)(
    'redirects anonymous users away from protected path %s',
    async (pathname) => {
      const response = await runProxy({
        auth: null,
        headers: new Headers({ 'x-forwarded-for': '203.0.113.10' }),
        nextUrl: new URL(`https://patriviz.test${pathname}`),
      });

      expect(response.status).toBe(307);
      expect(response.headers.get('location')).toBe('https://patriviz.test/');
      expect(response.headers.get('cache-control')).toBe(
        'private, no-cache, no-store, max-age=0, must-revalidate',
      );
      expect(mockAuthProxy).toHaveBeenCalledTimes(1);
    },
  );

  it.each(PUBLIC_DOCUMENT_PATHS)(
    'bypasses Auth.js for the approved public document %s after global policies',
    async (pathname) => {
      const response = await runProxy({
        auth: { user: { email: 'owner@example.com' } },
        headers: new Headers({ 'x-forwarded-for': '203.0.113.10' }),
        nextUrl: new URL(`https://patriviz.test${pathname}`),
      });

      expect(response.status).toBe(200);
      expect(response.headers.get('set-cookie')).toBeNull();
      expect(response.headers.get('x-nonce')).toBeTruthy();
      expect(mockEnforceRateLimit).toHaveBeenCalledWith(
        expect.objectContaining({
          actor: '203.0.113.10',
          actorType: 'ip',
          policyName: RATE_LIMIT_POLICY_NAMES.globalRequest,
        }),
      );
      expect(mockAuthProxy).not.toHaveBeenCalled();

      if (pathname.startsWith('/api/cron/')) {
        expect(mockEnforceRateLimit).toHaveBeenCalledWith(
          expect.objectContaining({
            policyName: RATE_LIMIT_POLICY_NAMES.cronEndpoint,
            route: pathname,
          }),
        );
      }

      mockAuthProxy.mockClear();
      mockEnforceRateLimit.mockClear();
      process.env.APP_ALLOWED_HOSTS = 'patriviz.test';

      const rejectedHostResponse = await runProxy({
        auth: null,
        headers: new Headers({
          host: 'evil.example',
          'x-forwarded-for': '203.0.113.10',
        }),
        nextUrl: new URL(`https://evil.example${pathname}`),
      });

      expect(rejectedHostResponse.status).toBe(421);
      expect(mockEnforceRateLimit).not.toHaveBeenCalled();
      expect(mockAuthProxy).not.toHaveBeenCalled();
    },
  );

  it.each(SESSION_INDEPENDENT_HANDLER_PATHS)(
    'bypasses Auth.js for the explicitly classified handler %s',
    async (pathname) => {
      const response = await runProxy({
        auth: null,
        headers: new Headers({ 'x-forwarded-for': '203.0.113.10' }),
        nextUrl: new URL(`https://patriviz.test${pathname}`),
      });

      expect(response.status).toBe(200);
      expect(mockEnforceRateLimit).toHaveBeenCalledWith(
        expect.objectContaining({
          policyName: RATE_LIMIT_POLICY_NAMES.globalRequest,
        }),
      );
      expect(mockAuthProxy).not.toHaveBeenCalled();

      mockAuthProxy.mockClear();
      mockEnforceRateLimit.mockClear();
      process.env.APP_ALLOWED_HOSTS = 'patriviz.test';

      const rejectedHostResponse = await runProxy({
        auth: null,
        headers: new Headers({ host: 'evil.example' }),
        nextUrl: new URL(`https://evil.example${pathname}`),
      });

      expect(rejectedHostResponse.status).toBe(421);
      expect(mockEnforceRateLimit).not.toHaveBeenCalled();
      expect(mockAuthProxy).not.toHaveBeenCalled();
    },
  );

  it.each(['/icon.svg', '/manifest.webmanifest', '/opengraph-image.png'])(
    'bypasses Auth.js for static metadata %s without weakening global policies',
    async (pathname) => {
      const response = await runProxy({
        auth: null,
        headers: new Headers({ 'x-forwarded-for': '203.0.113.10' }),
        nextUrl: new URL(`https://patriviz.test${pathname}`),
      });

      expect(response.status).toBe(200);
      expect(response.headers.get('set-cookie')).toBeNull();
      expect(mockEnforceRateLimit).toHaveBeenCalledWith(
        expect.objectContaining({
          policyName: RATE_LIMIT_POLICY_NAMES.globalRequest,
        }),
      );
      expect(mockAuthProxy).not.toHaveBeenCalled();

      mockAuthProxy.mockClear();
      mockEnforceRateLimit.mockClear();
      process.env.APP_ALLOWED_HOSTS = 'patriviz.test';

      const rejectedHostResponse = await runProxy({
        auth: null,
        headers: new Headers({ host: 'evil.example' }),
        nextUrl: new URL(`https://evil.example${pathname}`),
      });

      expect(rejectedHostResponse.status).toBe(421);
      expect(mockEnforceRateLimit).not.toHaveBeenCalled();
      expect(mockAuthProxy).not.toHaveBeenCalled();
    },
  );

  it('keeps unknown future paths fail-closed behind Auth.js', async () => {
    const response = await runProxy({
      auth: null,
      headers: new Headers({ 'x-forwarded-for': '203.0.113.10' }),
      nextUrl: new URL('https://patriviz.test/future-unclassified-page'),
    });

    expect(response.status).toBe(307);
    expect(response.headers.get('cache-control') ?? '').not.toContain('public');
    expect(mockAuthProxy).toHaveBeenCalledTimes(1);
  });

  it('allows public anonymous routes through unchanged', async () => {
    const response = await runProxy({
      auth: null,
      headers: new Headers({ 'x-forwarded-for': '203.0.113.10' }),
      nextUrl: new URL('https://patriviz.test/auth/error'),
    });

    expect(response.status).toBe(200);
    expect(mockAuthProxy).not.toHaveBeenCalled();
  });

  it('allows signed-in users through protected top-level routes', async () => {
    const response = await runProxy({
      auth: { user: { email: 'owner@example.com' } },
      headers: new Headers({ 'x-forwarded-for': '203.0.113.10' }),
      nextUrl: new URL('https://patriviz.test/settings'),
    });

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe(
      'private, no-cache, no-store, max-age=0, must-revalidate',
    );
    expect(response.headers.get('vary')).toContain('Cookie');
    expect(
      response.headers.get('x-middleware-request-x-patriviz-private-page'),
    ).toBe('1');
    expect(mockAuthProxy).toHaveBeenCalledTimes(1);
  });

  it('sets a nonce-backed content security policy on rendered responses', async () => {
    const response = await runProxy({
      auth: { user: { email: 'owner@example.com' } },
      headers: new Headers({ 'x-forwarded-for': '203.0.113.10' }),
      nextUrl: new URL('https://patriviz.test/settings'),
    });

    const csp = response.headers.get('content-security-policy');

    expect(response.headers.get('x-nonce')).toBeTruthy();
    expect(csp).toContain("'strict-dynamic'");
    expect(csp).toContain("'nonce-");
    expect(csp).toContain("style-src 'self' 'unsafe-inline'");
    expect(csp).not.toContain("style-src 'self' 'nonce-");
    expect(csp).not.toContain("script-src 'self' 'unsafe-inline'");
  });

  it('exempts health probes from rate limiting', async () => {
    const response = await runProxy({
      auth: null,
      headers: new Headers({ 'x-forwarded-for': '203.0.113.10' }),
      nextUrl: new URL('https://patriviz.test/api/health/ready'),
    });

    expect(response.status).toBe(200);
    expect(mockEnforceRateLimit).not.toHaveBeenCalled();
    expect(mockAuthProxy).not.toHaveBeenCalled();
  });

  it('applies the global request budget without segmenting it by route', async () => {
    await runProxy({
      auth: { user: { email: 'owner@example.com' } },
      headers: new Headers({ 'x-forwarded-for': '203.0.113.10' }),
      nextUrl: new URL('https://patriviz.test/dashboard'),
    });

    expect(mockEnforceRateLimit).toHaveBeenCalledWith(
      expect.not.objectContaining({
        route: '/dashboard',
      }),
    );
    expect(mockEnforceRateLimit).toHaveBeenCalledWith(
      expect.objectContaining({
        actor: '203.0.113.10',
        actorType: 'ip',
        policyName: RATE_LIMIT_POLICY_NAMES.globalRequest,
      }),
    );
  });

  it('applies separate auth read, sign-in and callback policies', async () => {
    for (const pathname of [
      '/api/auth/session',
      '/api/auth/signin',
      '/api/auth/callback/google',
    ]) {
      await runProxy({
        auth: null,
        headers: new Headers({ 'x-forwarded-for': '203.0.113.10' }),
        nextUrl: new URL(`https://patriviz.test${pathname}`),
      });
    }

    expect(mockEnforceRateLimit).toHaveBeenCalledWith(
      expect.objectContaining({
        policyName: RATE_LIMIT_POLICY_NAMES.authRead,
        route: '/api/auth/session',
      }),
    );
    expect(mockEnforceRateLimit).toHaveBeenCalledWith(
      expect.objectContaining({
        policyName: RATE_LIMIT_POLICY_NAMES.authSignin,
        route: '/api/auth/signin',
      }),
    );
    expect(mockEnforceRateLimit).toHaveBeenCalledWith(
      expect.objectContaining({
        policyName: RATE_LIMIT_POLICY_NAMES.authCallback,
        route: '/api/auth/callback/google',
      }),
    );
  });

  it('returns 429 when the limiter rejects a request', async () => {
    mockEnforceRateLimit.mockResolvedValueOnce({
      actorHash: 'actor-hash',
      limit: 3_000,
      ok: false,
      policyName: RATE_LIMIT_POLICY_NAMES.globalRequest,
      reason: 'limited',
      remaining: 0,
      resetAt: new Date('2026-01-01T00:05:00.000Z'),
      retryAfterSeconds: 60,
    } as never);

    const response = await runProxy({
      auth: null,
      headers: new Headers({ 'x-forwarded-for': '203.0.113.10' }),
      nextUrl: new URL('https://patriviz.test/dashboard'),
    });

    expect(response.status).toBe(429);
    expect(response.headers.get('content-type')).toContain('text/html');
    expect(response.headers.get('retry-after')).toBe('60');
    expect(mockAuthProxy).not.toHaveBeenCalled();
  });

  it('keeps API rate-limit responses JSON', async () => {
    mockEnforceRateLimit.mockResolvedValueOnce({
      actorHash: 'actor-hash',
      limit: 3_000,
      ok: false,
      policyName: RATE_LIMIT_POLICY_NAMES.globalRequest,
      reason: 'limited',
      remaining: 0,
      resetAt: new Date('2026-01-01T00:05:00.000Z'),
      retryAfterSeconds: 60,
    } as never);

    const response = await runProxy({
      auth: null,
      headers: new Headers({ 'x-forwarded-for': '203.0.113.10' }),
      nextUrl: new URL('https://patriviz.test/api/auth/session'),
    });

    expect(response.status).toBe(429);
    expect(response.headers.get('content-type')).toContain('application/json');
    await expect(response.json()).resolves.toEqual({
      message: 'Trop de tentatives. Réessayez dans environ 1 minute.',
    });
  });
});
