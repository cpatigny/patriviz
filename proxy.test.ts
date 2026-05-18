/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

type ProxyRequest = {
  auth?: { user?: { email?: string | null } | null } | null;
  nextUrl: URL;
};

const authWrapperMock =
  jest.fn<
    (request: ProxyRequest) => Response | Promise<Response | void> | void
  >();

jest.mock('@/auth', () => ({
  auth: (
    handler: (
      request: ProxyRequest,
    ) => Response | Promise<Response | void> | void,
  ) => {
    authWrapperMock.mockImplementation(handler);

    return handler;
  },
}));

async function runProxy(request: ProxyRequest) {
  const { proxy } = await import('./proxy');

  return (await proxy(request as never, {} as never)) as Response;
}

describe('proxy', () => {
  beforeEach(() => {
    authWrapperMock.mockReset();
  });

  it('redirects signed-in users away from the public entry page', async () => {
    const response = await runProxy({
      auth: { user: { email: 'owner@example.com' } },
      nextUrl: new URL('https://patriviz.test/'),
    });

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe(
      'https://patriviz.test/dashboard',
    );
  });

  it('redirects anonymous users away from protected routes', async () => {
    const response = await runProxy({
      auth: null,
      nextUrl: new URL('https://patriviz.test/accounts/account-1'),
    });

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe('https://patriviz.test/');
  });

  it('redirects anonymous users away from settings', async () => {
    const response = await runProxy({
      auth: null,
      nextUrl: new URL('https://patriviz.test/settings'),
    });

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe('https://patriviz.test/');
  });

  it('allows public anonymous routes through unchanged', async () => {
    const response = await runProxy({
      auth: null,
      nextUrl: new URL('https://patriviz.test/auth/error'),
    });

    expect(response.status).toBe(200);
  });

  it('allows signed-in users through protected top-level routes', async () => {
    const response = await runProxy({
      auth: { user: { email: 'owner@example.com' } },
      nextUrl: new URL('https://patriviz.test/settings'),
    });

    expect(response.status).toBe(200);
  });

  it('sets a nonce-backed content security policy on rendered responses', async () => {
    const response = await runProxy({
      auth: { user: { email: 'owner@example.com' } },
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
});
