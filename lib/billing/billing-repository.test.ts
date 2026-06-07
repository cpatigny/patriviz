/**
 * @jest-environment node
 */

import { describe, expect, it, jest } from '@jest/globals';

jest.mock('@/lib/prisma', () => ({
  prisma: {
    billingSubscription: {
      findUnique: jest.fn(),
      upsert: jest.fn(),
    },
    $transaction: jest.fn(),
  },
}));

describe('billing repository', () => {
  it('updates billing state when the Stripe event is newer than the stored event', async () => {
    const transaction = createBillingTransactionMock({
      findUniqueResults: [createBillingSubscriptionSummary()],
      updateCount: 1,
    });
    const { upsertBillingSubscriptionFromStripeEventInTransaction } =
      await import('./billing-repository');

    const result = await upsertBillingSubscriptionFromStripeEventInTransaction(
      transaction as never,
      createPersistInput({
        stripeEventCreatedAt: new Date('2026-06-07T10:00:00.000Z'),
      }),
    );

    expect(result).toEqual({
      applied: true,
      subscription: createBillingSubscriptionSummary(),
    });
    expect(transaction.billingSubscription.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          OR: [
            { lastStripeEventCreatedAt: null },
            {
              lastStripeEventCreatedAt: {
                lte: new Date('2026-06-07T10:00:00.000Z'),
              },
            },
          ],
          profileId: 'profile-1',
        },
      }),
    );
    expect(transaction.billingSubscription.create).not.toHaveBeenCalled();
  });

  it('ignores stale Stripe events without overwriting local billing state', async () => {
    const transaction = createBillingTransactionMock({
      findUniqueResults: [{ id: 'billing-1' }],
      updateCount: 0,
    });
    const { upsertBillingSubscriptionFromStripeEventInTransaction } =
      await import('./billing-repository');

    const result = await upsertBillingSubscriptionFromStripeEventInTransaction(
      transaction as never,
      createPersistInput({
        stripeEventCreatedAt: new Date('2026-06-07T09:00:00.000Z'),
      }),
    );

    expect(result).toEqual({ applied: false });
    expect(transaction.billingSubscription.create).not.toHaveBeenCalled();
  });

  it('creates a billing row for the first Stripe event received for a profile', async () => {
    const transaction = createBillingTransactionMock({
      createResult: createBillingSubscriptionSummary(),
      findUniqueResults: [null],
      updateCount: 0,
    });
    const { upsertBillingSubscriptionFromStripeEventInTransaction } =
      await import('./billing-repository');

    const result = await upsertBillingSubscriptionFromStripeEventInTransaction(
      transaction as never,
      createPersistInput({
        stripeEventCreatedAt: new Date('2026-06-07T10:00:00.000Z'),
      }),
    );

    expect(result).toEqual({
      applied: true,
      subscription: createBillingSubscriptionSummary(),
    });
    expect(transaction.billingSubscription.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          lastStripeEventCreatedAt: new Date('2026-06-07T10:00:00.000Z'),
          profileId: 'profile-1',
        }),
      }),
    );
  });
});

function createBillingTransactionMock({
  createResult = null,
  findUniqueResults,
  updateCount,
}: {
  createResult?: unknown;
  findUniqueResults: unknown[];
  updateCount: number;
}) {
  return {
    billingSubscription: {
      create: jest.fn().mockResolvedValue(createResult as never),
      findUnique: jest
        .fn()
        .mockImplementation(() => Promise.resolve(findUniqueResults.shift())),
      updateMany: jest.fn().mockResolvedValue({ count: updateCount } as never),
    },
  };
}

function createPersistInput({
  stripeEventCreatedAt,
}: {
  stripeEventCreatedAt: Date;
}) {
  return {
    cancelAtPeriodEnd: false,
    currentPeriodEnd: new Date('2026-07-07T10:00:00.000Z'),
    lastStripeSyncAt: new Date('2026-06-07T10:00:01.000Z'),
    plan: 'PRO',
    priceId: 'price_pro',
    profileId: 'profile-1',
    stripeCustomerId: 'cus_123',
    stripeEventCreatedAt,
    stripeSubscriptionId: 'sub_123',
    subscriptionStatus: 'ACTIVE',
  } as const;
}

function createBillingSubscriptionSummary() {
  return {
    cancelAtPeriodEnd: false,
    currentPeriodEnd: new Date('2026-07-07T10:00:00.000Z'),
    lastStripeEventCreatedAt: new Date('2026-06-07T10:00:00.000Z'),
    lastStripeSyncAt: new Date('2026-06-07T10:00:01.000Z'),
    plan: 'PRO',
    priceId: 'price_pro',
    profileId: 'profile-1',
    stripeCustomerId: 'cus_123',
    stripeSubscriptionId: 'sub_123',
    subscriptionStatus: 'ACTIVE',
  };
}
