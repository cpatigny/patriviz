/**
 * @fileoverview Pure valuation snapshot helpers for historical position and
 * account value tracking.
 */

import { PORTFOLIO_VALUATION_SOURCES } from '@/lib/constants/portfolio';
import type {
  PortfolioAccountValuationTimelinePoint,
  PortfolioPositionLatestValuationSummary,
  PortfolioPositionAssetType,
  PortfolioPositionSummary,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
  PortfolioValuationSource,
} from '@/lib/types/portfolio';

import { calculatePortfolioAccountCashBalance } from './portfolio-transactions';

export const CREATE_PORTFOLIO_VALUATION_SNAPSHOT_ERRORS = {
  invalidPositionId: 'INVALID_POSITION_ID',
  invalidValuedAt: 'INVALID_VALUED_AT',
  invalidValue: 'INVALID_VALUE',
  positionNotFound: 'POSITION_NOT_FOUND',
  snapshotNotFound: 'SNAPSHOT_NOT_FOUND',
} as const;

export type CreatePortfolioValuationSnapshotErrorCode =
  (typeof CREATE_PORTFOLIO_VALUATION_SNAPSHOT_ERRORS)[keyof typeof CREATE_PORTFOLIO_VALUATION_SNAPSHOT_ERRORS];

export type CreatePortfolioValuationSnapshotInput = {
  accountId: string;
  positionId?: string | null | undefined;
  profileId: string;
  valuedAt?: string | null | undefined;
  value?: string | null | undefined;
};

export type CreatePortfolioValuationSnapshotBatchInput = {
  accountId: string;
  entries: Array<{
    positionId: string;
    value: string;
  }>;
  profileId: string;
  valuedAt: string;
};

export type PersistPortfolioValuationSnapshotInput = {
  portfolioPositionId: string;
  source: PortfolioValuationSource;
  valuedAt: Date;
  value: string;
};

export type UpsertPortfolioValuationSnapshot = (
  input: PersistPortfolioValuationSnapshotInput,
) => Promise<PortfolioValuationSnapshotSummary>;

export type FindAccessiblePortfolioPositionForValuation = (
  profileId: string,
  accountId: string,
  positionId: string,
) => Promise<{
  assetType: PortfolioPositionAssetType;
  id: string;
  isin: string | null;
  label: string;
  symbol: string | null;
} | null>;

export type CreatePortfolioValuationSnapshotResult =
  | { ok: true; snapshot: PortfolioValuationSnapshotSummary }
  | { code: CreatePortfolioValuationSnapshotErrorCode; ok: false };

export type CreatePortfolioValuationSnapshotBatchResult =
  | { ok: true; snapshots: PortfolioValuationSnapshotSummary[] }
  | { code: CreatePortfolioValuationSnapshotErrorCode; ok: false };

export type UpdatePortfolioValuationSnapshotInput = {
  accountId: string;
  profileId: string;
  snapshotId?: string | null | undefined;
  valuedAt?: string | null | undefined;
  value?: string | null | undefined;
};

export type UpdatePortfolioValuationSnapshot = (
  snapshotId: string,
  input: Pick<
    PersistPortfolioValuationSnapshotInput,
    'portfolioPositionId' | 'valuedAt' | 'value'
  >,
) => Promise<UpdatePortfolioValuationSnapshotPersistenceResult>;

export type UpdatePortfolioValuationSnapshotPersistenceResult = {
  deletedSnapshotIds: string[];
  snapshot: PortfolioValuationSnapshotSummary;
};

export type FindAccessiblePortfolioValuationSnapshot = (
  profileId: string,
  accountId: string,
  snapshotId: string,
) => Promise<PortfolioValuationSnapshotSummary | null>;

export type UpdatePortfolioValuationSnapshotResult =
  | ({
      ok: true;
    } & UpdatePortfolioValuationSnapshotPersistenceResult)
  | { code: CreatePortfolioValuationSnapshotErrorCode; ok: false };

export type PortfolioValuationDateCoverage = {
  isComplete: boolean;
  totalPositionsCount: number;
  valuedPositionsCount: number;
};

/**
 * Records one manual daily valuation for a position owned by the current
 * profile inside the targeted account, updating the existing same-day snapshot
 * when one already exists.
 */
export async function createPortfolioValuationSnapshot(
  findAccessiblePortfolioPosition: FindAccessiblePortfolioPositionForValuation,
  upsertPortfolioValuationSnapshot: UpsertPortfolioValuationSnapshot,
  input: CreatePortfolioValuationSnapshotInput,
): Promise<CreatePortfolioValuationSnapshotResult> {
  const positionId = input.positionId?.trim() ?? '';

  if (!positionId) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_VALUATION_SNAPSHOT_ERRORS.invalidPositionId,
    };
  }

  const valuedAt = normalizeValuationDate(input.valuedAt);

  if (!valuedAt) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_VALUATION_SNAPSHOT_ERRORS.invalidValuedAt,
    };
  }

  const normalizedValue = normalizeValuationValue(input.value);

  if (!normalizedValue) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_VALUATION_SNAPSHOT_ERRORS.invalidValue,
    };
  }

  const accessiblePosition = await findAccessiblePortfolioPosition(
    input.profileId,
    input.accountId,
    positionId,
  );

  if (!accessiblePosition) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_VALUATION_SNAPSHOT_ERRORS.positionNotFound,
    };
  }

  const snapshot = await upsertPortfolioValuationSnapshot({
    portfolioPositionId: accessiblePosition.id,
    source: PORTFOLIO_VALUATION_SOURCES.manual,
    valuedAt,
    value: normalizedValue,
  });

  return {
    ok: true,
    snapshot,
  };
}

/**
 * Records several manual daily valuations sharing one valuation date.
 */
export async function createPortfolioValuationSnapshots(
  findAccessiblePortfolioPosition: FindAccessiblePortfolioPositionForValuation,
  upsertPortfolioValuationSnapshot: UpsertPortfolioValuationSnapshot,
  input: CreatePortfolioValuationSnapshotBatchInput,
): Promise<CreatePortfolioValuationSnapshotBatchResult> {
  const snapshots: PortfolioValuationSnapshotSummary[] = [];

  for (const entry of input.entries) {
    const result = await createPortfolioValuationSnapshot(
      findAccessiblePortfolioPosition,
      upsertPortfolioValuationSnapshot,
      {
        accountId: input.accountId,
        positionId: entry.positionId,
        profileId: input.profileId,
        valuedAt: input.valuedAt,
        value: entry.value,
      },
    );

    if (!result.ok) {
      return result;
    }

    snapshots.push(result.snapshot);
  }

  return {
    ok: true,
    snapshots,
  };
}

/**
 * Returns the latest known valuation for each tracked position.
 */
export function calculateLatestPortfolioPositionValuations(
  positions: readonly PortfolioPositionSummary[],
  snapshots: readonly PortfolioValuationSnapshotSummary[],
) {
  const positionIds = new Set(positions.map((position) => position.id));
  const latestByPositionId = new Map<
    string,
    PortfolioPositionLatestValuationSummary
  >();

  const sortedSnapshots = [...snapshots].sort(compareSnapshotsDescending);

  for (const snapshot of sortedSnapshots) {
    if (
      latestByPositionId.has(snapshot.portfolioPositionId) ||
      !positionIds.has(snapshot.portfolioPositionId)
    ) {
      continue;
    }

    latestByPositionId.set(snapshot.portfolioPositionId, {
      portfolioPositionId: snapshot.portfolioPositionId,
      value: snapshot.value,
      valuedAt: snapshot.valuedAt,
    });
  }

  return latestByPositionId;
}

/**
 * Returns one completeness summary per valuation date, based on how many
 * tracked positions received a valuation on that day.
 */
export function calculatePortfolioValuationDateCoverage(
  positions: readonly PortfolioPositionSummary[],
  snapshots: readonly PortfolioValuationSnapshotSummary[],
) {
  const trackedPositionIds = new Set(positions.map((position) => position.id));
  const groupedPositionIds = new Map<string, Set<string>>();

  for (const snapshot of snapshots) {
    if (!trackedPositionIds.has(snapshot.portfolioPositionId)) {
      continue;
    }

    const dayKey = getDayKey(snapshot.valuedAt);
    const positionIds = groupedPositionIds.get(dayKey);

    if (positionIds) {
      positionIds.add(snapshot.portfolioPositionId);
      continue;
    }

    groupedPositionIds.set(dayKey, new Set([snapshot.portfolioPositionId]));
  }

  const coverageByDate = new Map<string, PortfolioValuationDateCoverage>();

  for (const [dayKey, positionIds] of groupedPositionIds) {
    const valuedPositionsCount = positionIds.size;
    const totalPositionsCount = trackedPositionIds.size;

    coverageByDate.set(dayKey, {
      isComplete:
        totalPositionsCount > 0 && valuedPositionsCount === totalPositionsCount,
      totalPositionsCount,
      valuedPositionsCount,
    });
  }

  return coverageByDate;
}

/**
 * Updates one persisted manual valuation snapshot after validating the new
 * date and value.
 */
export async function updatePortfolioValuationSnapshot(
  findAccessiblePortfolioValuationSnapshot: FindAccessiblePortfolioValuationSnapshot,
  updatePersistedPortfolioValuationSnapshot: UpdatePortfolioValuationSnapshot,
  input: UpdatePortfolioValuationSnapshotInput,
): Promise<UpdatePortfolioValuationSnapshotResult> {
  const snapshotId = input.snapshotId?.trim() ?? '';

  if (!snapshotId) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_VALUATION_SNAPSHOT_ERRORS.snapshotNotFound,
    };
  }

  const valuedAt = normalizeValuationDate(input.valuedAt);

  if (!valuedAt) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_VALUATION_SNAPSHOT_ERRORS.invalidValuedAt,
    };
  }

  const normalizedValue = normalizeValuationValue(input.value);

  if (!normalizedValue) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_VALUATION_SNAPSHOT_ERRORS.invalidValue,
    };
  }

  const existingSnapshot = await findAccessiblePortfolioValuationSnapshot(
    input.profileId,
    input.accountId,
    snapshotId,
  );

  if (!existingSnapshot) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_VALUATION_SNAPSHOT_ERRORS.snapshotNotFound,
    };
  }

  const result = await updatePersistedPortfolioValuationSnapshot(snapshotId, {
    portfolioPositionId: existingSnapshot.portfolioPositionId,
    valuedAt,
    value: normalizedValue,
  });

  return {
    ok: true,
    ...result,
  };
}

/**
 * Derives dated account-value points from manual position valuations plus the
 * transaction-derived cash ledger.
 */
export function calculatePortfolioAccountValuationTimeline(
  transactions: readonly PortfolioTransactionSummary[],
  snapshots: readonly PortfolioValuationSnapshotSummary[],
): PortfolioAccountValuationTimelinePoint[] {
  if (snapshots.length === 0) {
    return [];
  }

  const sortedSnapshots = [...snapshots].sort(compareSnapshotsAscending);
  const sortedTransactions = [...transactions].sort(
    compareTransactionsAscending,
  );
  const groupedSnapshots = groupSnapshotsByDate(sortedSnapshots);
  const latestValuesByPositionId = new Map<
    string,
    PortfolioValuationSnapshotSummary
  >();
  const timeline: PortfolioAccountValuationTimelinePoint[] = [];
  let transactionCursor = 0;

  for (const [valuedAtKey, datedSnapshots] of groupedSnapshots) {
    const firstSnapshot = datedSnapshots[0];

    if (!firstSnapshot) {
      continue;
    }

    const valuedAt = firstSnapshot.valuedAt;

    while (
      transactionCursor < sortedTransactions.length &&
      getDayKey(sortedTransactions[transactionCursor]!.executedAt) <=
        valuedAtKey
    ) {
      transactionCursor += 1;
    }

    for (const snapshot of datedSnapshots) {
      latestValuesByPositionId.set(snapshot.portfolioPositionId, snapshot);
    }

    const carriedSnapshots = [...latestValuesByPositionId.values()].sort(
      comparePositionSnapshots,
    );
    const cashBalance = calculatePortfolioAccountCashBalance(
      sortedTransactions.slice(0, transactionCursor),
    );
    const positionValueTotal = sumMoneyAmounts(
      carriedSnapshots.map((snapshot) => snapshot.value),
    );

    timeline.push({
      valuedAt,
      cashBalance,
      positionValueTotal,
      totalValue: addMoneyAmounts(positionValueTotal, cashBalance),
      positions: carriedSnapshots.map((snapshot) => ({
        portfolioPositionId: snapshot.portfolioPositionId,
        positionLabel: snapshot.positionLabel,
        positionSymbol: snapshot.positionSymbol,
        value: snapshot.value,
      })),
    });
  }

  return timeline.reverse();
}

function normalizeValuationDate(value?: string | null) {
  const normalizedValue = value?.trim() ?? '';

  if (!/^\d{4}-\d{2}-\d{2}$/.test(normalizedValue)) {
    return null;
  }

  const date = new Date(`${normalizedValue}T00:00:00.000Z`);

  return Number.isNaN(date.getTime()) ? null : date;
}

function normalizeValuationValue(value?: string | null) {
  const normalizedValue = value?.trim().replace(',', '.') ?? '';

  if (!/^\d+(?:\.\d{1,2})?$/.test(normalizedValue)) {
    return null;
  }

  return Number(normalizedValue) > 0 ? normalizedValue : null;
}

function groupSnapshotsByDate(
  snapshots: readonly PortfolioValuationSnapshotSummary[],
) {
  const groupedSnapshots = new Map<
    string,
    PortfolioValuationSnapshotSummary[]
  >();

  for (const snapshot of snapshots) {
    const dayKey = getDayKey(snapshot.valuedAt);
    const entries = groupedSnapshots.get(dayKey);

    if (entries) {
      entries.push(snapshot);
      continue;
    }

    groupedSnapshots.set(dayKey, [snapshot]);
  }

  return groupedSnapshots;
}

function sumMoneyAmounts(values: readonly string[]) {
  return minorUnitsToMoneyAmount(
    values.reduce((total, value) => total + moneyAmountToMinorUnits(value), 0),
  );
}

function addMoneyAmounts(left: string, right: string) {
  return minorUnitsToMoneyAmount(
    moneyAmountToMinorUnits(left) + moneyAmountToMinorUnits(right),
  );
}

function moneyAmountToMinorUnits(amount: string) {
  const normalizedAmount = amount.trim();
  const isNegative = normalizedAmount.startsWith('-');
  const absoluteAmount = isNegative
    ? normalizedAmount.slice(1)
    : normalizedAmount;
  const [wholePart = '0', decimalPart = ''] = absoluteAmount.split('.');
  const minorUnits =
    Number(wholePart) * 100 + Number((decimalPart + '00').slice(0, 2));

  return isNegative ? -minorUnits : minorUnits;
}

function minorUnitsToMoneyAmount(value: number) {
  const sign = value < 0 ? '-' : '';
  const absoluteValue = Math.abs(value);
  const wholePart = Math.floor(absoluteValue / 100);
  const decimalPart = String(absoluteValue % 100).padStart(2, '0');

  return `${sign}${wholePart}.${decimalPart}`;
}

function getDayKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function compareSnapshotsAscending(
  left: PortfolioValuationSnapshotSummary,
  right: PortfolioValuationSnapshotSummary,
) {
  return (
    left.valuedAt.getTime() - right.valuedAt.getTime() ||
    left.createdAt.getTime() - right.createdAt.getTime() ||
    left.id.localeCompare(right.id)
  );
}

function compareSnapshotsDescending(
  left: PortfolioValuationSnapshotSummary,
  right: PortfolioValuationSnapshotSummary,
) {
  return compareSnapshotsAscending(right, left);
}

function compareTransactionsAscending(
  left: PortfolioTransactionSummary,
  right: PortfolioTransactionSummary,
) {
  return (
    left.executedAt.getTime() - right.executedAt.getTime() ||
    left.createdAt.getTime() - right.createdAt.getTime() ||
    left.id.localeCompare(right.id)
  );
}

function comparePositionSnapshots(
  left: PortfolioValuationSnapshotSummary,
  right: PortfolioValuationSnapshotSummary,
) {
  return (
    left.positionLabel.localeCompare(right.positionLabel) ||
    (left.positionSymbol ?? '').localeCompare(right.positionSymbol ?? '') ||
    left.portfolioPositionId.localeCompare(right.portfolioPositionId)
  );
}
