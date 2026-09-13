/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import {
  BillingPlan,
  BillingSubscriptionStatus,
} from '@/lib/generated/prisma/client';

jest.mock('server-only', () => ({}));

const createAdminBillingOperationMock =
  jest.fn<() => Promise<ReturnType<typeof createOperation>>>();
const updateAdminBillingOperationMock =
  jest.fn<
    (
      id: string,
      input: { status: string },
    ) => Promise<ReturnType<typeof createOperation>>
  >();
const findBillingSubscriptionByProfileIdMock =
  jest.fn<() => Promise<unknown>>();
const upsertBillingSubscriptionMock =
  jest.fn<(input: unknown) => Promise<unknown>>();
const getStripeClientMock = jest.fn<() => unknown>();

jest.mock('./admin-billing-operation-repository', () => ({
  createAdminBillingOperation: createAdminBillingOperationMock,
  updateAdminBillingOperation: updateAdminBillingOperationMock,
}));

jest.mock('./billing-repository', () => ({
  findBillingSubscriptionByProfileId: findBillingSubscriptionByProfileIdMock,
  upsertBillingSubscription: upsertBillingSubscriptionMock,
}));

jest.mock('./stripe', () => ({
  getStripeClient: getStripeClientMock,
}));

const stripeMock = {
  invoicePayments: {
    list: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
  },
  refunds: {
    create: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
  },
  subscriptions: {
    cancel: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    retrieve: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
  },
};

describe('admin billing workflow', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useRealTimers();
    createAdminBillingOperationMock.mockResolvedValue(createOperation());
    updateAdminBillingOperationMock.mockImplementation(
      async (id: string, input: { status: string }) => ({
        ...createOperation(),
        id,
        status: input.status,
      }),
    );
    findBillingSubscriptionByProfileIdMock.mockResolvedValue({
      plan: BillingPlan.PRO,
      priceId: 'price_pro',
      profileId: 'profile-1',
      stripeCustomerId: 'cus_123',
      stripeSubscriptionId: 'sub_123',
      subscriptionStatus: BillingSubscriptionStatus.ACTIVE,
    });
    upsertBillingSubscriptionMock.mockResolvedValue({});
    getStripeClientMock.mockReturnValue(stripeMock);
    stripeMock.subscriptions.retrieve.mockResolvedValue(
      createStripeSubscription(),
    );
    stripeMock.subscriptions.cancel.mockResolvedValue(
      createStripeSubscription(),
    );
    stripeMock.refunds.create.mockResolvedValue({
      currency: 'eur',
      id: 're_123',
    });
    stripeMock.invoicePayments.list.mockResolvedValue({
      data: [],
    });
  });

  it('computes prorated refunds from Stripe period boundaries', async () => {
    const { computeProratedRefundAmountCents } =
      await import('./admin-billing-workflow');

    expect(
      computeProratedRefundAmountCents({
        amountPaidCents: 900,
        currentPeriodEnd: new Date('2026-07-01T00:00:00.000Z'),
        currentPeriodStart: new Date('2026-06-01T00:00:00.000Z'),
        now: new Date('2026-06-16T00:00:00.000Z'),
      }),
    ).toBe(450);
    expect(
      computeProratedRefundAmountCents({
        amountPaidCents: 900,
        currentPeriodEnd: new Date('2026-06-01T00:00:00.000Z'),
        currentPeriodStart: new Date('2026-06-01T00:00:00.000Z'),
        now: new Date('2026-06-16T00:00:00.000Z'),
      }),
    ).toBe(0);
  });

  it('does not create a second refund when the persisted operation reserves money handling to withdrawal', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-06-16T00:00:00.000Z'));
    createAdminBillingOperationMock.mockResolvedValue({
      ...createOperation(),
      refundPolicy: 'NO_REFUND',
    });
    const { cancelAdminBillingSubscriptionForProfile } =
      await import('./admin-billing-workflow');
    await cancelAdminBillingSubscriptionForProfile({
      action: 'BAN',
      adminUserId: 'admin-1',
      targetProfileId: 'profile-1',
      targetUserId: 'user-1',
      reason: 'OTHER',
      refundPolicy: 'PRORATED_REFUND',
    });
    expect(stripeMock.subscriptions.cancel).toHaveBeenCalled();
    expect(stripeMock.refunds.create).not.toHaveBeenCalled();
  });

  it('creates an operation before canceling and refunding through Stripe', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-06-16T00:00:00.000Z'));
    const { cancelAdminBillingSubscriptionForProfile } =
      await import('./admin-billing-workflow');

    await expect(
      cancelAdminBillingSubscriptionForProfile({
        action: 'BAN',
        adminUserId: 'admin-1',
        reason: 'TERMS_VIOLATION',
        refundPolicy: 'PRORATED_REFUND',
        targetProfileId: 'profile-1',
        targetUserId: 'user-1',
      }),
    ).resolves.toMatchObject({
      canceled: true,
      ok: true,
      refundAmountCents: 450,
      refunded: true,
    });
    const createCallOrder =
      createAdminBillingOperationMock.mock.invocationCallOrder[0];
    const cancelCallOrder =
      stripeMock.subscriptions.cancel.mock.invocationCallOrder[0];

    expect(createCallOrder).toBeDefined();
    expect(cancelCallOrder).toBeDefined();
    expect(createCallOrder!).toBeLessThan(cancelCallOrder!);
    expect(stripeMock.subscriptions.cancel).toHaveBeenCalledWith(
      'sub_123',
      {},
      { idempotencyKey: 'admin-billing-operation:operation-1:cancel' },
    );
    expect(stripeMock.refunds.create).toHaveBeenCalledWith(
      expect.not.objectContaining({
        reason: expect.any(String),
      }),
      { idempotencyKey: 'admin-billing-operation:operation-1:refund' },
    );
    expect(stripeMock.refunds.create).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: 450,
        payment_intent: 'pi_123',
      }),
      expect.any(Object),
    );
    expect(upsertBillingSubscriptionMock).toHaveBeenCalledWith(
      expect.objectContaining({
        plan: BillingPlan.FREE,
        profileId: 'profile-1',
        subscriptionStatus: BillingSubscriptionStatus.CANCELED,
      }),
    );
  });

  it('skips refunds for no-refund policies while still canceling', async () => {
    const { cancelAdminBillingSubscriptionForProfile } =
      await import('./admin-billing-workflow');

    await expect(
      cancelAdminBillingSubscriptionForProfile({
        action: 'BAN',
        adminUserId: 'admin-1',
        reason: 'SECURITY_RISK',
        refundPolicy: 'NO_REFUND',
        targetProfileId: 'profile-1',
        targetUserId: 'user-1',
      }),
    ).resolves.toMatchObject({
      canceled: true,
      ok: true,
      refundAmountCents: 0,
      refunded: false,
    });
    expect(stripeMock.refunds.create).not.toHaveBeenCalled();
  });

  it('uses invoice payments when the expanded invoice does not expose a payment intent', async () => {
    stripeMock.subscriptions.retrieve.mockResolvedValue(
      createStripeSubscription({
        latest_invoice: {
          amount_paid: 600,
          currency: 'eur',
          id: 'in_123',
          payment_intent: null,
        },
      }),
    );
    stripeMock.subscriptions.cancel.mockResolvedValue(
      createStripeSubscription(),
    );
    stripeMock.invoicePayments.list.mockResolvedValue({
      data: [
        {
          amount_paid: 600,
          currency: 'eur',
          payment: {
            payment_intent: 'pi_invoice_payment',
            type: 'payment_intent',
          },
          status: 'paid',
        },
      ],
    });
    jest.useFakeTimers().setSystemTime(new Date('2026-06-16T00:00:00.000Z'));
    const { cancelAdminBillingSubscriptionForProfile } =
      await import('./admin-billing-workflow');

    await expect(
      cancelAdminBillingSubscriptionForProfile({
        action: 'BAN',
        adminUserId: 'admin-1',
        reason: 'TERMS_VIOLATION',
        refundPolicy: 'PRORATED_REFUND',
        targetProfileId: 'profile-1',
        targetUserId: 'user-1',
      }),
    ).resolves.toMatchObject({
      canceled: true,
      ok: true,
      refundAmountCents: 300,
      refunded: true,
    });
    expect(stripeMock.invoicePayments.list).toHaveBeenCalledWith({
      invoice: 'in_123',
      limit: 10,
      status: 'paid',
    });
    expect(stripeMock.refunds.create).toHaveBeenCalledWith(
      expect.not.objectContaining({
        reason: expect.any(String),
      }),
      { idempotencyKey: 'admin-billing-operation:operation-1:refund' },
    );
    expect(stripeMock.refunds.create).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: 300,
        payment_intent: 'pi_invoice_payment',
      }),
      expect.any(Object),
    );
  });

  it('keeps the operation failed when refund creation fails', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-06-16T00:00:00.000Z'));
    stripeMock.refunds.create.mockRejectedValue(new Error('refund failed'));
    const { cancelAdminBillingSubscriptionForProfile } =
      await import('./admin-billing-workflow');

    await expect(
      cancelAdminBillingSubscriptionForProfile({
        action: 'BAN',
        adminUserId: 'admin-1',
        reason: 'TERMS_VIOLATION',
        refundPolicy: 'PRORATED_REFUND',
        targetProfileId: 'profile-1',
        targetUserId: 'user-1',
      }),
    ).resolves.toMatchObject({
      code: 'REFUND_FAILED',
      ok: false,
    });
    expect(updateAdminBillingOperationMock).toHaveBeenCalledWith(
      'operation-1',
      expect.objectContaining({
        errorCode: 'REFUND_FAILED',
        status: 'FAILED',
      }),
    );
    expect(upsertBillingSubscriptionMock).not.toHaveBeenCalled();
  });

  it('completes without Stripe calls when no subscription is linked', async () => {
    findBillingSubscriptionByProfileIdMock.mockResolvedValue(null);
    const { cancelAdminBillingSubscriptionForProfile } =
      await import('./admin-billing-workflow');

    await expect(
      cancelAdminBillingSubscriptionForProfile({
        action: 'BAN',
        adminUserId: 'admin-1',
        reason: 'TERMS_VIOLATION',
        refundPolicy: 'PRORATED_REFUND',
        targetProfileId: 'profile-1',
        targetUserId: 'user-1',
      }),
    ).resolves.toMatchObject({
      canceled: false,
      ok: true,
    });
    expect(stripeMock.subscriptions.retrieve).not.toHaveBeenCalled();
    expect(stripeMock.subscriptions.cancel).not.toHaveBeenCalled();
  });

  it('completes without Stripe calls when a stale canceled free subscription id remains locally', async () => {
    findBillingSubscriptionByProfileIdMock.mockResolvedValue({
      plan: BillingPlan.FREE,
      priceId: 'price_pro',
      profileId: 'profile-1',
      stripeCustomerId: 'cus_123',
      stripeSubscriptionId: 'sub_stale',
      subscriptionStatus: BillingSubscriptionStatus.CANCELED,
    });
    const { cancelAdminBillingSubscriptionForProfile } =
      await import('./admin-billing-workflow');

    await expect(
      cancelAdminBillingSubscriptionForProfile({
        action: 'BAN',
        adminUserId: 'admin-1',
        reason: 'TERMS_VIOLATION',
        refundPolicy: 'PRORATED_REFUND',
        targetProfileId: 'profile-1',
        targetUserId: 'user-1',
      }),
    ).resolves.toMatchObject({
      canceled: false,
      ok: true,
      refunded: false,
    });
    expect(stripeMock.subscriptions.retrieve).not.toHaveBeenCalled();
    expect(stripeMock.subscriptions.cancel).not.toHaveBeenCalled();
  });
});

function createOperation() {
  return {
    action: 'BAN',
    adminUserId: 'admin-1',
    completedAt: null,
    createdAt: new Date('2026-06-03T00:00:00.000Z'),
    errorCode: null,
    errorMessage: null,
    failedAt: null,
    id: 'operation-1',
    idempotencyKey: 'admin-billing-operation:operation-1',
    internalNote: null,
    reason: 'TERMS_VIOLATION',
    refundAmountCents: null,
    refundCurrency: null,
    refundPolicy: 'PRORATED_REFUND',
    status: 'PENDING',
    stripeCustomerId: null,
    stripePaymentIntentId: null,
    stripeRefundId: null,
    stripeSubscriptionId: null,
    targetProfileId: 'profile-1',
    targetUserId: 'user-1',
    updatedAt: new Date('2026-06-03T00:00:00.000Z'),
  };
}

function createStripeSubscription(overrides: Record<string, unknown> = {}) {
  return {
    customer: 'cus_123',
    id: 'sub_123',
    items: {
      data: [
        {
          current_period_end: 1_782_864_000,
          current_period_start: 1_780_272_000,
        },
      ],
    },
    latest_invoice: {
      amount_paid: 900,
      currency: 'eur',
      id: 'in_legacy',
      payment_intent: {
        id: 'pi_123',
      },
    },
    ...overrides,
  };
}
