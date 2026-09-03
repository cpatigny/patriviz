/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { NextRequest } from 'next/server';

import type { AuthenticatedAppUser } from '@/lib/auth/app-shell-runtime';
import { BILLING_PLANS } from '@/lib/billing/billing-plans';
import { USER_ROLES } from '@/lib/constants/auth';
import type { enforceRateLimit as enforceRateLimitType } from '@/lib/rate-limit/limiter';
import { RATE_LIMIT_POLICY_NAMES } from '@/lib/rate-limit/policies';

const mockGetOptionalAuthenticatedAppUser =
  jest.fn<() => Promise<AuthenticatedAppUser | null>>();
const mockEnforceRateLimit = jest.fn<typeof enforceRateLimitType>();
const mockCaptureServerError = jest.fn();

jest.mock('@/lib/auth/app-shell-runtime', () => ({
  getOptionalAuthenticatedAppUser: mockGetOptionalAuthenticatedAppUser,
}));

jest.mock('@/lib/rate-limit/limiter', () => ({
  enforceRateLimit: mockEnforceRateLimit,
}));

jest.mock('@/lib/observability/server-error-tracking', () => ({
  captureServerError: mockCaptureServerError,
}));

describe('public header session route', () => {
  beforeEach(() => {
    mockEnforceRateLimit.mockReset();
    mockEnforceRateLimit.mockResolvedValue({
      actorHash: 'actor-hash',
      limit: 600,
      ok: true,
      policyName: RATE_LIMIT_POLICY_NAMES.authRead,
      remaining: 599,
      resetAt: new Date('2026-09-03T12:10:00.000Z'),
    });
    mockGetOptionalAuthenticatedAppUser.mockReset();
    mockGetOptionalAuthenticatedAppUser.mockResolvedValue(null);
    mockCaptureServerError.mockReset();
  });

  it('returns only the anonymous discriminator with private cache policy', async () => {
    const { GET } = await import('./route');

    const response = await GET(createRequest());

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ authenticated: false });
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(response.headers.get('Vary')).toBe('Cookie');
    expect(mockEnforceRateLimit).toHaveBeenCalledWith({
      actor: '203.0.113.10',
      actorType: 'ip',
      policyName: RATE_LIMIT_POLICY_NAMES.authRead,
      route: '/api/public-header-session',
    });
  });

  it('returns the minimal presentation DTO for an authenticated user', async () => {
    mockGetOptionalAuthenticatedAppUser.mockResolvedValue({
      billingPlan: BILLING_PLANS.pro,
      email: 'owner@example.com',
      globalLegalAcceptanceMode: 'update',
      id: 'user-1',
      isAdmin: true,
      name: 'Owner',
      profileId: 'profile-1',
      requiresGlobalLegalAcceptance: true,
      requiresSubscriptionLegalAcceptance: true,
      role: USER_ROLES.owner,
      subscriptionLegalAcceptanceMode: 'update',
    });
    const { GET } = await import('./route');

    const response = await GET(createRequest());

    await expect(response.json()).resolves.toEqual({
      authenticated: true,
      billingPlan: BILLING_PLANS.pro,
      email: 'owner@example.com',
      isAdmin: true,
      name: 'Owner',
      role: USER_ROLES.owner,
    });
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(response.headers.get('Vary')).toBe('Cookie');
  });

  it('rate limits before resolving any session and keeps rejection private', async () => {
    mockEnforceRateLimit.mockResolvedValue({
      actorHash: 'actor-hash',
      limit: 600,
      ok: false,
      policyName: RATE_LIMIT_POLICY_NAMES.authRead,
      reason: 'limited',
      remaining: 0,
      resetAt: new Date('2026-09-03T12:10:00.000Z'),
      retryAfterSeconds: 60,
    });
    const { GET } = await import('./route');

    const response = await GET(createRequest());

    expect(response.status).toBe(429);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(response.headers.get('Vary')).toBe('Cookie');
    expect(mockGetOptionalAuthenticatedAppUser).not.toHaveBeenCalled();
  });

  it('keeps session lookup failures private and reports them to Sentry', async () => {
    const error = new Error('database unavailable');
    mockGetOptionalAuthenticatedAppUser.mockRejectedValue(error);
    const { GET } = await import('./route');

    const response = await GET(createRequest());

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toEqual({ authenticated: false });
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(response.headers.get('Vary')).toBe('Cookie');
    expect(mockCaptureServerError).toHaveBeenCalledWith(error, {
      event: 'public_header.session_lookup_failed',
      operation: 'resolvePublicHeaderSession',
      route: '/api/public-header-session',
    });
  });
});

function createRequest() {
  return new NextRequest('https://patriviz.test/api/public-header-session', {
    headers: {
      host: 'patriviz.test',
      'x-forwarded-for': '203.0.113.10',
    },
  });
}
