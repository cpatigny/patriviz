import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const findBillingSubscriptionByProfileIdMock =
  jest.fn<(...args: unknown[]) => Promise<unknown>>();
const getServerEnvMock = jest.fn<(...args: unknown[]) => unknown>();
const getStripeClientMock = jest.fn<(...args: unknown[]) => unknown>();
const syncBillingSubscriptionFromStripeSubscriptionMock =
  jest.fn<(...args: unknown[]) => Promise<unknown>>();
const upsertBillingSubscriptionMock =
  jest.fn<(...args: unknown[]) => Promise<unknown>>();
const prismaUserFindFirstMock =
  jest.fn<(...args: unknown[]) => Promise<unknown>>();

jest.mock('server-only', () => ({}));

jest.mock('@/lib/config/server-env', () => ({
  getServerEnv: getServerEnvMock,
}));

jest.mock('@/lib/prisma', () => ({
  prisma: {
    user: {
      findFirst: prismaUserFindFirstMock,
    },
  },
}));

jest.mock('./billing-repository', () => ({
  findBillingSubscriptionByProfileId: findBillingSubscriptionByProfileIdMock,
  upsertBillingSubscription: upsertBillingSubscriptionMock,
}));

jest.mock('./stripe', () => ({
  getStripeClient: getStripeClientMock,
}));

jest.mock('./stripe-sync', () => ({
  syncBillingSubscriptionFromStripeSubscription:
    syncBillingSubscriptionFromStripeSubscriptionMock,
}));

describe('grantPermanentFreeSubscriptionToUser', () => {
  const stripeMock = {
    customers: {
      create: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    },
    subscriptions: {
      create: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    getServerEnvMock.mockReturnValue({
      STRIPE_ESSENTIAL_PRICE_ID: 'price_essential',
      STRIPE_FREE_FOREVER_COUPON_ID: 'coupon_forever',
      STRIPE_PRO_PRICE_ID: 'price_pro',
    });
    getStripeClientMock.mockReturnValue(stripeMock);
    prismaUserFindFirstMock.mockResolvedValue({
      email: 'target@example.com',
      id: 'user-1',
      name: 'Target User',
      profile: { id: 'profile-1' },
    });
    findBillingSubscriptionByProfileIdMock.mockResolvedValue(null);
    stripeMock.customers.create.mockResolvedValue({ id: 'cus_123' });
    stripeMock.subscriptions.create.mockResolvedValue({ id: 'sub_123' });
    syncBillingSubscriptionFromStripeSubscriptionMock.mockResolvedValue({
      plan: 'PRO',
      profileId: 'profile-1',
    });
  });

  it('creates a customer and discounted subscription when no customer exists', async () => {
    const { grantPermanentFreeSubscriptionToUser } =
      await import('./admin-free-subscription');

    await expect(
      grantPermanentFreeSubscriptionToUser({
        plan: 'PRO',
        userId: 'user-1',
      }),
    ).resolves.toEqual({ ok: true });

    expect(stripeMock.customers.create).toHaveBeenCalledWith({
      email: 'target@example.com',
      metadata: {
        profileId: 'profile-1',
        userId: 'user-1',
      },
      name: 'Target User',
    });
    expect(upsertBillingSubscriptionMock).toHaveBeenCalledWith({
      plan: 'FREE',
      profileId: 'profile-1',
      stripeCustomerId: 'cus_123',
      subscriptionStatus: 'NONE',
    });
    expect(stripeMock.subscriptions.create).toHaveBeenCalledWith({
      customer: 'cus_123',
      discounts: [{ coupon: 'coupon_forever' }],
      items: [{ price: 'price_pro' }],
      metadata: {
        grantedBy: 'ADMIN_FREE_FOREVER',
        profileId: 'profile-1',
        selectedPlan: 'PRO',
        userId: 'user-1',
      },
    });
    expect(
      syncBillingSubscriptionFromStripeSubscriptionMock,
    ).toHaveBeenCalledWith({ id: 'sub_123' }, 'profile-1');
  });

  it('reuses an existing Stripe customer', async () => {
    findBillingSubscriptionByProfileIdMock.mockResolvedValue({
      plan: 'FREE',
      stripeCustomerId: 'cus_existing',
      subscriptionStatus: 'NONE',
    });
    syncBillingSubscriptionFromStripeSubscriptionMock.mockResolvedValue({
      plan: 'ESSENTIAL',
      profileId: 'profile-1',
    });
    const { grantPermanentFreeSubscriptionToUser } =
      await import('./admin-free-subscription');

    await expect(
      grantPermanentFreeSubscriptionToUser({
        plan: 'ESSENTIAL',
        userId: 'user-1',
      }),
    ).resolves.toEqual({ ok: true });

    expect(stripeMock.customers.create).not.toHaveBeenCalled();
    expect(stripeMock.subscriptions.create).toHaveBeenCalledWith(
      expect.objectContaining({
        customer: 'cus_existing',
        items: [{ price: 'price_essential' }],
      }),
    );
  });

  it('does not grant over an active paid subscription', async () => {
    findBillingSubscriptionByProfileIdMock.mockResolvedValue({
      plan: 'PRO',
      stripeCustomerId: 'cus_existing',
      subscriptionStatus: 'ACTIVE',
    });
    const { grantPermanentFreeSubscriptionToUser } =
      await import('./admin-free-subscription');

    await expect(
      grantPermanentFreeSubscriptionToUser({
        plan: 'PRO',
        userId: 'user-1',
      }),
    ).resolves.toEqual({ code: 'ALREADY_PAID', ok: false });
    expect(stripeMock.subscriptions.create).not.toHaveBeenCalled();
  });

  it('requires the internal forever coupon configuration', async () => {
    getServerEnvMock.mockReturnValue({
      STRIPE_ESSENTIAL_PRICE_ID: 'price_essential',
      STRIPE_FREE_FOREVER_COUPON_ID: undefined,
      STRIPE_PRO_PRICE_ID: 'price_pro',
    });
    const { grantPermanentFreeSubscriptionToUser } =
      await import('./admin-free-subscription');

    await expect(
      grantPermanentFreeSubscriptionToUser({
        plan: 'PRO',
        userId: 'user-1',
      }),
    ).resolves.toEqual({ code: 'CONFIGURATION_MISSING', ok: false });
    expect(stripeMock.subscriptions.create).not.toHaveBeenCalled();
  });
});
