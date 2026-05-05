/**
 * @fileoverview Prisma-backed portfolio valuation snapshot repository helpers.
 */

import 'server-only';

import { prisma } from '@/lib/prisma';
import type {
  PortfolioPositionAssetType,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';

import type {
  PersistPortfolioValuationSnapshotInput,
  UpdatePortfolioValuationSnapshotPersistenceResult,
} from './portfolio-valuations';
import { getActivePortfolioAccountOwnershipFilter } from './portfolio-account-access-repository';

/**
 * Lists valuation snapshots for one profile-owned account in reverse
 * chronological order.
 *
 * @param profileId Identifier of the profile that must own the account.
 * @param accountId Identifier of the account whose position valuations should
 * be listed.
 * @returns Persisted valuation snapshots enriched with position metadata.
 */
export async function listPrismaPortfolioValuationSnapshotsByAccountIdForProfile(
  profileId: string,
  accountId: string,
): Promise<PortfolioValuationSnapshotSummary[]> {
  const snapshots = await prisma.portfolioValuationSnapshot.findMany({
    where: {
      portfolioPosition: {
        portfolioAccountId: accountId,
        portfolioAccount: {
          profileId,
        },
      },
    },
    orderBy: [{ valuedAt: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
    select: portfolioValuationSnapshotSelect,
  });

  return snapshots.map(mapPortfolioValuationSnapshotRecord);
}

/**
 * Creates or updates the manual daily valuation snapshot for an existing
 * position.
 *
 * @param input Normalized valuation payload ready for persistence.
 * @returns The created or updated valuation snapshot summary row.
 */
export async function upsertPrismaPortfolioValuationSnapshot(
  input: PersistPortfolioValuationSnapshotInput,
): Promise<PortfolioValuationSnapshotSummary> {
  const snapshot = await prisma.portfolioValuationSnapshot.upsert({
    where: {
      portfolioPositionId_valuedAt: {
        portfolioPositionId: input.portfolioPositionId,
        valuedAt: input.valuedAt,
      },
    },
    create: {
      portfolioPositionId: input.portfolioPositionId,
      source: input.source,
      valuedAt: input.valuedAt,
      value: input.value,
    },
    update: {
      source: input.source,
      value: input.value,
    },
    select: portfolioValuationSnapshotSelect,
  });

  return mapPortfolioValuationSnapshotRecord(snapshot);
}

/**
 * Finds one valuation snapshot only when it still belongs to the targeted
 * account and authenticated profile.
 *
 * @param profileId Identifier of the current authenticated profile.
 * @param accountId Identifier of the targeted account.
 * @param snapshotId Identifier of the valuation snapshot to load.
 * @returns The matching valuation snapshot summary, or `null` when ownership
 * does not match.
 */
export async function findPrismaPortfolioValuationSnapshotByIdForProfileAndAccount(
  profileId: string,
  accountId: string,
  snapshotId: string,
): Promise<PortfolioValuationSnapshotSummary | null> {
  const snapshot = await prisma.portfolioValuationSnapshot.findFirst({
    where: {
      id: snapshotId,
      portfolioPosition: {
        isArchived: false,
        portfolioAccountId: accountId,
        portfolioAccount: {
          ...getActivePortfolioAccountOwnershipFilter(profileId),
        },
      },
    },
    select: portfolioValuationSnapshotSelect,
  });

  return snapshot ? mapPortfolioValuationSnapshotRecord(snapshot) : null;
}

/**
 * Updates the persisted date or value of one manual valuation snapshot. When
 * another snapshot already owns the target position/date pair, it is removed
 * so the edited snapshot remains the single daily value.
 *
 * @param snapshotId Identifier of the valuation snapshot to update.
 * @param input Normalized valuation payload ready for persistence.
 * @returns The updated valuation snapshot summary row and any merged snapshot
 * identifiers removed during the update.
 */
export async function updatePrismaPortfolioValuationSnapshot(
  snapshotId: string,
  input: Pick<
    PersistPortfolioValuationSnapshotInput,
    'portfolioPositionId' | 'valuedAt' | 'value'
  >,
): Promise<UpdatePortfolioValuationSnapshotPersistenceResult> {
  return prisma.$transaction(async (transaction) => {
    const conflictingSnapshot =
      await transaction.portfolioValuationSnapshot.findFirst({
        where: {
          id: {
            not: snapshotId,
          },
          portfolioPositionId: input.portfolioPositionId,
          valuedAt: input.valuedAt,
        },
        select: {
          id: true,
        },
      });

    const deletedSnapshotIds = conflictingSnapshot
      ? [conflictingSnapshot.id]
      : [];

    if (conflictingSnapshot) {
      await transaction.portfolioValuationSnapshot.delete({
        where: {
          id: conflictingSnapshot.id,
        },
      });
    }

    const snapshot = await transaction.portfolioValuationSnapshot.update({
      where: {
        id: snapshotId,
      },
      data: {
        valuedAt: input.valuedAt,
        value: input.value,
      },
      select: portfolioValuationSnapshotSelect,
    });

    return {
      deletedSnapshotIds,
      snapshot: mapPortfolioValuationSnapshotRecord(snapshot),
    };
  });
}

type DeletePrismaPortfolioValuationSnapshotInput = {
  accountId: string;
  profileId: string;
  snapshotId: string;
};

/**
 * Deletes one persisted valuation snapshot when it still belongs to an active
 * position inside an active account owned by the current profile.
 *
 * @param input Scoped valuation snapshot deletion identifiers.
 * @returns `true` when a row was deleted, otherwise `false`.
 */
export async function deletePrismaPortfolioValuationSnapshot(
  input: DeletePrismaPortfolioValuationSnapshotInput,
) {
  const result = await prisma.portfolioValuationSnapshot.deleteMany({
    where: {
      id: input.snapshotId,
      portfolioPosition: {
        isArchived: false,
        portfolioAccountId: input.accountId,
        portfolioAccount: {
          ...getActivePortfolioAccountOwnershipFilter(input.profileId),
        },
      },
    },
  });

  return result.count > 0;
}

/**
 * Counts how many valuation snapshots still reference one position.
 *
 * @param positionId Identifier of the position shell to inspect.
 * @returns Number of persisted valuation snapshots linked to the position.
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

const portfolioValuationSnapshotSelect = {
  id: true,
  source: true,
  value: true,
  valuedAt: true,
  createdAt: true,
  updatedAt: true,
  portfolioPosition: {
    select: {
      id: true,
      label: true,
      symbol: true,
      assetType: true,
    },
  },
} as const;

/**
 * Keeps the repository return type explicit and normalizes decimal fields into
 * stable string values.
 *
 * @param snapshot Raw Prisma-selected valuation snapshot row.
 * @returns The shared portfolio valuation snapshot summary shape.
 */
function mapPortfolioValuationSnapshotRecord(snapshot: {
  createdAt: Date;
  id: string;
  portfolioPosition: {
    assetType: PortfolioPositionAssetType;
    id: string;
    label: string;
    symbol: string | null;
  };
  source: PortfolioValuationSnapshotSummary['source'];
  updatedAt: Date;
  valuedAt: Date;
  value: unknown;
}): PortfolioValuationSnapshotSummary {
  return {
    id: snapshot.id,
    portfolioPositionId: snapshot.portfolioPosition.id,
    positionAssetType: snapshot.portfolioPosition.assetType,
    positionLabel: snapshot.portfolioPosition.label,
    positionSymbol: snapshot.portfolioPosition.symbol,
    source: snapshot.source,
    value: normalizeDecimalString(snapshot.value),
    valuedAt: snapshot.valuedAt,
    createdAt: snapshot.createdAt,
    updatedAt: snapshot.updatedAt,
  };
}

function normalizeDecimalString(value: unknown) {
  return String(value).replace(/(?:\.0+|(\.\d*?[1-9])0+)$/, '$1');
}
