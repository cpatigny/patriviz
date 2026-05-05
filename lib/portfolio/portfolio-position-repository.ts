/**
 * @fileoverview Prisma-backed portfolio-position repository helpers.
 */

import 'server-only';

import { prisma } from '@/lib/prisma';
import type { PortfolioPositionSummary } from '@/lib/types/portfolio';

import type {
  PersistPortfolioPositionInput,
  UpdatePersistPortfolioPositionInput,
} from './portfolio-positions';
import { getActivePortfolioAccountOwnershipFilter } from './portfolio-account-access-repository';

/**
 * Lists positions for one profile-owned account in stable UI order.
 *
 * @param profileId Identifier of the profile that must own the account.
 * @param accountId Identifier of the account whose position shells should be
 * listed.
 * @returns Persisted positions mapped into the shared summary shape.
 */
export async function listPrismaPortfolioPositionsByAccountIdForProfile(
  profileId: string,
  accountId: string,
): Promise<PortfolioPositionSummary[]> {
  const positions = await prisma.portfolioPosition.findMany({
    where: {
      portfolioAccountId: accountId,
      portfolioAccount: {
        profileId,
      },
    },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: portfolioPositionSelect,
  });

  return positions.map(mapPortfolioPositionRecord);
}

/**
 * Finds one position that belongs to the current profile and account.
 *
 * @param profileId Persisted profile owner who must own the account.
 * @param accountId Candidate investment account identifier.
 * @param positionId Candidate position identifier linked to that account.
 * @returns The linked position shell or `null` when inaccessible.
 */
export async function findPrismaPortfolioPositionByIdForProfileAndAccount(
  profileId: string,
  accountId: string,
  positionId: string,
) {
  return prisma.portfolioPosition.findFirst({
    where: {
      id: positionId,
      isArchived: false,
      portfolioAccountId: accountId,
      portfolioAccount: {
        ...getActivePortfolioAccountOwnershipFilter(profileId),
      },
    },
    select: {
      id: true,
      portfolioAccountId: true,
      label: true,
      symbol: true,
      isin: true,
      assetType: true,
    },
  });
}

/**
 * Finds one archived position that belongs to the current profile and account.
 *
 * @param profileId Persisted profile owner who must own the account.
 * @param accountId Candidate investment account identifier.
 * @param positionId Candidate archived position identifier.
 * @returns The linked archived position shell or `null` when inaccessible.
 */
export async function findPrismaArchivedPortfolioPositionByIdForProfileAndAccount(
  profileId: string,
  accountId: string,
  positionId: string,
) {
  return prisma.portfolioPosition.findFirst({
    where: {
      id: positionId,
      isArchived: true,
      portfolioAccountId: accountId,
      portfolioAccount: {
        ...getActivePortfolioAccountOwnershipFilter(profileId),
      },
    },
    select: {
      id: true,
      portfolioAccountId: true,
    },
  });
}

/**
 * Persists a new manual position for one investment account.
 *
 * @param input Normalized position shell payload ready for persistence.
 * @returns The created position summary row.
 */
export async function createPrismaPortfolioPosition(
  input: PersistPortfolioPositionInput,
): Promise<PortfolioPositionSummary> {
  const position = await prisma.portfolioPosition.create({
    data: {
      portfolioAccountId: input.portfolioAccountId,
      label: input.label,
      symbol: input.symbol,
      isin: input.isin,
      assetType: input.assetType,
    },
    select: portfolioPositionSelect,
  });

  return mapPortfolioPositionRecord(position);
}

/**
 * Archives one existing position shell while preserving its history.
 *
 * @param positionId Identifier of the position shell to archive.
 * @returns The archived position summary row.
 */
export async function archivePrismaPortfolioPosition(
  positionId: string,
): Promise<PortfolioPositionSummary> {
  const position = await prisma.portfolioPosition.update({
    where: {
      id: positionId,
    },
    data: {
      isArchived: true,
    },
    select: portfolioPositionSelect,
  });

  return mapPortfolioPositionRecord(position);
}

/**
 * Restores one archived position shell to the followed list.
 *
 * @param positionId Identifier of the position shell to restore.
 * @returns The restored position summary row.
 */
export async function restorePrismaPortfolioPosition(
  positionId: string,
): Promise<PortfolioPositionSummary> {
  const position = await prisma.portfolioPosition.update({
    where: {
      id: positionId,
    },
    data: {
      isArchived: false,
    },
    select: portfolioPositionSelect,
  });

  return mapPortfolioPositionRecord(position);
}

/**
 * Updates one existing position shell.
 *
 * @param input Normalized position update payload ready for persistence.
 * @returns The updated position summary row.
 */
export async function updatePrismaPortfolioPosition(
  input: UpdatePersistPortfolioPositionInput,
): Promise<PortfolioPositionSummary> {
  const position = await prisma.portfolioPosition.update({
    where: {
      id: input.positionId,
    },
    data: {
      label: input.label,
      symbol: input.symbol,
      isin: input.isin,
      assetType: input.assetType,
    },
    select: portfolioPositionSelect,
  });

  return mapPortfolioPositionRecord(position);
}

/**
 * Deletes one manual position.
 *
 * @param positionId Identifier of the position shell to delete.
 */
export async function deletePrismaPortfolioPosition(positionId: string) {
  await prisma.portfolioPosition.delete({
    where: {
      id: positionId,
    },
  });
}

/**
 * Counts how many transactions still reference one position.
 *
 * @param positionId Identifier of the position shell to inspect.
 * @returns Number of persisted transactions still linked to the position.
 */
export async function countPrismaPortfolioTransactionsForPosition(
  positionId: string,
) {
  return prisma.portfolioTransaction.count({
    where: {
      portfolioPositionId: positionId,
    },
  });
}

/**
 * Counts how many valuation snapshots still reference one position.
 *
 * @param positionId Identifier of the position shell to inspect.
 * @returns Number of persisted valuation snapshots still linked to the
 * position.
 */
export async function countPrismaPortfolioValuationSnapshotsForPosition(
  positionId: string,
) {
  return prisma.portfolioValuationSnapshot.count({
    where: {
      portfolioPositionId: positionId,
    },
  });
}

const portfolioPositionSelect = {
  id: true,
  label: true,
  symbol: true,
  isin: true,
  assetType: true,
  isArchived: true,
  createdAt: true,
  updatedAt: true,
} as const;

/**
 * Keeps the repository return type explicit even though the current Prisma
 * select already matches the shared position summary shape.
 *
 * @param position Raw Prisma-selected position row.
 * @returns The shared portfolio position summary shape.
 */
function mapPortfolioPositionRecord(
  position: PortfolioPositionSummary,
): PortfolioPositionSummary {
  return position;
}
