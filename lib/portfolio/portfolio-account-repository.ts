/**
 * @fileoverview Prisma-backed portfolio-account repository helpers.
 */

import 'server-only';

import { prisma } from '@/lib/prisma';
import type {
  PortfolioAccountDetail,
  PortfolioAccountSummary,
} from '@/lib/types/portfolio';

import type {
  PersistPortfolioAccountInput,
  UpdatePersistPortfolioAccountInput,
} from './portfolio-accounts';
import { getActivePortfolioAccountOwnershipFilter } from './portfolio-account-access-repository';

/**
 * Lists active portfolio accounts for a single profile in stable UI order.
 *
 * @param profileId Persisted profile owner whose accounts should be listed.
 * @returns Active investment accounts sorted for stable dashboard rendering.
 */
export async function listPrismaActivePortfolioAccountsByProfileId(
  profileId: string,
): Promise<PortfolioAccountSummary[]> {
  return prisma.portfolioAccount.findMany({
    where: {
      ...getActivePortfolioAccountOwnershipFilter(profileId),
    },
    orderBy: [{ createdAt: 'asc' }],
    select: portfolioAccountSelect,
  });
}

/**
 * Backward-compatible active account listing helper.
 */
export const listPrismaPortfolioAccountsByProfileId =
  listPrismaActivePortfolioAccountsByProfileId;

/**
 * Lists archived portfolio accounts for a single profile in stable UI order.
 *
 * @param profileId Persisted profile owner whose archived accounts should be
 * listed.
 * @returns Archived investment accounts sorted for stable dashboard rendering.
 */
export async function listPrismaArchivedPortfolioAccountsByProfileId(
  profileId: string,
): Promise<PortfolioAccountSummary[]> {
  return prisma.portfolioAccount.findMany({
    where: {
      profileId,
      isArchived: true,
    },
    orderBy: [{ updatedAt: 'desc' }, { createdAt: 'asc' }],
    select: portfolioAccountSelect,
  });
}

/**
 * Reads one active portfolio account for a given profile.
 *
 * @param profileId Persisted profile owner who must own the account.
 * @param accountId Candidate account identifier.
 * @returns One active account detail row or `null` when inaccessible.
 */
export async function findPrismaPortfolioAccountByIdForProfile(
  profileId: string,
  accountId: string,
): Promise<PortfolioAccountDetail | null> {
  return prisma.portfolioAccount.findFirst({
    where: {
      id: accountId,
      ...getActivePortfolioAccountOwnershipFilter(profileId),
    },
    select: portfolioAccountSelect,
  });
}

/**
 * Reads one portfolio account for a given profile regardless of archive state.
 *
 * @param profileId Persisted profile owner who must own the account.
 * @param accountId Candidate account identifier.
 * @returns One account detail row or `null` when inaccessible.
 */
export async function findPrismaPortfolioAccountByIdForProfileIncludingArchived(
  profileId: string,
  accountId: string,
): Promise<PortfolioAccountDetail | null> {
  return prisma.portfolioAccount.findFirst({
    where: {
      id: accountId,
      profileId,
    },
    select: portfolioAccountSelect,
  });
}

/**
 * Reads one archived portfolio account for restore actions.
 *
 * @param profileId Persisted profile owner who must own the account.
 * @param accountId Candidate archived account identifier.
 * @returns Minimal archived account row or `null` when inaccessible.
 */
export async function findPrismaArchivedPortfolioAccountByIdForProfile(
  profileId: string,
  accountId: string,
): Promise<{ id: string; name: string } | null> {
  return prisma.portfolioAccount.findFirst({
    where: {
      id: accountId,
      profileId,
      isArchived: true,
    },
    select: {
      id: true,
      name: true,
    },
  });
}

/**
 * Persists a new portfolio account for a profile.
 *
 * @param input Normalized account payload ready for persistence.
 * @returns The created account summary row used by the UI.
 */
export async function createPrismaPortfolioAccount(
  input: PersistPortfolioAccountInput,
): Promise<PortfolioAccountSummary> {
  return prisma.portfolioAccount.create({
    data: {
      profileId: input.profileId,
      name: input.name,
      kind: input.kind,
      institution: input.institution,
      currency: input.currency,
    },
    select: portfolioAccountSelect,
  });
}

/**
 * Updates one existing portfolio account.
 *
 * @param input Normalized account update payload ready for persistence.
 * @returns The updated account summary row used by the UI.
 */
export async function updatePrismaPortfolioAccount(
  input: UpdatePersistPortfolioAccountInput,
): Promise<PortfolioAccountSummary> {
  return prisma.portfolioAccount.update({
    where: {
      id: input.accountId,
    },
    data: {
      name: input.name,
      kind: input.kind,
      institution: input.institution,
    },
    select: portfolioAccountSelect,
  });
}

/**
 * Archives one existing portfolio account.
 *
 * @param accountId Identifier of the account that should leave active lists.
 */
export async function archivePrismaPortfolioAccount(
  accountId: string,
): Promise<void> {
  await prisma.portfolioAccount.update({
    where: {
      id: accountId,
    },
    data: {
      isArchived: true,
    },
  });
}

/**
 * Restores one archived portfolio account to active lists.
 *
 * @param accountId Identifier of the account that should become active again.
 */
export async function restorePrismaPortfolioAccount(
  accountId: string,
): Promise<void> {
  await prisma.portfolioAccount.update({
    where: {
      id: accountId,
    },
    data: {
      isArchived: false,
    },
  });
}

/**
 * Counts persisted data that makes permanent account deletion unsafe.
 *
 * @param accountId Candidate archived account identifier.
 * @returns Number of linked positions, transactions, and valuation snapshots.
 */
export async function countPrismaPortfolioAccountLinkedData(
  accountId: string,
): Promise<number> {
  const [positionsCount, transactionsCount, valuationSnapshotsCount] =
    await prisma.$transaction([
      prisma.portfolioPosition.count({
        where: {
          portfolioAccountId: accountId,
        },
      }),
      prisma.portfolioTransaction.count({
        where: {
          portfolioAccountId: accountId,
        },
      }),
      prisma.portfolioValuationSnapshot.count({
        where: {
          portfolioPosition: {
            portfolioAccountId: accountId,
          },
        },
      }),
    ]);

  return positionsCount + transactionsCount + valuationSnapshotsCount;
}

/**
 * Counts persisted linked data for several portfolio accounts in bulk.
 *
 * @param accountIds Candidate archived account identifiers.
 * @returns Map keyed by account id with positions, transactions, and valuation
 * snapshot counts summed for each account.
 */
export async function countPrismaPortfolioAccountsLinkedData(
  accountIds: readonly string[],
): Promise<Map<string, number>> {
  if (accountIds.length === 0) {
    return new Map();
  }

  const [positions, transactions, valuationSnapshots] =
    await prisma.$transaction([
      prisma.portfolioPosition.findMany({
        where: {
          portfolioAccountId: {
            in: [...accountIds],
          },
        },
        select: {
          portfolioAccountId: true,
        },
      }),
      prisma.portfolioTransaction.findMany({
        where: {
          portfolioAccountId: {
            in: [...accountIds],
          },
        },
        select: {
          portfolioAccountId: true,
        },
      }),
      prisma.portfolioValuationSnapshot.findMany({
        where: {
          portfolioPosition: {
            portfolioAccountId: {
              in: [...accountIds],
            },
          },
        },
        select: {
          portfolioPosition: {
            select: {
              portfolioAccountId: true,
            },
          },
        },
      }),
    ]);
  const linkedDataCounts = new Map(
    accountIds.map((accountId) => [accountId, 0]),
  );

  for (const position of positions) {
    linkedDataCounts.set(
      position.portfolioAccountId,
      (linkedDataCounts.get(position.portfolioAccountId) ?? 0) + 1,
    );
  }

  for (const transaction of transactions) {
    linkedDataCounts.set(
      transaction.portfolioAccountId,
      (linkedDataCounts.get(transaction.portfolioAccountId) ?? 0) + 1,
    );
  }

  for (const snapshot of valuationSnapshots) {
    const accountId = snapshot.portfolioPosition.portfolioAccountId;
    linkedDataCounts.set(accountId, (linkedDataCounts.get(accountId) ?? 0) + 1);
  }

  return linkedDataCounts;
}

/**
 * Permanently deletes one existing portfolio account.
 *
 * @param accountId Identifier of the already-policy-checked account.
 */
export async function deletePrismaPortfolioAccount(
  accountId: string,
): Promise<void> {
  await prisma.portfolioAccount.delete({
    where: {
      id: accountId,
    },
  });
}

const portfolioAccountSelect = {
  id: true,
  name: true,
  kind: true,
  institution: true,
  currency: true,
  isArchived: true,
  createdAt: true,
  updatedAt: true,
} as const;
