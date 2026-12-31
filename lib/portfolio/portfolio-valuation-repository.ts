/**
 * @fileoverview Prisma-backed portfolio valuation snapshot repository helpers.
 */

import 'server-only';

import { Prisma } from '@/lib/generated/prisma/client';
import { PORTFOLIO_CALCULATION_ROW_LIMITS } from '@/lib/constants/portfolio';
import { prisma } from '@/lib/prisma';
import { runQuotaWrite } from '@/lib/billing/quota-transaction';
import type {
  PortfolioPositionAssetType,
  PortfolioPositionLatestValuationSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';

import type {
  PersistPortfolioValuationSnapshotInput,
  UpdatePortfolioValuationSnapshotPersistenceInput,
  UpdatePortfolioValuationSnapshotPersistenceResult,
} from './portfolio-valuations';
import { getActivePortfolioAccountOwnershipFilter } from './portfolio-account-access-repository';
import {
  assertPortfolioCalculationRowsWithinLimit,
  getPortfolioCalculationRowProbeLimit,
} from './portfolio-calculation-row-limit';

export type PortfolioValuationSnapshotSummaryWithAccountId =
  PortfolioValuationSnapshotSummary & {
    portfolioAccountId: string;
  };

export type PortfolioCalculationValuationSnapshotSummaryWithAccountId =
  PortfolioValuationSnapshotSummaryWithAccountId;

export type PortfolioValuationSnapshotPageFilters = {
  endDate?: string | undefined;
  positionId?: string | undefined;
  query?: string | undefined;
  startDate?: string | undefined;
};

export type PortfolioValuationSnapshotGroupPageInput = {
  accountId: string;
  currentPage: number;
  filters: PortfolioValuationSnapshotPageFilters;
  pageSize: number;
  profileId: string;
};

export type PortfolioValuationSnapshotGroupPage = {
  currentPage: number;
  items: PortfolioValuationSnapshotSummary[];
  pageCount: number;
  totalCount: number;
};

export type PortfolioValuationPositionFilterSummary = {
  positionLabel: string;
  positionSymbol: string | null;
  value: string;
};

/**
 * Deletes every valuation snapshot attached to accounts owned by one profile.
 *
 * @param transaction Prisma transaction client used by the caller's atomic
 * account-deletion workflow.
 * @param profileId Profile whose valuation snapshots should be removed.
 * @returns Prisma delete result for the removed snapshots.
 */
export async function deletePrismaPortfolioValuationSnapshotsByProfileIdInTransaction(
  transaction: Prisma.TransactionClient,
  profileId: string,
) {
  return transaction.portfolioValuationSnapshot.deleteMany({
    where: {
      portfolioPosition: {
        portfolioAccount: {
          profileId,
        },
      },
    },
  });
}

export type PortfolioValuationHistoryPresenceSummary = {
  hasAnyValuationSnapshots: boolean;
};

export type PortfolioLatestAccountValuationSummary = {
  accountId: string;
  latestValuedAt: Date | null;
  positionValueTotal: string;
};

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
 * Counts valuation snapshots owned by one profile across active accounts.
 *
 * @param profileId Identifier of the profile whose setup progress is counted.
 * @returns Number of valuation snapshots attached to active account positions.
 */
export async function countPrismaActivePortfolioValuationSnapshotsByProfileId(
  profileId: string,
): Promise<number> {
  return prisma.portfolioValuationSnapshot.count({
    where: {
      portfolioPosition: {
        isArchived: false,
        portfolioAccount: {
          ...getActivePortfolioAccountOwnershipFilter(profileId),
        },
      },
    },
  });
}

/**
 * Summarizes account valuation freshness for client-side chart reloads.
 *
 * @param input Profile/account identifiers that scope valuation snapshots.
 * @returns Valuation count and latest update timestamp for the account.
 */
export async function getPrismaPortfolioValuationFreshnessByAccountIdForProfile(input: {
  accountId: string;
  profileId: string;
}) {
  const result = await prisma.portfolioValuationSnapshot.aggregate({
    where: {
      portfolioPosition: {
        portfolioAccountId: input.accountId,
        portfolioAccount: {
          profileId: input.profileId,
        },
      },
    },
    _count: {
      _all: true,
    },
    _max: {
      updatedAt: true,
    },
  });

  return {
    count: result._count._all,
    latestUpdatedAt: result._max.updatedAt,
  };
}

/**
 * Lists the latest valuation snapshot for each position in one profile-owned
 * account without loading the full valuation history.
 *
 * @param profileId Identifier of the profile that must own the account.
 * @param accountId Identifier of the account whose latest position valuations
 * are needed.
 * @param before Optional exclusive cutoff for a historical reference.
 * @returns Latest valuation rows keyed by position id.
 */
export async function listPrismaLatestPortfolioPositionValuationsByAccountIdForProfile(
  profileId: string,
  accountId: string,
  before?: Date,
): Promise<PortfolioPositionLatestValuationSummary[]> {
  const rows = await prisma.$queryRaw<LatestPortfolioPositionValuationRow[]>`
    SELECT DISTINCT ON (snapshot."portfolioPositionId")
      snapshot."portfolioPositionId",
      snapshot."valuedAt",
      snapshot."value"
    FROM "PortfolioValuationSnapshot" snapshot
    INNER JOIN "PortfolioPosition" position
      ON position."id" = snapshot."portfolioPositionId"
    INNER JOIN "PortfolioAccount" account
      ON account."id" = position."portfolioAccountId"
    WHERE account."profileId" = ${profileId}
      AND account."id" = ${accountId}
      ${before ? Prisma.sql`AND snapshot."valuedAt" < ${before}` : Prisma.empty}
    ORDER BY
      snapshot."portfolioPositionId" ASC,
      snapshot."valuedAt" DESC,
      snapshot."createdAt" DESC,
      snapshot."id" DESC
  `;

  return rows.map(mapLatestPortfolioPositionValuationRow);
}

/**
 * Lists the latest valuation snapshot for each non-archived position in active
 * profile accounts.
 *
 * @param profileId Identifier of the profile whose active latest valuations
 * are needed.
 * @returns Latest valuation rows scoped to active accounts and positions.
 */
export async function listPrismaLatestActivePortfolioPositionValuationsByProfileId(
  profileId: string,
): Promise<PortfolioPositionLatestValuationSummary[]> {
  const rows = await prisma.$queryRaw<LatestPortfolioPositionValuationRow[]>`
    SELECT DISTINCT ON (snapshot."portfolioPositionId")
      snapshot."portfolioPositionId",
      snapshot."valuedAt",
      snapshot."value"
    FROM "PortfolioValuationSnapshot" snapshot
    INNER JOIN "PortfolioPosition" position
      ON position."id" = snapshot."portfolioPositionId"
    INNER JOIN "PortfolioAccount" account
      ON account."id" = position."portfolioAccountId"
    WHERE account."profileId" = ${profileId}
      AND account."isArchived" = false
      AND position."isArchived" = false
    ORDER BY
      snapshot."portfolioPositionId" ASC,
      snapshot."valuedAt" DESC,
      snapshot."createdAt" DESC,
      snapshot."id" DESC
  `;

  return rows.map(mapLatestPortfolioPositionValuationRow);
}

/**
 * Aggregates latest active position valuations by active account.
 *
 * @param profileId Identifier of the profile whose latest account valuation
 * totals are needed.
 * @returns One valuation total per active account with valued positions.
 */
export async function listPrismaLatestActivePortfolioAccountValuationsByProfileId(
  profileId: string,
): Promise<PortfolioLatestAccountValuationSummary[]> {
  const rows = await prisma.$queryRaw<
    Array<{
      accountId: string;
      latestValuedAt: Date | null;
      positionValueTotal: unknown;
    }>
  >`
    WITH latest_position_values AS (
      SELECT DISTINCT ON (snapshot."portfolioPositionId")
        position."portfolioAccountId" AS "accountId",
        snapshot."valuedAt",
        snapshot."value"
      FROM "PortfolioValuationSnapshot" snapshot
      INNER JOIN "PortfolioPosition" position
        ON position."id" = snapshot."portfolioPositionId"
      INNER JOIN "PortfolioAccount" account
        ON account."id" = position."portfolioAccountId"
      WHERE account."profileId" = ${profileId}
        AND account."isArchived" = false
        AND position."isArchived" = false
      ORDER BY
        snapshot."portfolioPositionId" ASC,
        snapshot."valuedAt" DESC,
        snapshot."createdAt" DESC,
        snapshot."id" DESC
    )
    SELECT
      "accountId",
      MAX("valuedAt") AS "latestValuedAt",
      SUM("value") AS "positionValueTotal"
    FROM latest_position_values
    GROUP BY "accountId"
  `;

  return rows.map((row) => ({
    accountId: row.accountId,
    latestValuedAt: row.latestValuedAt,
    positionValueTotal: normalizeDecimalString(row.positionValueTotal),
  }));
}

/**
 * Lists the narrower valuation snapshot shape needed by account-detail
 * calculations for one profile-owned account.
 *
 * @param profileId Identifier of the profile that must own the account.
 * @param accountId Identifier of the account whose calculation valuation
 * snapshots are needed.
 * @returns Valuation rows with display-only position metadata normalized.
 */
export async function listPrismaPortfolioCalculationValuationSnapshotsByAccountIdForProfile(
  profileId: string,
  accountId: string,
): Promise<PortfolioCalculationValuationSnapshotSummaryWithAccountId[]> {
  const limit = PORTFOLIO_CALCULATION_ROW_LIMITS.accountValuationSnapshots;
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
    take: getPortfolioCalculationRowProbeLimit(limit),
    select: {
      id: true,
      value: true,
      valuedAt: true,
      createdAt: true,
      portfolioPositionId: true,
      portfolioPosition: {
        select: {
          assetType: true,
          label: true,
          portfolioAccountId: true,
          symbol: true,
        },
      },
    },
  });

  return assertPortfolioCalculationRowsWithinLimit(
    snapshots,
    'accountValuationSnapshots',
    limit,
  ).map(mapPortfolioCalculationValuationSnapshotRecord);
}

/**
 * Lists valuation snapshots for one position inside a profile-owned account.
 *
 * @param input Scoped profile, account, and position identifiers.
 * @returns Persisted valuation snapshots enriched with position metadata.
 */
export async function listPrismaPortfolioValuationSnapshotsByPositionIdForProfileAndAccount(input: {
  accountId: string;
  positionId: string;
  profileId: string;
}): Promise<PortfolioValuationSnapshotSummary[]> {
  const snapshots = await prisma.portfolioValuationSnapshot.findMany({
    where: {
      portfolioPositionId: input.positionId,
      portfolioPosition: {
        portfolioAccountId: input.accountId,
        portfolioAccount: {
          profileId: input.profileId,
        },
      },
    },
    orderBy: [{ valuedAt: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
    select: portfolioValuationSnapshotSelect,
  });

  return snapshots.map(mapPortfolioValuationSnapshotRecord);
}

/**
 * Lists the narrower valuation snapshot shape needed by position analysis for
 * one position inside a profile-owned account.
 *
 * @param input Scoped profile, account, and position identifiers.
 * @returns Position valuation rows with display-only metadata normalized.
 */
export async function listPrismaPortfolioCalculationValuationSnapshotsByPositionIdForProfileAndAccount(input: {
  accountId: string;
  positionId: string;
  profileId: string;
}): Promise<PortfolioCalculationValuationSnapshotSummaryWithAccountId[]> {
  const limit = PORTFOLIO_CALCULATION_ROW_LIMITS.profileValuationSnapshots;
  const snapshots = await prisma.portfolioValuationSnapshot.findMany({
    where: {
      portfolioPositionId: input.positionId,
      portfolioPosition: {
        portfolioAccountId: input.accountId,
        portfolioAccount: {
          profileId: input.profileId,
        },
      },
    },
    orderBy: [{ valuedAt: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
    take: getPortfolioCalculationRowProbeLimit(limit),
    select: {
      id: true,
      value: true,
      valuedAt: true,
      createdAt: true,
      portfolioPositionId: true,
      portfolioPosition: {
        select: {
          assetType: true,
          label: true,
          portfolioAccountId: true,
          symbol: true,
        },
      },
    },
  });

  return assertPortfolioCalculationRowsWithinLimit(
    snapshots,
    'positionValuationSnapshots',
    limit,
  ).map(mapPortfolioCalculationValuationSnapshotRecord);
}

/**
 * Lists one filtered valuation history page, paginated by valuation date.
 *
 * @param input Account scope, filters, and group pagination settings.
 * @returns Matching snapshot summaries for the selected date groups.
 */
export async function listPrismaPortfolioValuationSnapshotGroupPageByAccountIdForProfile(
  input: PortfolioValuationSnapshotGroupPageInput,
): Promise<PortfolioValuationSnapshotGroupPage> {
  const where = getPortfolioValuationSnapshotPageWhere(input);
  const [matchingDates, totalCount, groupCount] = await Promise.all([
    prisma.portfolioValuationSnapshot.findMany({
      where,
      distinct: ['valuedAt'],
      orderBy: [{ valuedAt: 'desc' }],
      skip: (input.currentPage - 1) * input.pageSize,
      take: input.pageSize,
      select: {
        valuedAt: true,
      },
    }),
    prisma.portfolioValuationSnapshot.count({ where }),
    countPrismaPortfolioValuationSnapshotDateGroups(input),
  ]);
  const pageCount = Math.max(1, Math.ceil(groupCount / input.pageSize));
  const currentPage = Math.min(input.currentPage, pageCount);
  const pageDates =
    currentPage === input.currentPage
      ? matchingDates.map((date) => date.valuedAt)
      : (
          await prisma.portfolioValuationSnapshot.findMany({
            where,
            distinct: ['valuedAt'],
            orderBy: [{ valuedAt: 'desc' }],
            skip: (currentPage - 1) * input.pageSize,
            take: input.pageSize,
            select: {
              valuedAt: true,
            },
          })
        ).map((date) => date.valuedAt);

  if (pageDates.length === 0) {
    return {
      currentPage,
      items: [],
      pageCount,
      totalCount,
    };
  }

  const snapshots = await prisma.portfolioValuationSnapshot.findMany({
    where: {
      ...where,
      valuedAt: {
        in: pageDates,
      },
    },
    orderBy: [{ valuedAt: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
    select: portfolioValuationSnapshotSelect,
  });

  return {
    currentPage,
    items: snapshots.map(mapPortfolioValuationSnapshotRecord),
    pageCount,
    totalCount,
  };
}

/**
 * Lists distinct positions that have at least one valuation snapshot for one
 * profile-owned account so valuation filters do not require full history.
 *
 * @param profileId Identifier of the profile that must own the account.
 * @param accountId Identifier of the account whose filter options are needed.
 * @returns Distinct valued position summaries for filter controls.
 */
export async function listPrismaPortfolioValuationPositionFilterSummariesByAccountIdForProfile(
  profileId: string,
  accountId: string,
): Promise<PortfolioValuationPositionFilterSummary[]> {
  const rows = await prisma.portfolioValuationSnapshot.findMany({
    where: {
      portfolioPosition: {
        portfolioAccountId: accountId,
        portfolioAccount: {
          profileId,
        },
      },
    },
    distinct: ['portfolioPositionId'],
    orderBy: [{ portfolioPositionId: 'asc' }],
    select: {
      portfolioPositionId: true,
      portfolioPosition: {
        select: {
          label: true,
          symbol: true,
        },
      },
    },
  });

  return rows.map((row) => ({
    positionLabel: row.portfolioPosition.label,
    positionSymbol: row.portfolioPosition.symbol,
    value: row.portfolioPositionId,
  }));
}

/**
 * Checks whether one profile-owned account has any valuation snapshots without
 * loading all valuations.
 *
 * @param profileId Identifier of the profile that must own the account.
 * @param accountId Identifier of the account whose valuation presence is needed.
 * @returns Boolean valuation-history presence summary.
 */
export async function getPrismaPortfolioValuationHistoryPresenceByAccountIdForProfile(
  profileId: string,
  accountId: string,
): Promise<PortfolioValuationHistoryPresenceSummary> {
  const snapshot = await prisma.portfolioValuationSnapshot.findFirst({
    where: {
      portfolioPosition: {
        portfolioAccountId: accountId,
        portfolioAccount: {
          profileId,
        },
      },
    },
    select: {
      id: true,
    },
  });

  return {
    hasAnyValuationSnapshots: Boolean(snapshot),
  };
}

/**
 * Lists valuation snapshots for all active accounts owned by one profile,
 * retaining the parent account id so callers can group rows without
 * per-account queries.
 *
 * @param profileId Identifier of the profile whose active account valuations
 * should be listed.
 * @returns Persisted valuation snapshots mapped into account-scoped rows.
 */
export async function listPrismaPortfolioValuationSnapshotsByProfileId(
  profileId: string,
): Promise<PortfolioValuationSnapshotSummaryWithAccountId[]> {
  const snapshots = await prisma.portfolioValuationSnapshot.findMany({
    where: {
      portfolioPosition: {
        portfolioAccount: {
          ...getActivePortfolioAccountOwnershipFilter(profileId),
        },
      },
    },
    orderBy: [{ valuedAt: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
    select: {
      ...portfolioValuationSnapshotSelect,
      portfolioPosition: {
        select: {
          ...portfolioValuationSnapshotSelect.portfolioPosition.select,
          portfolioAccountId: true,
        },
      },
    },
  });

  return snapshots.map((snapshot) => ({
    ...mapPortfolioValuationSnapshotRecord(snapshot),
    portfolioAccountId: snapshot.portfolioPosition.portfolioAccountId,
  }));
}

/**
 * Lists the narrower valuation snapshot shape needed by portfolio calculations
 * across all active accounts owned by one profile.
 *
 * @param profileId Identifier of the profile whose active account valuation
 * snapshots should be listed.
 * @returns Valuation rows with display-only position metadata normalized.
 */
export async function listPrismaPortfolioCalculationValuationSnapshotsByProfileId(
  profileId: string,
): Promise<PortfolioCalculationValuationSnapshotSummaryWithAccountId[]> {
  const limit = PORTFOLIO_CALCULATION_ROW_LIMITS.profileValuationSnapshots;
  const snapshots = await prisma.portfolioValuationSnapshot.findMany({
    where: {
      portfolioPosition: {
        portfolioAccount: {
          ...getActivePortfolioAccountOwnershipFilter(profileId),
        },
      },
    },
    orderBy: [{ valuedAt: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
    take: getPortfolioCalculationRowProbeLimit(limit),
    select: {
      id: true,
      value: true,
      valuedAt: true,
      createdAt: true,
      portfolioPositionId: true,
      portfolioPosition: {
        select: {
          assetType: true,
          label: true,
          portfolioAccountId: true,
          symbol: true,
        },
      },
    },
  });

  return assertPortfolioCalculationRowsWithinLimit(
    snapshots,
    'profileValuationSnapshots',
    limit,
  ).map(mapPortfolioCalculationValuationSnapshotRecord);
}

function mapPortfolioCalculationValuationSnapshotRecord(snapshot: {
  createdAt: Date;
  id: string;
  portfolioPosition: {
    assetType: PortfolioPositionAssetType;
    label: string;
    portfolioAccountId: string;
    symbol: string | null;
  };
  portfolioPositionId: string;
  valuedAt: Date;
  value: unknown;
}): PortfolioCalculationValuationSnapshotSummaryWithAccountId {
  return {
    id: snapshot.id,
    portfolioAccountId: snapshot.portfolioPosition.portfolioAccountId,
    portfolioPositionId: snapshot.portfolioPositionId,
    positionAssetType: snapshot.portfolioPosition.assetType,
    positionLabel: snapshot.portfolioPosition.label,
    positionSymbol: snapshot.portfolioPosition.symbol,
    source: 'MANUAL',
    value: normalizeDecimalString(snapshot.value),
    valuedAt: snapshot.valuedAt,
    createdAt: snapshot.createdAt,
    updatedAt: snapshot.createdAt,
  };
}

type LatestPortfolioPositionValuationRow = {
  portfolioPositionId: string;
  valuedAt: Date;
  value: unknown;
};

type PortfolioValuationSnapshotDateGroupCountRow = {
  groupCount: bigint | number | string | null;
};

function mapLatestPortfolioPositionValuationRow(
  row: LatestPortfolioPositionValuationRow,
): PortfolioPositionLatestValuationSummary {
  return {
    portfolioPositionId: row.portfolioPositionId,
    valuedAt: row.valuedAt,
    value: normalizeDecimalString(row.value),
  };
}

async function countPrismaPortfolioValuationSnapshotDateGroups(
  input: PortfolioValuationSnapshotGroupPageInput,
) {
  const query = input.filters.query?.trim();
  const matchingQuery = query ? `%${query}%` : null;
  const [row] = await prisma.$queryRaw<
    PortfolioValuationSnapshotDateGroupCountRow[]
  >`
    SELECT COUNT(DISTINCT snapshot."valuedAt") AS "groupCount"
    FROM "PortfolioValuationSnapshot" snapshot
    INNER JOIN "PortfolioPosition" position
      ON position."id" = snapshot."portfolioPositionId"
    INNER JOIN "PortfolioAccount" account
      ON account."id" = position."portfolioAccountId"
    WHERE position."portfolioAccountId" = ${input.accountId}
      AND account."profileId" = ${input.profileId}
      ${
        input.filters.positionId
          ? Prisma.sql`AND snapshot."portfolioPositionId" = ${input.filters.positionId}`
          : Prisma.empty
      }
      ${
        input.filters.startDate
          ? Prisma.sql`AND snapshot."valuedAt" >= ${getUtcDayStart(input.filters.startDate)}`
          : Prisma.empty
      }
      ${
        input.filters.endDate
          ? Prisma.sql`AND snapshot."valuedAt" <= ${getUtcDayEnd(input.filters.endDate)}`
          : Prisma.empty
      }
      ${
        matchingQuery
          ? Prisma.sql`
              AND (
                position."label" ILIKE ${matchingQuery}
                OR position."symbol" ILIKE ${matchingQuery}
                OR position."isin" ILIKE ${matchingQuery}
              )
            `
          : Prisma.empty
      }
  `;

  return normalizeCount(row?.groupCount);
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
  const [snapshot] = await upsertPrismaPortfolioValuationSnapshots([input]);

  if (!snapshot) {
    throw new Error('Expected one persisted valuation snapshot');
  }

  return snapshot;
}

/**
 * Creates or updates several manual daily valuation snapshots atomically.
 *
 * @param inputs Normalized valuation payloads ready for persistence.
 * @returns Created or updated valuation snapshot summary rows in input order.
 */
export async function upsertPrismaPortfolioValuationSnapshots(
  inputs: readonly PersistPortfolioValuationSnapshotInput[],
): Promise<PortfolioValuationSnapshotSummary[]> {
  return runQuotaWrite(async (transaction) => {
    return upsertPrismaPortfolioValuationSnapshotsInTransaction(
      transaction,
      inputs,
    );
  });
}

/**
 * Creates or updates several manual daily valuation snapshots inside an
 * existing transaction.
 *
 * @param transaction Prisma transaction client owned by the caller.
 * @param inputs Normalized valuation payloads ready for persistence.
 * @returns Created or updated valuation snapshot summary rows in input order.
 */
export async function upsertPrismaPortfolioValuationSnapshotsInTransaction(
  transaction: Prisma.TransactionClient,
  inputs: readonly PersistPortfolioValuationSnapshotInput[],
): Promise<PortfolioValuationSnapshotSummary[]> {
  const snapshots = [];

  for (const input of inputs) {
    const snapshot = await transaction.portfolioValuationSnapshot.upsert({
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

    snapshots.push(mapPortfolioValuationSnapshotRecord(snapshot));
  }

  return snapshots;
}

/**
 * Finds one valuation snapshot only when it belongs to the targeted active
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
  input: UpdatePortfolioValuationSnapshotPersistenceInput,
): Promise<UpdatePortfolioValuationSnapshotPersistenceResult | null> {
  return prisma.$transaction(async (transaction) => {
    const editableSnapshot =
      await transaction.portfolioValuationSnapshot.findFirst({
        where: {
          id: input.snapshotId,
          portfolioPositionId: input.portfolioPositionId,
          portfolioPosition: {
            portfolioAccountId: input.accountId,
            portfolioAccount: {
              ...getActivePortfolioAccountOwnershipFilter(input.profileId),
            },
          },
        },
        select: {
          id: true,
        },
      });

    if (!editableSnapshot) {
      return null;
    }

    const conflictingSnapshot =
      await transaction.portfolioValuationSnapshot.findFirst({
        where: {
          id: {
            not: input.snapshotId,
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
        id: input.snapshotId,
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
 * account owned by the current profile.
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

function getPortfolioValuationSnapshotPageWhere(
  input: PortfolioValuationSnapshotGroupPageInput,
): Prisma.PortfolioValuationSnapshotWhereInput {
  const query = input.filters.query?.trim();

  return {
    portfolioPosition: {
      portfolioAccountId: input.accountId,
      portfolioAccount: {
        profileId: input.profileId,
      },
    },
    ...(input.filters.positionId
      ? { portfolioPositionId: input.filters.positionId }
      : {}),
    ...(input.filters.startDate || input.filters.endDate
      ? {
          valuedAt: {
            ...(input.filters.startDate
              ? { gte: getUtcDayStart(input.filters.startDate) }
              : {}),
            ...(input.filters.endDate
              ? { lte: getUtcDayEnd(input.filters.endDate) }
              : {}),
          },
        }
      : {}),
    ...(query
      ? {
          portfolioPosition: {
            portfolioAccountId: input.accountId,
            portfolioAccount: {
              profileId: input.profileId,
            },
            OR: [
              { label: { contains: query, mode: 'insensitive' } },
              { symbol: { contains: query, mode: 'insensitive' } },
              { isin: { contains: query, mode: 'insensitive' } },
            ],
          },
        }
      : {}),
  };
}

function getUtcDayStart(date: string) {
  return new Date(`${date}T00:00:00.000Z`);
}

function getUtcDayEnd(date: string) {
  return new Date(`${date}T23:59:59.999Z`);
}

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

function normalizeCount(value: bigint | number | string | null | undefined) {
  if (typeof value === 'bigint') {
    return Number(value);
  }

  if (typeof value === 'number') {
    return value;
  }

  if (typeof value === 'string') {
    const parsedValue = Number.parseInt(value, 10);

    return Number.isFinite(parsedValue) ? parsedValue : 0;
  }

  return 0;
}
