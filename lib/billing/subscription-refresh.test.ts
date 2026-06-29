/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const findBillingSubscriptionByProfileIdMock = jest.fn();
const getStripeClientMock = jest.fn();
const syncBillingSubscriptionFromStripeSubscriptionMock = jest.fn();

jest.mock('@/lib/config/server-env', () => ({
  getServerEnv: () => ({
    STRIPE_ESSENTIAL_ANNUAL_PRICE_ID: 'price_essential_annual',
    STRIPE_ESSENTIAL_PRICE_ID: 'price_essential',
    STRIPE_PRO_ANNUAL_PRICE_ID: 'price_pro_annual',
    STRIPE_PRO_PRICE_ID: 'price_pro',
  }),
}));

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
    subscriptionSchedules: {
      retrieve: jest.fn(),
    },
    subscriptions: {
      list: jest.fn(),
      retrieve: jest.fn(),
    },
  };

  beforeEach(() => {
    findBillingSubscriptionByProfileIdMock.mockReset();
    getStripeClientMock.mockReset();
    syncBillingSubscriptionFromStripeSubscriptionMock.mockReset();
    stripeMock.subscriptionSchedules.retrieve.mockReset();
    stripeMock.subscriptions.list.mockReset();
    stripeMock.subscriptions.retrieve.mockReset();
    getStripeClientMock.mockReturnValue(stripeMock);
    stripeMock.subscriptions.list.mockResolvedValue({ data: [] } as never);
  });

  it('fetches Stripe and syncs the local billing row when a subscription id exists', async () => {
    const stripeSubscription = {
      id: 'sub_123',
      metadata: { profileId: 'profile-1' },
      schedule: null,
    };
    findBillingSubscriptionByProfileIdMock.mockResolvedValue({
      plan: 'PRO',
      priceId: 'price_pro',
      stripeSubscriptionId: 'sub_123',
    } as never);
    stripeMock.subscriptions.retrieve.mockResolvedValue(
      stripeSubscription as never,
    );
    const { refreshBillingSubscriptionFromStripeForProfile } =
      await import('./subscription-refresh');

    await expect(
      refreshBillingSubscriptionFromStripeForProfile('profile-1'),
    ).resolves.toEqual({
      refreshed: true,
      scheduledPlanChange: null,
    });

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
    ).resolves.toEqual({
      refreshed: false,
      scheduledPlanChange: null,
    });

    expect(stripeMock.subscriptions.retrieve).not.toHaveBeenCalled();
  });

  it('finds and syncs an open Stripe subscription when only the customer id is known locally', async () => {
    const stripeSubscription = {
      id: 'sub_123',
      metadata: { profileId: 'profile-1' },
      schedule: null,
      status: 'active',
    };
    findBillingSubscriptionByProfileIdMock.mockResolvedValue({
      plan: 'FREE',
      priceId: null,
      stripeCustomerId: 'cus_123',
      stripeSubscriptionId: null,
    } as never);
    stripeMock.subscriptions.list.mockResolvedValue({
      data: [stripeSubscription],
    } as never);
    const { refreshBillingSubscriptionFromStripeForProfile } =
      await import('./subscription-refresh');

    await expect(
      refreshBillingSubscriptionFromStripeForProfile('profile-1'),
    ).resolves.toEqual({
      refreshed: true,
      scheduledPlanChange: null,
    });

    expect(stripeMock.subscriptions.list).toHaveBeenCalledWith({
      customer: 'cus_123',
      limit: 10,
      status: 'all',
    });
    expect(stripeMock.subscriptions.retrieve).not.toHaveBeenCalled();
    expect(
      syncBillingSubscriptionFromStripeSubscriptionMock,
    ).toHaveBeenCalledWith(stripeSubscription, 'profile-1');
  });

  it('does not sync a customer subscription owned by another profile', async () => {
    findBillingSubscriptionByProfileIdMock.mockResolvedValue({
      plan: 'FREE',
      priceId: null,
      stripeCustomerId: 'cus_123',
      stripeSubscriptionId: null,
    } as never);
    stripeMock.subscriptions.list.mockResolvedValue({
      data: [
        {
          id: 'sub_other',
          metadata: { profileId: 'profile-2' },
          schedule: null,
          status: 'active',
        },
      ],
    } as never);
    const { refreshBillingSubscriptionFromStripeForProfile } =
      await import('./subscription-refresh');

    await expect(
      refreshBillingSubscriptionFromStripeForProfile('profile-1'),
    ).resolves.toEqual({
      refreshed: false,
      scheduledPlanChange: null,
    });

    expect(
      syncBillingSubscriptionFromStripeSubscriptionMock,
    ).not.toHaveBeenCalled();
  });

  it('returns a scheduled downgrade exposed by Stripe subscription schedules', async () => {
    const stripeSubscription = {
      id: 'sub_123',
      schedule: 'sub_sched_123',
    };
    findBillingSubscriptionByProfileIdMock.mockResolvedValue({
      plan: 'PRO',
      priceId: 'price_pro',
      stripeSubscriptionId: 'sub_123',
    } as never);
    stripeMock.subscriptions.retrieve.mockResolvedValue(
      stripeSubscription as never,
    );
    stripeMock.subscriptionSchedules.retrieve.mockResolvedValue({
      current_phase: {
        end_date: 1_782_777_600,
        start_date: 1_780_099_200,
      },
      id: 'sub_sched_123',
      phases: [
        {
          end_date: 1_782_777_600,
          items: [{ price: 'price_pro' }],
          start_date: 1_780_099_200,
        },
        {
          items: [{ price: 'price_essential' }],
          start_date: 1_782_777_600,
        },
      ],
    } as never);
    const { refreshBillingSubscriptionFromStripeForProfile } =
      await import('./subscription-refresh');

    await expect(
      refreshBillingSubscriptionFromStripeForProfile('profile-1'),
    ).resolves.toEqual({
      refreshed: true,
      scheduledPlanChange: {
        currentInterval: 'monthly',
        currentPlan: 'PRO',
        effectiveAt: new Date(1_782_777_600 * 1000),
        targetInterval: 'monthly',
        targetPlan: 'ESSENTIAL',
      },
    });
  });

  it('returns a scheduled interval change exposed by Stripe subscription schedules', async () => {
    const stripeSubscription = {
      id: 'sub_123',
      schedule: 'sub_sched_123',
    };
    findBillingSubscriptionByProfileIdMock.mockResolvedValue({
      plan: 'ESSENTIAL',
      priceId: 'price_essential_annual',
      stripeSubscriptionId: 'sub_123',
    } as never);
    stripeMock.subscriptions.retrieve.mockResolvedValue(
      stripeSubscription as never,
    );
    stripeMock.subscriptionSchedules.retrieve.mockResolvedValue({
      current_phase: {
        end_date: 1_811_548_800,
        start_date: 1_780_012_800,
      },
      id: 'sub_sched_123',
      phases: [
        {
          end_date: 1_811_548_800,
          items: [{ price: 'price_essential_annual' }],
          start_date: 1_780_012_800,
        },
        {
          items: [{ price: 'price_essential' }],
          start_date: 1_811_548_800,
        },
      ],
    } as never);
    const { refreshBillingSubscriptionFromStripeForProfile } =
      await import('./subscription-refresh');

    await expect(
      refreshBillingSubscriptionFromStripeForProfile('profile-1'),
    ).resolves.toEqual({
      refreshed: true,
      scheduledPlanChange: {
        currentInterval: 'annual',
        currentPlan: 'ESSENTIAL',
        effectiveAt: new Date(1_811_548_800 * 1000),
        targetInterval: 'monthly',
        targetPlan: 'ESSENTIAL',
      },
    });
  });
});
