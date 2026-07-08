import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const findBillingSubscriptionByProfileIdMock =
  jest.fn<(...args: unknown[]) => Promise<unknown>>();
const getServerEnvMock = jest.fn<(...args: unknown[]) => unknown>();
const getStripeClientMock = jest.fn<(...args: unknown[]) => unknown>();
const createAdminBillingOperationMock =
  jest.fn<(...args: unknown[]) => Promise<unknown>>();
const hasPendingAdminDeleteBillingOperationMock =
  jest.fn<(...args: unknown[]) => Promise<boolean>>();
const updateAdminBillingOperationMock =
  jest.fn<(...args: unknown[]) => Promise<unknown>>();
const syncBillingSubscriptionFromStripeSubscriptionMock =
  jest.fn<(...args: unknown[]) => Promise<unknown>>();
const upsertBillingSubscriptionMock =
  jest.fn<(...args: unknown[]) => Promise<unknown>>();
const prismaUserFindFirstMock =
  jest.fn<(...args: unknown[]) => Promise<unknown>>();

jest.mock('server-only', () => ({}));

jest.mock('./admin-billing-operation-repository', () => ({
  createAdminBillingOperation: createAdminBillingOperationMock,
  hasPendingAdminDeleteBillingOperation:
    hasPendingAdminDeleteBillingOperationMock,
  updateAdminBillingOperation: updateAdminBillingOperationMock,
}));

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

describe('grantTemporaryTrialToUser', () => {
  const stripeMock = {
    customers: {
      create: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
      retrieve: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    },
    paymentMethods: {
      list: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    },
    subscriptions: {
      create: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
      list: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    getServerEnvMock.mockReturnValue({
      STRIPE_ESSENTIAL_ANNUAL_PRICE_ID: 'price_essential_annual',
      STRIPE_ESSENTIAL_PRICE_ID: 'price_essential',
      STRIPE_PRO_ANNUAL_PRICE_ID: 'price_pro_annual',
      STRIPE_PRO_PRICE_ID: 'price_pro',
    });
    getStripeClientMock.mockReturnValue(stripeMock);
    createAdminBillingOperationMock.mockResolvedValue({
      id: 'operation-1',
      idempotencyKey: 'admin-billing-operation:operation-1',
    });
    updateAdminBillingOperationMock.mockResolvedValue({});
    hasPendingAdminDeleteBillingOperationMock.mockResolvedValue(false);
    prismaUserFindFirstMock.mockResolvedValue({
      deletedAt: null,
      email: 'target@example.com',
      id: 'user-1',
      name: 'Target User',
      profile: { deletedAt: null, id: 'profile-1' },
      status: 'ACTIVE',
    });
    findBillingSubscriptionByProfileIdMock.mockResolvedValue(null);
    stripeMock.customers.create.mockResolvedValue({ id: 'cus_123' });
    stripeMock.customers.retrieve.mockResolvedValue({
      default_source: null,
      deleted: false,
      id: 'cus_existing',
      invoice_settings: {
        default_payment_method: null,
      },
    });
    stripeMock.paymentMethods.list.mockResolvedValue({
      data: [],
      has_more: false,
    });
    stripeMock.subscriptions.create.mockResolvedValue({ id: 'sub_123' });
    stripeMock.subscriptions.list.mockResolvedValue({
      data: [],
      has_more: false,
    });
    syncBillingSubscriptionFromStripeSubscriptionMock.mockResolvedValue({
      plan: 'PRO',
      profileId: 'profile-1',
    });
  });

  it('creates a customer and monthly trial subscription without Checkout', async () => {
    const { grantTemporaryTrialToUser } =
      await import('./admin-temporary-trial');

    await expect(
      grantTemporaryTrialToUser({
        adminUserId: 'admin-1',
        internalNote: 'Recherche utilisateur juillet.',
        plan: 'PRO',
        trialDays: 30,
        userId: 'user-1',
      }),
    ).resolves.toEqual({ ok: true });

    expect(createAdminBillingOperationMock).toHaveBeenCalledWith({
      action: 'GRANT_TEMPORARY_TRIAL',
      adminUserId: 'admin-1',
      internalNote: 'Recherche utilisateur juillet.',
      refundPolicy: 'NOT_APPLICABLE',
      targetProfileId: 'profile-1',
      targetUserId: 'user-1',
    });
    expect(stripeMock.customers.create).toHaveBeenCalledWith(
      {
        email: 'target@example.com',
        metadata: {
          adminBillingOperationId: 'operation-1',
          profileId: 'profile-1',
          userId: 'user-1',
        },
        name: 'Target User',
      },
      { idempotencyKey: 'admin-billing-operation:operation-1:customer' },
    );
    expect(stripeMock.subscriptions.create).toHaveBeenCalledWith(
      {
        customer: 'cus_123',
        items: [{ price: 'price_pro' }],
        metadata: {
          adminBillingOperationId: 'operation-1',
          grantedBy: 'ADMIN_TEMPORARY_TRIAL',
          profileId: 'profile-1',
          selectedPlan: 'PRO',
          trialDays: '30',
          userId: 'user-1',
        },
        payment_settings: {
          save_default_payment_method: 'on_subscription',
        },
        trial_period_days: 30,
        trial_settings: {
          end_behavior: {
            missing_payment_method: 'cancel',
          },
        },
      },
      { idempotencyKey: 'admin-billing-operation:operation-1:subscription' },
    );
    expect(
      syncBillingSubscriptionFromStripeSubscriptionMock,
    ).toHaveBeenCalledWith({ id: 'sub_123' }, 'profile-1');
  });

  it('reuses an existing customer after checking Stripe subscriptions', async () => {
    findBillingSubscriptionByProfileIdMock.mockResolvedValue({
      plan: 'FREE',
      stripeCustomerId: 'cus_existing',
      stripeSubscriptionId: null,
      subscriptionStatus: 'NONE',
    });
    syncBillingSubscriptionFromStripeSubscriptionMock.mockResolvedValue({
      plan: 'ESSENTIAL',
      profileId: 'profile-1',
    });
    const { grantTemporaryTrialToUser } =
      await import('./admin-temporary-trial');

    await expect(
      grantTemporaryTrialToUser({
        adminUserId: 'admin-1',
        internalNote: 'Test onboarding guidé.',
        plan: 'ESSENTIAL',
        trialDays: 14,
        userId: 'user-1',
      }),
    ).resolves.toEqual({ ok: true });

    expect(stripeMock.customers.create).not.toHaveBeenCalled();
    expect(stripeMock.customers.retrieve).toHaveBeenCalledWith('cus_existing');
    expect(stripeMock.paymentMethods.list).toHaveBeenCalledWith({
      customer: 'cus_existing',
      limit: 1,
      type: 'card',
    });
    expect(stripeMock.subscriptions.list).toHaveBeenCalledWith({
      customer: 'cus_existing',
      limit: 100,
      status: 'all',
    });
    expect(stripeMock.subscriptions.create).toHaveBeenCalledWith(
      expect.objectContaining({
        customer: 'cus_existing',
        items: [{ price: 'price_essential' }],
        trial_period_days: 14,
      }),
      { idempotencyKey: 'admin-billing-operation:operation-1:subscription' },
    );
  });

  it('refuses an existing non-terminal Stripe subscription', async () => {
    findBillingSubscriptionByProfileIdMock.mockResolvedValue({
      plan: 'FREE',
      stripeCustomerId: 'cus_existing',
      stripeSubscriptionId: null,
      subscriptionStatus: 'NONE',
    });
    stripeMock.subscriptions.list.mockResolvedValue({
      data: [{ id: 'sub_open', status: 'active' }],
      has_more: false,
    });
    const { grantTemporaryTrialToUser } =
      await import('./admin-temporary-trial');

    await expect(
      grantTemporaryTrialToUser({
        adminUserId: 'admin-1',
        internalNote: 'Test recherche produit.',
        plan: 'PRO',
        trialDays: 30,
        userId: 'user-1',
      }),
    ).resolves.toEqual({
      code: 'EXISTING_STRIPE_SUBSCRIPTION',
      ok: false,
    });
    expect(stripeMock.subscriptions.create).not.toHaveBeenCalled();
  });

  it('refuses an existing customer with a default payment method', async () => {
    findBillingSubscriptionByProfileIdMock.mockResolvedValue({
      plan: 'FREE',
      stripeCustomerId: 'cus_existing',
      stripeSubscriptionId: null,
      subscriptionStatus: 'NONE',
    });
    stripeMock.customers.retrieve.mockResolvedValue({
      default_source: null,
      deleted: false,
      id: 'cus_existing',
      invoice_settings: {
        default_payment_method: 'pm_123',
      },
    });
    const { grantTemporaryTrialToUser } =
      await import('./admin-temporary-trial');

    await expect(
      grantTemporaryTrialToUser({
        adminUserId: 'admin-1',
        internalNote: 'Test recherche produit.',
        plan: 'PRO',
        trialDays: 30,
        userId: 'user-1',
      }),
    ).resolves.toEqual({
      code: 'EXISTING_STRIPE_PAYMENT_METHOD',
      ok: false,
    });
    expect(stripeMock.paymentMethods.list).not.toHaveBeenCalled();
    expect(stripeMock.subscriptions.create).not.toHaveBeenCalled();
  });

  it('refuses an existing customer with a legacy default source', async () => {
    findBillingSubscriptionByProfileIdMock.mockResolvedValue({
      plan: 'FREE',
      stripeCustomerId: 'cus_existing',
      stripeSubscriptionId: null,
      subscriptionStatus: 'NONE',
    });
    stripeMock.customers.retrieve.mockResolvedValue({
      default_source: 'card_123',
      deleted: false,
      id: 'cus_existing',
      invoice_settings: {
        default_payment_method: null,
      },
    });
    const { grantTemporaryTrialToUser } =
      await import('./admin-temporary-trial');

    await expect(
      grantTemporaryTrialToUser({
        adminUserId: 'admin-1',
        internalNote: 'Test recherche produit.',
        plan: 'PRO',
        trialDays: 30,
        userId: 'user-1',
      }),
    ).resolves.toEqual({
      code: 'EXISTING_STRIPE_PAYMENT_METHOD',
      ok: false,
    });
    expect(stripeMock.paymentMethods.list).not.toHaveBeenCalled();
    expect(stripeMock.subscriptions.create).not.toHaveBeenCalled();
  });

  it('refuses an existing customer with an attached card payment method', async () => {
    findBillingSubscriptionByProfileIdMock.mockResolvedValue({
      plan: 'FREE',
      stripeCustomerId: 'cus_existing',
      stripeSubscriptionId: null,
      subscriptionStatus: 'NONE',
    });
    stripeMock.paymentMethods.list.mockResolvedValue({
      data: [{ id: 'pm_card' }],
      has_more: false,
    });
    const { grantTemporaryTrialToUser } =
      await import('./admin-temporary-trial');

    await expect(
      grantTemporaryTrialToUser({
        adminUserId: 'admin-1',
        internalNote: 'Test recherche produit.',
        plan: 'PRO',
        trialDays: 30,
        userId: 'user-1',
      }),
    ).resolves.toEqual({
      code: 'EXISTING_STRIPE_PAYMENT_METHOD',
      ok: false,
    });
    expect(stripeMock.subscriptions.create).not.toHaveBeenCalled();
  });

  it('refuses local billing states that cannot be reconciled safely', async () => {
    findBillingSubscriptionByProfileIdMock.mockResolvedValue({
      plan: 'PRO',
      stripeCustomerId: 'cus_existing',
      stripeSubscriptionId: null,
      subscriptionStatus: 'CANCELED',
    });
    const { grantTemporaryTrialToUser } =
      await import('./admin-temporary-trial');

    await expect(
      grantTemporaryTrialToUser({
        adminUserId: 'admin-1',
        internalNote: 'Test recherche produit.',
        plan: 'PRO',
        trialDays: 30,
        userId: 'user-1',
      }),
    ).resolves.toEqual({
      code: 'LOCAL_BILLING_INCONSISTENT',
      ok: false,
    });
    expect(stripeMock.subscriptions.list).not.toHaveBeenCalled();
  });

  it('refuses banned users and pending admin deletions', async () => {
    prismaUserFindFirstMock.mockResolvedValueOnce({
      deletedAt: null,
      email: 'target@example.com',
      id: 'user-1',
      name: 'Target User',
      profile: { deletedAt: null, id: 'profile-1' },
      status: 'BANNED',
    });
    const { grantTemporaryTrialToUser } =
      await import('./admin-temporary-trial');

    await expect(
      grantTemporaryTrialToUser({
        adminUserId: 'admin-1',
        internalNote: 'Test recherche produit.',
        plan: 'PRO',
        trialDays: 30,
        userId: 'user-1',
      }),
    ).resolves.toEqual({ code: 'DELETED_OR_DISABLED', ok: false });

    prismaUserFindFirstMock.mockResolvedValue({
      deletedAt: null,
      email: 'target@example.com',
      id: 'user-1',
      name: 'Target User',
      profile: { deletedAt: null, id: 'profile-1' },
      status: 'ACTIVE',
    });
    hasPendingAdminDeleteBillingOperationMock.mockResolvedValue(true);

    await expect(
      grantTemporaryTrialToUser({
        adminUserId: 'admin-1',
        internalNote: 'Test recherche produit.',
        plan: 'PRO',
        trialDays: 30,
        userId: 'user-1',
      }),
    ).resolves.toEqual({ code: 'PENDING_DELETION', ok: false });
  });
});
