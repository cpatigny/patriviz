/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const requireCurrentProfileMock = jest.fn();
const enforceRateLimitMock = jest.fn();
const resumeBillingSubscriptionForProfileMock = jest.fn();

jest.mock('@/lib/auth/profile-runtime', () => ({
  requireCurrentProfile: requireCurrentProfileMock,
}));

jest.mock('@/lib/rate-limit/limiter', () => ({
  enforceRateLimit: enforceRateLimitMock,
}));

jest.mock('@/lib/billing/subscription-resume', () => ({
  resumeBillingSubscriptionForProfile: resumeBillingSubscriptionForProfileMock,
}));

describe('billing subscription resume route', () => {
  beforeEach(() => {
    requireCurrentProfileMock.mockReset();
    enforceRateLimitMock.mockReset();
    resumeBillingSubscriptionForProfileMock.mockReset();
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
  });

  it('rejects cross-origin requests before mutating Stripe', async () => {
    const { POST } = await import('./route');

    const response = await POST(
      new Request('https://patriviz.test/api/billing/subscription/resume', {
        headers: {
          host: 'patriviz.test',
          origin: 'https://evil.test',
        },
        method: 'POST',
      }),
    );

    expect(response.status).toBe(403);
    expect(resumeBillingSubscriptionForProfileMock).not.toHaveBeenCalled();
  });

  it('returns success when the scheduled cancellation is removed', async () => {
    resumeBillingSubscriptionForProfileMock.mockResolvedValue({
      ok: true,
    } as never);
    const { POST } = await import('./route');

    const response = await POST(createRequest());

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ ok: true });
    expect(resumeBillingSubscriptionForProfileMock).toHaveBeenCalledWith(
      'profile-1',
    );
  });

  it('returns a conflict when no cancellation is scheduled', async () => {
    resumeBillingSubscriptionForProfileMock.mockResolvedValue({
      code: 'not-scheduled',
      ok: false,
    } as never);
    const { POST } = await import('./route');

    const response = await POST(createRequest());

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toEqual({
      message: 'Aucune annulation n’est programmée pour cet abonnement.',
    });
  });
});

function createRequest() {
  return new Request('https://patriviz.test/api/billing/subscription/resume', {
    headers: {
      host: 'patriviz.test',
      origin: 'https://patriviz.test',
    },
    method: 'POST',
  });
}
