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

export type BillingSubscriptionSummary = {
  cancelAtPeriodEnd: boolean;
  currentPeriodEnd: Date | null;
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
  lastStripeSyncAt?: Date | null | undefined;
  plan: BillingPlan;
  priceId?: string | null | undefined;
  profileId: string;
  stripeCustomerId?: string | null | undefined;
  stripeSubscriptionId?: string | null | undefined;
  subscriptionStatus: BillingSubscriptionStatus;
};

/**
 * Reads the billing subscription row for one profile.
 *
 * @param profileId Profile identifier.
 * @returns Local billing state or `null` when the profile is still free.
 */
export async function findBillingSubscriptionByProfileId(
  profileId: string,
): Promise<BillingSubscriptionSummary | null> {
  return prisma.billingSubscription.findUnique({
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
 * Creates or updates local billing state for a profile.
 *
 * @param input Normalized local subscription state.
 * @returns Persisted local billing state.
 */
export async function upsertBillingSubscription(
  input: PersistBillingSubscriptionInput,
): Promise<BillingSubscriptionSummary> {
  return upsertBillingSubscriptionInTransaction(prisma, input);
}

/**
 * Creates or updates local billing state inside an existing transaction.
 *
 * @param transaction Prisma client or transaction client.
 * @param input Normalized local subscription state.
 * @returns Persisted local billing state.
 */
export async function upsertBillingSubscriptionInTransaction(
  transaction: Prisma.TransactionClient | typeof prisma,
  input: PersistBillingSubscriptionInput,
): Promise<BillingSubscriptionSummary> {
  return transaction.billingSubscription.upsert({
    where: { profileId: input.profileId },
    create: getBillingSubscriptionCreateData(input),
    update: getBillingSubscriptionUpdateData(input),
    select: billingSubscriptionSelect,
  });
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
  const [
    portfolioAccountCount,
    portfolioPositionCount,
    portfolioTransactionCount,
    taxHistoryEntryCount,
    valuationCount,
  ] = await prisma.$transaction([
    prisma.portfolioAccount.count({ where: { profileId } }),
    prisma.portfolioPosition.count({
      where: { portfolioAccount: { profileId } },
    }),
    prisma.portfolioTransaction.count({
      where: { portfolioAccount: { profileId } },
    }),
    prisma.portfolioTaxLot.count({
      where: { portfolioAccount: { profileId } },
    }),
    prisma.portfolioValuationSnapshot.count({
      where: {
        portfolioPosition: {
          portfolioAccount: {
            profileId,
          },
        },
      },
    }),
  ]);

  return {
    portfolioAccountCount,
    portfolioPositionCount,
    portfolioTransactionCount,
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
  };
}
