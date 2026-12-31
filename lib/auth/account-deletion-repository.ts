/**
 * @fileoverview Account deletion repository used by settings server actions.
 *
 * It centralizes the destructive data-removal order so account deletion stays
 * atomic and does not rely on implicit cascade behavior across financial data.
 */

import 'server-only';
import { isLegacyBillingEnabled } from '@/lib/config/private-app-mode';
import {
  invalidateAccountCachesForProfile,
  invalidateDashboardCachesForProfile,
} from '@/lib/cache/portfolio-cache-invalidation';

import type { Prisma } from '@/lib/generated/prisma/client';
import { deleteBillingSubscriptionByProfileIdInTransaction } from '@/lib/billing/billing-repository';
import { eraseStripeCustomerForProfile } from '@/lib/billing/stripe-customer-erasure';
import { cancelBillingSubscriptionForProfile } from '@/lib/billing/subscription-cancellation';
import { deletePrismaPortfolioCorporateActionsByProfileIdInTransaction } from '@/lib/portfolio/portfolio-corporate-action-repository';
import { deletePrismaPortfolioAccountsByProfileIdInTransaction } from '@/lib/portfolio/portfolio-account-repository';
import { deletePrismaPortfolioPositionsByProfileIdInTransaction } from '@/lib/portfolio/portfolio-position-repository';
import { deletePrismaPortfolioTransactionsByProfileIdInTransaction } from '@/lib/portfolio/portfolio-transaction-repository';
import { deletePrismaPortfolioValuationSnapshotsByProfileIdInTransaction } from '@/lib/portfolio/portfolio-valuation-repository';
import { deletePrismaPortfolioImportBatchesByProfileIdInTransaction } from '@/lib/portfolio/imports/portfolio-import-repository';
import { deletePrismaPortfolioTaxImportBatchesByProfileIdInTransaction } from '@/lib/portfolio/tax/imports/portfolio-tax-import-repository';
import { deletePrismaPortfolioTaxLotsByProfileIdInTransaction } from '@/lib/portfolio/tax/lots/portfolio-tax-lot-repository';
import { anonymizeLegalAcceptancesForDeletedAccountInTransaction } from '@/lib/legal/legal-acceptance-repository';
import { prisma } from '@/lib/prisma';

export type DeleteUserAccountInput = {
  cancelBillingSubscription?: boolean | undefined;
  email: string;
  profileId: string;
  userId: string;
};

export type DeleteUserAccountResult =
  | { ok: true }
  | { code: 'missing-user' | 'subscription-cancel-failed'; ok: false };

/**
 * Deletes or anonymizes all data owned by one authenticated account in a single
 * transaction. Financial data and active sessions are removed; the User/Profile
 * shell is kept only as an anonymized tombstone for operational integrity.
 *
 * @param input Current authenticated user/profile identity.
 * @returns Success when the active user was found and deleted.
 */
export async function deleteUserAccount(input: DeleteUserAccountInput) {
  const deletedAt = new Date();
  if (isLegacyBillingEnabled()) {
    // Only the commercial lifecycle may call Stripe. Authorize the exact
    // account before issuing any remote, irreversible request.
    const active = await prisma.user.findFirst({
      where: {
        id: input.userId,
        profileId: input.profileId,
        deletedAt: null,
        profile: { deletedAt: null },
      },
      select: { id: true },
    });
    if (!active) return { code: 'missing-user', ok: false } as const;
    const cancellationResult =
      input.cancelBillingSubscription === false
        ? ({ canceled: false, ok: true } as const)
        : await cancelBillingSubscriptionForProfile(input.profileId);

    if (!cancellationResult.ok) {
      return { code: 'subscription-cancel-failed', ok: false } as const;
    }

    await eraseStripeCustomerForProfile(input.profileId);
  }

  const result = await prisma.$transaction((transaction) =>
    deleteUserAccountInTransaction(transaction, { ...input, deletedAt }),
  );

  if (!result.ok) return result;
  await result.invalidateCaches();
  return { ok: true } as const satisfies DeleteUserAccountResult;
}

/**
 * Deletes or anonymizes one active user's data inside a caller-owned
 * transaction.
 *
 * @param transaction Prisma transaction client that may already hold policy
 * locks on the target user.
 * @param input Current user/profile identity and deletion timestamp.
 * @returns A cache eviction callback to run after committing the erasure, or a missing user.
 */
export async function deleteUserAccountInTransaction(
  transaction: Prisma.TransactionClient,
  input: DeleteUserAccountInput & { deletedAt: Date },
) {
  // Match admin mutations' lock ordering when self-deletion races a ban.
  const [active] = await transaction.$queryRaw<
    { id: string }[]
  >`SELECT id FROM "User" WHERE id = ${input.userId} AND "profileId" = ${input.profileId} AND "deletedAt" IS NULL FOR UPDATE`;
  if (!active) return { code: 'missing-user', ok: false } as const;
  // Serialize against aggregate publication, which takes the same live-profile
  // lock. A retained tombstone will no longer qualify for new publications.
  const [locked] = await transaction.$queryRaw<
    { id: string }[]
  >`SELECT id FROM "Profile" WHERE id = ${input.profileId} AND "deletedAt" IS NULL FOR UPDATE`;
  if (!locked) return { code: 'missing-user', ok: false } as const;
  const user = await transaction.user.findFirst({
    where: {
      deletedAt: null,
      id: input.userId,
      profileId: input.profileId,
    },
    select: {
      email: true,
      id: true,
      profileId: true,
      profile: {
        select: {
          id: true,
          displayName: true,
          portfolioAccounts: { select: { id: true } },
          taxCapitalLossCarryforwardAmount: true,
          taxCapitalLossCarryforwardTaxYear: true,
          taxCapitalLossCarryforwards: {
            orderBy: { taxYear: 'asc' },
            select: { amount: true, notes: true, taxYear: true },
          },
          taxHouseholdStatus: true,
          taxMarginalIncomeRate: true,
        },
      },
    },
  });

  if (!user) {
    return { code: 'missing-user', ok: false } as const;
  }

  await transaction.session.deleteMany({
    where: { userId: user.id },
  });
  await transaction.account.deleteMany({
    where: { userId: user.id },
  });

  await transaction.profileCapitalLossCarryforward.deleteMany({
    where: { profileId: user.profileId },
  });
  await deletePrismaPortfolioTaxLotsByProfileIdInTransaction(
    transaction,
    user.profileId,
  );
  await deletePrismaPortfolioTaxImportBatchesByProfileIdInTransaction(
    transaction,
    user.profileId,
  );
  await deletePrismaPortfolioImportBatchesByProfileIdInTransaction(
    transaction,
    user.profileId,
  );
  await deletePrismaPortfolioValuationSnapshotsByProfileIdInTransaction(
    transaction,
    user.profileId,
  );
  await deletePrismaPortfolioTransactionsByProfileIdInTransaction(
    transaction,
    user.profileId,
  );
  // Splits reference their positions with ON DELETE RESTRICT.
  await deletePrismaPortfolioCorporateActionsByProfileIdInTransaction(
    transaction,
    user.profileId,
  );
  await deletePrismaPortfolioPositionsByProfileIdInTransaction(
    transaction,
    user.profileId,
  );
  await deletePrismaPortfolioAccountsByProfileIdInTransaction(
    transaction,
    user.profileId,
  );
  await deleteBillingSubscriptionByProfileIdInTransaction(
    transaction,
    user.profileId,
  );
  await anonymizeLegalAcceptancesForDeletedAccountInTransaction(transaction, {
    deletedAt: input.deletedAt,
    profileId: user.profileId,
    userId: user.id,
  });

  await transaction.user.update({
    where: { id: user.id },
    data: {
      deletedAt: input.deletedAt,
      email: null,
      emailVerified: null,
      image: null,
      name: null,
    },
  });
  await transaction.profile.update({
    where: { id: user.profileId },
    data: {
      deletedAt: input.deletedAt,
      displayName: null,
      taxCapitalLossCarryforwardAmount: null,
      taxCapitalLossCarryforwardTaxYear: null,
      taxHouseholdStatus: null,
      taxMarginalIncomeRate: null,
    },
  });

  // Delete after the profile update holds its row lock: concurrent journey
  // claims either finish before this erasure or observe the deleted profile.
  await transaction.analyticsJourney.deleteMany({
    where: { profileId: user.profileId },
  });

  // Profile survives as a tombstone, so these rows cannot rely on cascade.
  await transaction.portfolioProfileAnalyticsAggregate.deleteMany({
    where: { profileId: user.profileId },
  });
  await transaction.portfolioProfileTimelineAggregate.deleteMany({
    where: { profileId: user.profileId },
  });

  const { portfolioAccounts, ...profile } = user.profile;
  return {
    ok: true,
    async invalidateCaches() {
      await Promise.all([
        invalidateDashboardCachesForProfile({
          ...profile,
          taxCapitalLossCarryforwardAmount:
            profile.taxCapitalLossCarryforwardAmount?.toString() ?? null,
          taxCapitalLossCarryforwards: profile.taxCapitalLossCarryforwards.map(
            (row) => ({ ...row, amount: row.amount.toString() }),
          ),
        }),
        ...portfolioAccounts.map(({ id }) =>
          invalidateAccountCachesForProfile({
            profileId: profile.id,
            accountId: id,
          }),
        ),
      ]);
    },
  } as const;
}
