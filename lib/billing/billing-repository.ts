/**
 * @fileoverview Prisma-backed billing repository helpers.
 */

import 'server-only';

import type {
  BillingPlan,
  BillingSubscriptionStatus,
  Prisma,
} from '@/lib/generated/prisma/client';
import { prisma } from '@/lib/prisma';
import { getQuotaTransaction } from './quota-transaction';
import { lockWithdrawalBillingProfile } from './withdrawal-repository';

export type BillingSubscriptionSummary = {
  cancelAtPeriodEnd: boolean;
  currentPeriodEnd: Date | null;
  lastStripeEventCreatedAt: Date | null;
  lastStripeSyncAt: Date | null;
  plan: BillingPlan;
  priceId: string | null;
  profileId: string;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  subscriptionStatus: BillingSubscriptionStatus;
};

export type PersistBillingSubscriptionInput = {
  cancelAtPeriodEnd?: boolean | undefined;
  currentPeriodEnd?: Date | null | undefined;
  lastStripeEventCreatedAt?: Date | null | undefined;
  lastStripeSyncAt?: Date | null | undefined;
  plan: BillingPlan;
  priceId?: string | null | undefined;
  profileId: string;
  stripeCustomerId?: string | null | undefined;
  stripeSubscriptionId?: string | null | undefined;
  subscriptionStatus: BillingSubscriptionStatus;
};

export type OrderedBillingSubscriptionUpsertResult =
  | { applied: true; subscription: BillingSubscriptionSummary }
  | { applied: false };

/**
 * Retains the earliest verified positive invoice, independent of state ordering.
 * @param transaction Transaction already holding Stripe webhook idempotence.
 * @param input Resolved profile and trusted payment event timestamp.
 * @returns Whether durable payment history was created or moved earlier.
 */
export async function recordBillingFirstPaymentInTransaction(
  transaction: Prisma.TransactionClient,
  input: { profileId: string; paidAt: Date },
): Promise<boolean> {
  const result = await transaction.billingSubscription.updateMany({
    where: {
      profileId: input.profileId,
      OR: [{ firstPaidAt: null }, { firstPaidAt: { gt: input.paidAt } }],
    },
    data: { firstPaidAt: input.paidAt },
  });
  return result.count > 0;
}

/**
 * Reads the billing subscription row for one profile.
 *
 * @param profileId Profile identifier.
 * @returns Local billing state or `null` when the profile is still free.
 */
export async function findBillingSubscriptionByProfileId(
  profileId: string,
): Promise<BillingSubscriptionSummary | null> {
  return (getQuotaTransaction() ?? prisma).billingSubscription.findUnique({
    where: { profileId },
    select: billingSubscriptionSelect,
  });
}

/**
 * Reads the billing subscription row attached to a Stripe customer.
 *
 * @param stripeCustomerId Stripe customer identifier.
 * @returns Local billing state or `null` when no profile is linked yet.
 */
export async function findBillingSubscriptionByStripeCustomerId(
  stripeCustomerId: string,
): Promise<BillingSubscriptionSummary | null> {
  return prisma.billingSubscription.findUnique({
    where: { stripeCustomerId },
    select: billingSubscriptionSelect,
  });
}

/**
 * Reads the billing subscription row attached to a Stripe subscription.
 *
 * @param stripeSubscriptionId Stripe subscription identifier.
 * @returns Local billing state or `null` when no profile is linked yet.
 */
export async function findBillingSubscriptionByStripeSubscriptionId(
  stripeSubscriptionId: string,
): Promise<BillingSubscriptionSummary | null> {
  return prisma.billingSubscription.findUnique({
    where: { stripeSubscriptionId },
    select: billingSubscriptionSelect,
  });
}

/**
 * Reads local billing rows matching Stripe references inside a transaction.
 *
 * @param transaction Prisma transaction client.
 * @param input Stripe references to resolve without guessing.
 * @returns Local billing rows matching either Stripe reference.
 */
export async function findBillingSubscriptionsByStripeReferencesInTransaction(
  transaction: Prisma.TransactionClient,
  input: {
    stripeCustomerId?: string | null | undefined;
    stripeSubscriptionId?: string | null | undefined;
  },
): Promise<BillingSubscriptionSummary[]> {
  const filters: Prisma.BillingSubscriptionWhereInput[] = [];

  if (input.stripeCustomerId) {
    filters.push({ stripeCustomerId: input.stripeCustomerId });
  }

  if (input.stripeSubscriptionId) {
    filters.push({ stripeSubscriptionId: input.stripeSubscriptionId });
  }

  if (filters.length === 0) {
    return [];
  }

  return transaction.billingSubscription.findMany({
    where: { OR: filters },
    select: billingSubscriptionSelect,
  });
}

/**
 * Creates or updates local billing state for a profile.
 *
 * @param input Normalized local subscription state.
 * @returns Persisted local billing state.
 */
export async function upsertBillingSubscription(
  input: PersistBillingSubscriptionInput,
): Promise<BillingSubscriptionSummary> {
  return prisma.$transaction((transaction) =>
    upsertBillingSubscriptionInTransaction(transaction, input),
  );
}

/**
 * Creates or updates local billing state inside an existing transaction.
 *
 * @param transaction Prisma client or transaction client.
 * @param input Normalized local subscription state.
 * @returns Persisted local billing state.
 */
export async function upsertBillingSubscriptionInTransaction(
  transaction: Prisma.TransactionClient,
  input: PersistBillingSubscriptionInput,
): Promise<BillingSubscriptionSummary> {
  await lockWithdrawalBillingProfile(transaction, input.profileId);
  input = await guardWithdrawnSubscription(transaction, input);
  return transaction.billingSubscription.upsert({
    where: { profileId: input.profileId },
    create: getBillingSubscriptionCreateData(input),
    update: getBillingSubscriptionUpdateData(input),
    select: billingSubscriptionSelect,
  });
}

/**
 * Applies normalized Stripe webhook state only when the event is not older than
 * the most recent event already persisted for the billing row.
 *
 * @param transaction Prisma transaction client holding webhook idempotence.
 * @param input Normalized subscription state plus Stripe event creation time.
 * @returns Whether the event updated local billing state.
 */
export async function upsertBillingSubscriptionFromStripeEventInTransaction(
  transaction: Prisma.TransactionClient,
  input: PersistBillingSubscriptionInput & { stripeEventCreatedAt: Date },
): Promise<OrderedBillingSubscriptionUpsertResult> {
  await lockWithdrawalBillingProfile(transaction, input.profileId);
  input = {
    ...(await guardWithdrawnSubscription(transaction, input)),
    stripeEventCreatedAt: input.stripeEventCreatedAt,
  };
  const updateResult = await transaction.billingSubscription.updateMany({
    where: {
      profileId: input.profileId,
      OR: [
        { lastStripeEventCreatedAt: null },
        { lastStripeEventCreatedAt: { lte: input.stripeEventCreatedAt } },
      ],
    },
    data: getBillingSubscriptionUpdateData({
      ...input,
      lastStripeEventCreatedAt: input.stripeEventCreatedAt,
    }),
  });

  if (updateResult.count > 0) {
    const subscription = await transaction.billingSubscription.findUnique({
      where: { profileId: input.profileId },
      select: billingSubscriptionSelect,
    });

    if (!subscription) {
      throw new Error('Updated billing subscription could not be reloaded.');
    }

    return { applied: true, subscription };
  }

  const existing = await transaction.billingSubscription.findUnique({
    where: { profileId: input.profileId },
    select: { id: true },
  });

  if (existing) {
    return { applied: false };
  }

  try {
    const subscription = await transaction.billingSubscription.create({
      data: getBillingSubscriptionCreateData({
        ...input,
        lastStripeEventCreatedAt: input.stripeEventCreatedAt,
      }),
      select: billingSubscriptionSelect,
    });

    return { applied: true, subscription };
  } catch (error) {
    if (isUniqueConstraintFailure(error)) {
      return upsertBillingSubscriptionFromStripeEventInTransaction(
        transaction,
        input,
      );
    }

    throw error;
  }
}

/** Preserves free entitlements for a contract whose withdrawal was accepted. */
async function guardWithdrawnSubscription(
  transaction: Prisma.TransactionClient,
  input: PersistBillingSubscriptionInput,
): Promise<PersistBillingSubscriptionInput> {
  const subscriptionId =
    input.stripeSubscriptionId === undefined
      ? (
          await transaction.billingSubscription.findUnique({
            where: { profileId: input.profileId },
            select: { stripeSubscriptionId: true },
          })
        )?.stripeSubscriptionId
      : input.stripeSubscriptionId;
  if (!subscriptionId) return input;
  const withdrawal = await transaction.billingWithdrawal.findFirst({
    where: { profileId: input.profileId, subscriptionId },
    select: { id: true },
  });
  return withdrawal
    ? {
        ...input,
        plan: 'FREE',
        subscriptionStatus: 'CANCELED',
        cancelAtPeriodEnd: false,
        currentPeriodEnd: null,
      }
    : input;
}

/**
 * Updates an existing billing row from a Stripe event without creating a row.
 *
 * @param transaction Prisma transaction client holding webhook idempotence.
 * @param input Normalized subscription state plus Stripe event creation time.
 * @returns Whether the event updated an existing local billing state.
 */
export async function updateBillingSubscriptionFromStripeEventInTransaction(
  transaction: Prisma.TransactionClient,
  input: PersistBillingSubscriptionInput & {
    expectedStripeCustomerId?: string | undefined;
    stripeEventCreatedAt: Date;
  },
): Promise<OrderedBillingSubscriptionUpsertResult> {
  const updateResult = await transaction.billingSubscription.updateMany({
    where: {
      ...(input.expectedStripeCustomerId
        ? { stripeCustomerId: input.expectedStripeCustomerId }
        : {}),
      profileId: input.profileId,
      OR: [
        { lastStripeEventCreatedAt: null },
        { lastStripeEventCreatedAt: { lte: input.stripeEventCreatedAt } },
      ],
    },
    data: getBillingSubscriptionUpdateData({
      ...input,
      lastStripeEventCreatedAt: input.stripeEventCreatedAt,
    }),
  });

  if (updateResult.count === 0) {
    return { applied: false };
  }

  const subscription = await transaction.billingSubscription.findUnique({
    where: { profileId: input.profileId },
    select: billingSubscriptionSelect,
  });

  if (!subscription) {
    throw new Error('Updated billing subscription could not be reloaded.');
  }

  return { applied: true, subscription };
}

/**
 * Deletes the local billing state owned by one profile inside an existing
 * destructive account-deletion transaction.
 *
 * @param transaction Prisma transaction client.
 * @param profileId Profile identifier.
 * @returns Number of removed billing rows.
 */
export async function deleteBillingSubscriptionByProfileIdInTransaction(
  transaction: Prisma.TransactionClient,
  profileId: string,
) {
  const result = await transaction.billingSubscription.deleteMany({
    where: { profileId },
  });

  return result.count;
}

/**
 * Counts profile-wide usage for quota display and enforcement.
 *
 * @param profileId Profile identifier.
 * @returns Portfolio, valuation, transaction, and fiscal-history counts.
 */
export async function countBillingQuotaUsage(profileId: string) {
  const active = getQuotaTransaction();
  const client = active ?? prisma;
  const counts = [
    client.portfolioAccount.count({ where: { profileId } }),
    client.portfolioPosition.count({
      where: { portfolioAccount: { profileId } },
    }),
    client.portfolioTransaction.count({
      where: { portfolioAccount: { profileId } },
    }),
    client.portfolioCorporateAction.count({
      where: { portfolioAccount: { profileId } },
    }),
    client.portfolioTaxLot.count({
      where: { portfolioAccount: { profileId } },
    }),
    client.portfolioValuationSnapshot.count({
      where: {
        portfolioPosition: {
          portfolioAccount: {
            profileId,
          },
        },
      },
    }),
  ] as const;
  const [
    portfolioAccountCount,
    portfolioPositionCount,
    portfolioTransactionCount,
    portfolioCorporateActionCount,
    taxHistoryEntryCount,
    valuationCount,
  ] = await (active ? Promise.all(counts) : prisma.$transaction([...counts]));

  return {
    portfolioAccountCount,
    portfolioPositionCount,
    portfolioTransactionCount:
      portfolioTransactionCount + portfolioCorporateActionCount,
    taxHistoryEntryCount,
    valuationCount,
  };
}

/**
 * Records a Stripe webhook event idempotently inside a transaction.
 *
 * @param transaction Prisma transaction client.
 * @param input Stripe event identifier and type.
 * @returns True when the event was inserted, false when already processed.
 */
export async function createStripeWebhookEventInTransaction(
  transaction: Prisma.TransactionClient,
  input: { stripeEventId: string; type: string },
) {
  try {
    await transaction.stripeWebhookEvent.create({
      data: {
        stripeEventId: input.stripeEventId,
        type: input.type,
        processedAt: new Date(),
      },
    });

    return true;
  } catch (error) {
    if (isUniqueConstraintFailure(error)) {
      return false;
    }

    throw error;
  }
}

const billingSubscriptionSelect = {
  profileId: true,
  plan: true,
  subscriptionStatus: true,
  stripeCustomerId: true,
  stripeSubscriptionId: true,
  priceId: true,
  currentPeriodEnd: true,
  cancelAtPeriodEnd: true,
  lastStripeEventCreatedAt: true,
  lastStripeSyncAt: true,
} as const;

function isUniqueConstraintFailure(error: unknown) {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 'P2002'
  );
}

function getBillingSubscriptionCreateData(
  input: PersistBillingSubscriptionInput,
) {
  return {
    profileId: input.profileId,
    plan: input.plan,
    subscriptionStatus: input.subscriptionStatus,
    stripeCustomerId: input.stripeCustomerId ?? null,
    stripeSubscriptionId: input.stripeSubscriptionId ?? null,
    priceId: input.priceId ?? null,
    currentPeriodEnd: input.currentPeriodEnd ?? null,
    cancelAtPeriodEnd: input.cancelAtPeriodEnd ?? false,
    lastStripeEventCreatedAt: input.lastStripeEventCreatedAt ?? null,
    lastStripeSyncAt: input.lastStripeSyncAt ?? null,
  } satisfies Prisma.BillingSubscriptionUncheckedCreateInput;
}

function getBillingSubscriptionUpdateData(
  input: PersistBillingSubscriptionInput,
) {
  return {
    plan: input.plan,
    subscriptionStatus: input.subscriptionStatus,
    ...getOptionalBillingSubscriptionUpdateFields(input),
    cancelAtPeriodEnd: input.cancelAtPeriodEnd ?? false,
  } satisfies Prisma.BillingSubscriptionUncheckedUpdateInput;
}

function getOptionalBillingSubscriptionUpdateFields(
  input: PersistBillingSubscriptionInput,
) {
  return {
    ...(input.stripeCustomerId !== undefined
      ? { stripeCustomerId: input.stripeCustomerId }
      : {}),
    ...(input.stripeSubscriptionId !== undefined
      ? { stripeSubscriptionId: input.stripeSubscriptionId }
      : {}),
    ...(input.priceId !== undefined ? { priceId: input.priceId } : {}),
    ...(input.currentPeriodEnd !== undefined
      ? { currentPeriodEnd: input.currentPeriodEnd }
      : {}),
    ...(input.lastStripeSyncAt !== undefined
      ? { lastStripeSyncAt: input.lastStripeSyncAt }
      : {}),
    ...(input.lastStripeEventCreatedAt !== undefined
      ? { lastStripeEventCreatedAt: input.lastStripeEventCreatedAt }
      : {}),
  };
}
