/**
 * @fileoverview Prisma-backed portfolio valuation snapshot repository helpers.
 */

import 'server-only';

import { prisma } from '@/lib/prisma';
import type {
  PortfolioPositionAssetType,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';

import type { PersistPortfolioValuationSnapshotInput } from './portfolio-valuations';

/**
 * Lists valuation snapshots for one account in reverse chronological order.
 *
 * @param accountId Identifier of the account whose position valuations should
 * be listed.
 * @returns Persisted valuation snapshots enriched with position metadata.
 */
export async function listPrismaPortfolioValuationSnapshotsByAccountId(
  accountId: string,
): Promise<PortfolioValuationSnapshotSummary[]> {
  const snapshots = await prisma.portfolioValuationSnapshot.findMany({
    where: {
      portfolioPosition: {
        portfolioAccountId: accountId,
      },
    },
    orderBy: [{ valuedAt: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
    select: portfolioValuationSnapshotSelect,
  });

  return snapshots.map(mapPortfolioValuationSnapshotRecord);
}

/**
 * Persists one manual valuation snapshot for an existing position.
 *
 * @param input Normalized valuation payload ready for persistence.
 * @returns The created valuation snapshot summary row.
 */
export async function createPrismaPortfolioValuationSnapshot(
  input: PersistPortfolioValuationSnapshotInput,
): Promise<PortfolioValuationSnapshotSummary> {
  const snapshot = await prisma.portfolioValuationSnapshot.create({
    data: {
      portfolioPositionId: input.portfolioPositionId,
      source: input.source,
      value: input.value,
      valuedAt: input.valuedAt,
    },
    select: portfolioValuationSnapshotSelect,
  });

  return mapPortfolioValuationSnapshotRecord(snapshot);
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
