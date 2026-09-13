/**
 * @jest-environment node
 */

import { describe, expect, it, jest } from '@jest/globals';

jest.mock('@/lib/prisma', () => ({
  prisma: {
    billingSubscription: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      upsert: jest.fn(),
    },
    $transaction: jest.fn(),
  },
}));

describe('billing repository', () => {
  it('keeps an accepted withdrawn contract free even when a newer active event arrives', async () => {
    const transaction = createBillingTransactionMock({
      findUniqueResults: [createBillingSubscriptionSummary()],
      updateCount: 1,
    });
    transaction.billingWithdrawal.findFirst.mockResolvedValue({
      id: 'withdrawal',
    } as never);
    const { upsertBillingSubscriptionFromStripeEventInTransaction } =
      await import('./billing-repository');
    await upsertBillingSubscriptionFromStripeEventInTransaction(
      transaction as never,
      createPersistInput({ stripeEventCreatedAt: new Date() }),
    );
    expect(transaction.$executeRaw).toHaveBeenCalled();
    expect(transaction.billingSubscription.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          plan: 'FREE',
          subscriptionStatus: 'CANCELED',
          cancelAtPeriodEnd: false,
        }),
      }),
    );
  });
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

  it('finds billing rows by non-empty Stripe references inside a transaction', async () => {
    const transaction = createBillingTransactionMock({
      findManyResult: [createBillingSubscriptionSummary()],
      findUniqueResults: [],
      updateCount: 0,
    });
    const { findBillingSubscriptionsByStripeReferencesInTransaction } =
      await import('./billing-repository');

    const result =
      await findBillingSubscriptionsByStripeReferencesInTransaction(
        transaction as never,
        {
          stripeCustomerId: 'cus_123',
          stripeSubscriptionId: 'sub_123',
        },
      );

    expect(result).toEqual([createBillingSubscriptionSummary()]);
    expect(transaction.billingSubscription.findMany).toHaveBeenCalledWith({
      select: expect.any(Object),
      where: {
        OR: [
          { stripeCustomerId: 'cus_123' },
          { stripeSubscriptionId: 'sub_123' },
        ],
      },
    });
  });

  it('skips billing reference lookups when no Stripe references are present', async () => {
    const transaction = createBillingTransactionMock({
      findUniqueResults: [],
      updateCount: 0,
    });
    const { findBillingSubscriptionsByStripeReferencesInTransaction } =
      await import('./billing-repository');

    const result =
      await findBillingSubscriptionsByStripeReferencesInTransaction(
        transaction as never,
        {
          stripeCustomerId: null,
          stripeSubscriptionId: null,
        },
      );

    expect(result).toEqual([]);
    expect(transaction.billingSubscription.findMany).not.toHaveBeenCalled();
  });

  it('updates an existing billing row from a Stripe event without creating a row', async () => {
    const transaction = createBillingTransactionMock({
      findUniqueResults: [
        createBillingSubscriptionSummary({
          currentPeriodEnd: null,
          priceId: null,
          plan: 'FREE',
          stripeCustomerId: null,
          stripeSubscriptionId: null,
          subscriptionStatus: 'CANCELED',
        }),
      ],
      updateCount: 1,
    });
    const { updateBillingSubscriptionFromStripeEventInTransaction } =
      await import('./billing-repository');

    const result = await updateBillingSubscriptionFromStripeEventInTransaction(
      transaction as never,
      {
        ...createPersistInput({
          stripeEventCreatedAt: new Date('2026-06-07T10:00:00.000Z'),
        }),
        currentPeriodEnd: null,
        expectedStripeCustomerId: 'cus_123',
        plan: 'FREE',
        priceId: null,
        stripeCustomerId: null,
        stripeSubscriptionId: null,
        subscriptionStatus: 'CANCELED',
      },
    );

    expect(result).toEqual({
      applied: true,
      subscription: createBillingSubscriptionSummary({
        currentPeriodEnd: null,
        priceId: null,
        plan: 'FREE',
        stripeCustomerId: null,
        stripeSubscriptionId: null,
        subscriptionStatus: 'CANCELED',
      }),
    });
    expect(transaction.billingSubscription.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          currentPeriodEnd: null,
          priceId: null,
          plan: 'FREE',
          stripeCustomerId: null,
          stripeSubscriptionId: null,
          subscriptionStatus: 'CANCELED',
        }),
        where: expect.objectContaining({
          profileId: 'profile-1',
          stripeCustomerId: 'cus_123',
        }),
      }),
    );
    expect(transaction.billingSubscription.create).not.toHaveBeenCalled();
  });
});

function createBillingTransactionMock({
  createResult = null,
  findManyResult = [],
  findUniqueResults,
  updateCount,
}: {
  createResult?: unknown;
  findManyResult?: unknown[];
  findUniqueResults: unknown[];
  updateCount: number;
}) {
  return {
    $executeRaw: jest.fn().mockResolvedValue(1 as never),
    billingWithdrawal: {
      findFirst: jest.fn().mockResolvedValue(null as never),
    },
    billingSubscription: {
      create: jest.fn().mockResolvedValue(createResult as never),
      findMany: jest.fn().mockResolvedValue(findManyResult as never),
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

type TestBillingSubscriptionSummary = {
  cancelAtPeriodEnd: boolean;
  currentPeriodEnd: Date | null;
  lastStripeEventCreatedAt: Date | null;
  lastStripeSyncAt: Date | null;
  plan: string;
  priceId: string | null;
  profileId: string;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  subscriptionStatus: string;
};

function createBillingSubscriptionSummary(
  overrides: Partial<TestBillingSubscriptionSummary> = {},
) {
  return {
    ...createBaseBillingSubscriptionSummary(),
    ...overrides,
  };
}

function createBaseBillingSubscriptionSummary(): TestBillingSubscriptionSummary {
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
