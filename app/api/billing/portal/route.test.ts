/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const requireCurrentProfileMock = jest.fn();
const enforceRateLimitMock = jest.fn();
const findBillingSubscriptionByProfileIdMock = jest.fn();
const findCurrentLegalAcceptanceMock = jest.fn();
const getStripeClientMock = jest.fn();

jest.mock('@/lib/auth/profile-runtime', () => ({
  requireCurrentProfile: requireCurrentProfileMock,
}));

jest.mock('@/lib/rate-limit/limiter', () => ({
  enforceRateLimit: enforceRateLimitMock,
}));

jest.mock('@/lib/billing/billing-repository', () => ({
  findBillingSubscriptionByProfileId: findBillingSubscriptionByProfileIdMock,
}));

jest.mock('@/lib/billing/stripe', () => ({
  getStripeClient: getStripeClientMock,
}));

jest.mock('@/lib/legal/legal-acceptance-repository', () => ({
  findCurrentLegalAcceptance: findCurrentLegalAcceptanceMock,
}));

jest.mock('@/lib/config/server-env', () => ({
  getServerEnv: () => ({
    LEGAL_AUDIT_SECRET: 'test-legal-audit-secret-with-enough-length',
    STRIPE_ESSENTIAL_ANNUAL_PRICE_ID: 'price_essential_annual',
    STRIPE_ESSENTIAL_PRICE_ID: 'price_essential',
    STRIPE_PRO_ANNUAL_PRICE_ID: 'price_pro_annual',
    STRIPE_PRO_PRICE_ID: 'price_pro',
  }),
}));

describe('billing portal route', () => {
  const stripeMock = {
    billingPortal: {
      sessions: {
        create: jest.fn(),
      },
    },
  };

  beforeEach(() => {
    process.env.PATRIVIZ_LEGACY_BILLING_ENABLED = 'true';
    requireCurrentProfileMock.mockReset();
    enforceRateLimitMock.mockReset();
    findBillingSubscriptionByProfileIdMock.mockReset();
    findCurrentLegalAcceptanceMock.mockReset();
    getStripeClientMock.mockReset();
    stripeMock.billingPortal.sessions.create.mockReset();
    requireCurrentProfileMock.mockResolvedValue({
      profile: { id: 'profile-1' },
      userId: 'user-1',
    } as never);
    enforceRateLimitMock.mockResolvedValue({
      actorHash: 'actor-hash',
      limit: 10,
      ok: true,
      policyName: 'BILLING_MUTATION',
      remaining: 9,
      resetAt: new Date('2026-01-01T00:00:00.000Z'),
    } as never);
    getStripeClientMock.mockReturnValue(stripeMock);
    findCurrentLegalAcceptanceMock.mockResolvedValue({
      acceptedAt: new Date('2026-01-01T00:00:00.000Z'),
    } as never);
  });

  it('refuses new portal sessions in private mode before touching Stripe', async () => {
    delete process.env.PATRIVIZ_LEGACY_BILLING_ENABLED;
    const { POST } = await import('./route');
    const response = await POST(
      new Request('https://patriviz.test/api/billing/portal', {
        method: 'POST',
      }),
    );
    expect(response.status).toBe(410);
    expect(getStripeClientMock).not.toHaveBeenCalled();
  });

  it('rejects cross-origin requests before opening Stripe', async () => {
    const { POST } = await import('./route');

    const response = await POST(
      new Request('https://patriviz.test/api/billing/portal', {
        headers: {
          host: 'patriviz.test',
          origin: 'https://evil.test',
        },
        method: 'POST',
      }),
    );

    expect(response.status).toBe(403);
    expect(stripeMock.billingPortal.sessions.create).not.toHaveBeenCalled();
  });

  it('returns 404 when no Stripe customer is linked yet', async () => {
    findBillingSubscriptionByProfileIdMock.mockResolvedValue(null as never);
    const { POST } = await import('./route');

    const response = await POST(createRequest());

    expect(response.status).toBe(404);
    expect(stripeMock.billingPortal.sessions.create).not.toHaveBeenCalled();
  });

  it('creates a Stripe Customer Portal session for the linked customer', async () => {
    findBillingSubscriptionByProfileIdMock.mockResolvedValue({
      stripeCustomerId: 'cus_123',
      subscriptionStatus: 'ACTIVE',
    } as never);
    stripeMock.billingPortal.sessions.create.mockResolvedValue({
      url: 'https://billing.stripe.test/session',
    } as never);
    const { POST } = await import('./route');

    const response = await POST(createRequest());

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      url: 'https://billing.stripe.test/session',
    });
    expect(stripeMock.billingPortal.sessions.create).toHaveBeenCalledWith({
      customer: 'cus_123',
      return_url: 'https://patriviz.test/settings/billing',
    });
  });

  it('deep-links subscribed customers to the plan update flow', async () => {
    findBillingSubscriptionByProfileIdMock.mockResolvedValue({
      stripeCustomerId: 'cus_123',
      stripeSubscriptionId: 'sub_123',
      subscriptionStatus: 'ACTIVE',
    } as never);
    stripeMock.billingPortal.sessions.create.mockResolvedValue({
      url: 'https://billing.stripe.test/update',
    } as never);
    const { POST } = await import('./route');

    const response = await POST(createRequest({ plan: 'PRO' }));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      url: 'https://billing.stripe.test/update',
    });
    expect(stripeMock.billingPortal.sessions.create).toHaveBeenCalledWith({
      customer: 'cus_123',
      flow_data: {
        after_completion: {
          redirect: {
            return_url: 'https://patriviz.test/settings/billing',
          },
          type: 'redirect',
        },
        subscription_update: {
          subscription: 'sub_123',
        },
        type: 'subscription_update',
      },
      return_url: 'https://patriviz.test/settings/billing',
    });
  });

  it('requires current subscription terms before opening Portal for a trial', async () => {
    findBillingSubscriptionByProfileIdMock.mockResolvedValue({
      stripeCustomerId: 'cus_123',
      subscriptionStatus: 'TRIALING',
    } as never);
    findCurrentLegalAcceptanceMock.mockResolvedValue(null as never);
    const { POST } = await import('./route');

    const response = await POST(createRequest());

    expect(response.status).toBe(403);
    expect(stripeMock.billingPortal.sessions.create).not.toHaveBeenCalled();
  });
});

function createRequest(body?: Record<string, unknown>) {
  return new Request('https://patriviz.test/api/billing/portal', {
    ...(body ? { body: JSON.stringify(body) } : {}),
    headers: {
      ...(body ? { 'content-type': 'application/json' } : {}),
      host: 'patriviz.test',
      origin: 'https://patriviz.test',
    },
    method: 'POST',
  });
}
