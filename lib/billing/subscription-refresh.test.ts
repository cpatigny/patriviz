/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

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

describe('subscription refresh', () => {
  const stripeMock = {
    subscriptions: {
      retrieve: jest.fn(),
    },
  };

  beforeEach(() => {
    findBillingSubscriptionByProfileIdMock.mockReset();
    getStripeClientMock.mockReset();
    syncBillingSubscriptionFromStripeSubscriptionMock.mockReset();
    stripeMock.subscriptions.retrieve.mockReset();
    getStripeClientMock.mockReturnValue(stripeMock);
  });

  it('fetches Stripe and syncs the local billing row when a subscription id exists', async () => {
    const stripeSubscription = { id: 'sub_123' };
    findBillingSubscriptionByProfileIdMock.mockResolvedValue({
      stripeSubscriptionId: 'sub_123',
    } as never);
    stripeMock.subscriptions.retrieve.mockResolvedValue(
      stripeSubscription as never,
    );
    const { refreshBillingSubscriptionFromStripeForProfile } =
      await import('./subscription-refresh');

    await expect(
      refreshBillingSubscriptionFromStripeForProfile('profile-1'),
    ).resolves.toBe(true);

    expect(stripeMock.subscriptions.retrieve).toHaveBeenCalledWith('sub_123');
    expect(
      syncBillingSubscriptionFromStripeSubscriptionMock,
    ).toHaveBeenCalledWith(stripeSubscription, 'profile-1');
  });

  it('skips Stripe when no local subscription id exists', async () => {
    findBillingSubscriptionByProfileIdMock.mockResolvedValue(null as never);
    const { refreshBillingSubscriptionFromStripeForProfile } =
      await import('./subscription-refresh');

    await expect(
      refreshBillingSubscriptionFromStripeForProfile('profile-1'),
    ).resolves.toBe(false);

    expect(stripeMock.subscriptions.retrieve).not.toHaveBeenCalled();
  });
});
