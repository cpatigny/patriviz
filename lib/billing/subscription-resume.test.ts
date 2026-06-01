/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { BillingSubscriptionStatus } from '@/lib/generated/prisma/client';

const findBillingSubscriptionByProfileIdMock = jest.fn();
const getStripeClientMock = jest.fn();
const syncBillingSubscriptionFromStripeSubscriptionMock = jest.fn();

jest.mock('./billing-repository', () => ({
  findBillingSubscriptionByProfileId: findBillingSubscriptionByProfileIdMock,
}));

jest.mock('./stripe', () => ({
  getStripeClient: getStripeClientMock,
}));

jest.mock('./stripe-sync', () => ({
  syncBillingSubscriptionFromStripeSubscription:
    syncBillingSubscriptionFromStripeSubscriptionMock,
}));

describe('subscription resume', () => {
  const stripeMock = {
    subscriptions: {
      update: jest.fn(),
    },
  };

  beforeEach(() => {
    findBillingSubscriptionByProfileIdMock.mockReset();
    getStripeClientMock.mockReset();
    syncBillingSubscriptionFromStripeSubscriptionMock.mockReset();
    stripeMock.subscriptions.update.mockReset();
    getStripeClientMock.mockReturnValue(stripeMock);
  });

  it('removes cancel-at-period-end in Stripe and syncs the local row', async () => {
    const stripeSubscription = { id: 'sub_123' };
    findBillingSubscriptionByProfileIdMock.mockResolvedValue(
      createSubscription() as never,
    );
    stripeMock.subscriptions.update.mockResolvedValue(
      stripeSubscription as never,
    );
    const { resumeBillingSubscriptionForProfile } =
      await import('./subscription-resume');

    await expect(
      resumeBillingSubscriptionForProfile('profile-1'),
    ).resolves.toEqual({ ok: true });

    expect(stripeMock.subscriptions.update).toHaveBeenCalledWith('sub_123', {
      cancel_at_period_end: false,
    });
    expect(
      syncBillingSubscriptionFromStripeSubscriptionMock,
    ).toHaveBeenCalledWith(stripeSubscription, 'profile-1');
  });

  it('rejects subscriptions that are not scheduled for cancellation', async () => {
    findBillingSubscriptionByProfileIdMock.mockResolvedValue(
      createSubscription({ cancelAtPeriodEnd: false }) as never,
    );
    const { resumeBillingSubscriptionForProfile } =
      await import('./subscription-resume');

    await expect(
      resumeBillingSubscriptionForProfile('profile-1'),
    ).resolves.toEqual({ code: 'not-scheduled', ok: false });
    expect(stripeMock.subscriptions.update).not.toHaveBeenCalled();
  });
});

function createSubscription(
  input: Partial<{
    cancelAtPeriodEnd: boolean;
    stripeSubscriptionId: string | null;
    subscriptionStatus: BillingSubscriptionStatus;
  }> = {},
) {
  return {
    cancelAtPeriodEnd: true,
    stripeSubscriptionId: 'sub_123',
    subscriptionStatus: BillingSubscriptionStatus.ACTIVE,
    ...input,
  };
}
