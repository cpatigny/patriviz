/**
 * @fileoverview Account deletion repository used by settings server actions.
 *
 * It centralizes the destructive data-removal order so account deletion stays
 * atomic and does not rely on implicit cascade behavior across financial data.
 */

import 'server-only';

import { deletePrismaPortfolioAccountsByProfileIdInTransaction } from '@/lib/portfolio/portfolio-account-repository';
import { deletePrismaPortfolioPositionsByProfileIdInTransaction } from '@/lib/portfolio/portfolio-position-repository';
import { deletePrismaPortfolioTransactionsByProfileIdInTransaction } from '@/lib/portfolio/portfolio-transaction-repository';
import { deletePrismaPortfolioValuationSnapshotsByProfileIdInTransaction } from '@/lib/portfolio/portfolio-valuation-repository';
import { deletePrismaPortfolioImportBatchesByProfileIdInTransaction } from '@/lib/portfolio/imports/portfolio-import-repository';
import { deletePrismaPortfolioTaxImportBatchesByProfileIdInTransaction } from '@/lib/portfolio/tax/imports/portfolio-tax-import-repository';
import { deletePrismaPortfolioTaxLotsByProfileIdInTransaction } from '@/lib/portfolio/tax/lots/portfolio-tax-lot-repository';
import { prisma } from '@/lib/prisma';

import { normalizeEmail } from './email';

export type AccountDeletionReadiness = {
  lastSensitiveAuthAt: Date | null;
};

export type DeleteUserAccountInput = {
  email: string;
  profileId: string;
  userId: string;
};

export type DeleteUserAccountResult =
  | { ok: true }
  | { code: 'missing-user'; ok: false };

/**
 * Updates the persisted timestamp proving the user recently completed the
 * identity provider flow used for sensitive account actions.
 *
 * @param email Authenticated email returned by the identity provider.
 * @returns Number of active user rows updated.
 */
export async function markSensitiveAuthCompletedByEmail(email: string) {
  const normalizedEmail = normalizeEmail(email);

  if (!normalizedEmail) {
    return 0;
  }

  const result = await prisma.user.updateMany({
    where: {
      deletedAt: null,
      email: normalizedEmail,
    },
    data: {
      lastSensitiveAuthAt: new Date(),
    },
  });

  return result.count;
}

/**
 * Reads the sensitive-action readiness fields for the current active user.
 *
 * @param userId Current authenticated user id.
 * @returns Readiness data, or null when the active user no longer exists.
 */
export async function findAccountDeletionReadinessByUserId(userId: string) {
  const user = await prisma.user.findFirst({
    where: {
      deletedAt: null,
      id: userId,
      profile: {
        deletedAt: null,
      },
    },
    select: {
      lastSensitiveAuthAt: true,
    },
  });

  return user satisfies AccountDeletionReadiness | null;
}

/**
 * Consumes a recent sensitive-authentication timestamp so the same step-up
 * verification cannot be reused after a destructive attempt starts.
 *
 * @param userId Current authenticated user id.
 * @returns Number of active user rows whose timestamp was cleared.
 */
export async function consumeSensitiveAuthByUserId(userId: string) {
  const result = await prisma.user.updateMany({
    where: {
      deletedAt: null,
      id: userId,
      lastSensitiveAuthAt: {
        not: null,
      },
      profile: {
        deletedAt: null,
      },
    },
    data: {
      lastSensitiveAuthAt: null,
    },
  });

  return result.count;
}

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

  const result = await prisma.$transaction(async (transaction) => {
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
    await deletePrismaPortfolioPositionsByProfileIdInTransaction(
      transaction,
      user.profileId,
    );
    await deletePrismaPortfolioAccountsByProfileIdInTransaction(
      transaction,
      user.profileId,
    );

    await transaction.user.update({
      where: { id: user.id },
      data: {
        deletedAt,
        email: null,
        emailVerified: null,
        image: null,
        lastSensitiveAuthAt: null,
        name: null,
      },
    });
    await transaction.profile.update({
      where: { id: user.profileId },
      data: {
        deletedAt,
        displayName: null,
        taxCapitalLossCarryforwardAmount: null,
        taxCapitalLossCarryforwardTaxYear: null,
        taxHouseholdStatus: null,
        taxMarginalIncomeRate: null,
      },
    });

    return { ok: true } as const;
  });

  return result satisfies DeleteUserAccountResult;
}
