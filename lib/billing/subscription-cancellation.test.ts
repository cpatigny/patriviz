/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import {
  BillingPlan,
  BillingSubscriptionStatus,
} from '@/lib/generated/prisma/client';

jest.mock('server-only', () => ({}));

const findBillingSubscriptionByProfileIdMock =
  jest.fn<(profileId: string) => Promise<unknown>>();
const upsertBillingSubscriptionMock =
  jest.fn<(input: unknown) => Promise<unknown>>();
const stripeSubscriptionCancelMock =
  jest.fn<(subscriptionId: string) => Promise<unknown>>();

jest.mock('./billing-repository', () => ({
  findBillingSubscriptionByProfileId: findBillingSubscriptionByProfileIdMock,
  upsertBillingSubscription: upsertBillingSubscriptionMock,
}));

jest.mock('./stripe', () => ({
  getStripeClient: () => ({
    subscriptions: {
      cancel: stripeSubscriptionCancelMock,
    },
  }),
}));

describe('cancelBillingSubscriptionForProfile', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    stripeSubscriptionCancelMock.mockResolvedValue({
      items: {
        data: [{ current_period_end: 1_777_593_600 }],
      },
    });
    upsertBillingSubscriptionMock.mockResolvedValue({});
  });

  it('treats missing local subscriptions as a successful no-op', async () => {
    findBillingSubscriptionByProfileIdMock.mockResolvedValue(null);
    const { cancelBillingSubscriptionForProfile } =
      await import('./subscription-cancellation');

    await expect(
      cancelBillingSubscriptionForProfile('profile-1'),
    ).resolves.toEqual({
      canceled: false,
      ok: true,
    });
    expect(stripeSubscriptionCancelMock).not.toHaveBeenCalled();
    expect(upsertBillingSubscriptionMock).not.toHaveBeenCalled();
  });

  it('cancels Stripe and removes paid local access immediately', async () => {
    findBillingSubscriptionByProfileIdMock.mockResolvedValue({
      cancelAtPeriodEnd: false,
      currentPeriodEnd: null,
      lastStripeSyncAt: null,
      plan: BillingPlan.PRO,
      priceId: 'price_pro',
      profileId: 'profile-1',
      stripeCustomerId: 'cus_123',
      stripeSubscriptionId: 'sub_123',
      subscriptionStatus: BillingSubscriptionStatus.ACTIVE,
    });
    const { cancelBillingSubscriptionForProfile } =
      await import('./subscription-cancellation');

    await expect(
      cancelBillingSubscriptionForProfile('profile-1'),
    ).resolves.toEqual({
      canceled: true,
      ok: true,
    });
    expect(stripeSubscriptionCancelMock).toHaveBeenCalledWith('sub_123');
    expect(upsertBillingSubscriptionMock).toHaveBeenCalledWith({
      cancelAtPeriodEnd: false,
      currentPeriodEnd: new Date('2026-05-01T00:00:00.000Z'),
      lastStripeSyncAt: expect.any(Date),
      plan: BillingPlan.FREE,
      priceId: 'price_pro',
      profileId: 'profile-1',
      stripeCustomerId: 'cus_123',
      stripeSubscriptionId: 'sub_123',
      subscriptionStatus: BillingSubscriptionStatus.CANCELED,
    });
  });

  it('reports cancellation failures without updating local access', async () => {
    findBillingSubscriptionByProfileIdMock.mockResolvedValue({
      priceId: 'price_pro',
      profileId: 'profile-1',
      stripeCustomerId: 'cus_123',
      stripeSubscriptionId: 'sub_123',
    });
    stripeSubscriptionCancelMock.mockRejectedValue(new Error('stripe failed'));
    const { cancelBillingSubscriptionForProfile } =
      await import('./subscription-cancellation');

    await expect(
      cancelBillingSubscriptionForProfile('profile-1'),
    ).resolves.toEqual({ ok: false });
    expect(upsertBillingSubscriptionMock).not.toHaveBeenCalled();
  });
});
