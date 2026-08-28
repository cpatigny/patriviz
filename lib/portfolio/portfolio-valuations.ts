/**
 * @fileoverview Pure valuation snapshot helpers for historical position and
 * account value tracking.
 */

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_TRANSACTION_KINDS,
  PORTFOLIO_VALUATION_SOURCES,
} from '@/lib/constants/portfolio';
import type {
  PortfolioAccountValuationTimelinePoint,
  PortfolioWealthValuationTimelinePoint,
  PortfolioAccountKind,
  PortfolioAccountValuationFamily,
  PortfolioCorporateActionSummary,
  PortfolioPositionLatestValuationSummary,
  PortfolioPositionAssetType,
  PortfolioPositionSummary,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
  PortfolioValuationSource,
} from '@/lib/types/portfolio';

import { getPortfolioAccountBehavior } from './portfolio-account-behavior';
import {
  calculatePortfolioPositionHoldings,
  getPortfolioTransactionCashFlowDirection,
} from './portfolio-ledger';
import {
  addMoneyAmounts as addMoneyAmountsInternal,
  minorUnitsToMoneyAmount,
  moneyAmountToMinorUnits,
  sumMoneyAmounts as sumMoneyAmountsInternal,
} from './money';
import {
  normalizeValuationDate,
  normalizeValuationValue,
} from './portfolio-valuation-normalization';

export const CREATE_PORTFOLIO_VALUATION_SNAPSHOT_ERRORS = {
  invalidPositionId: 'INVALID_POSITION_ID',
  invalidValuedAt: 'INVALID_VALUED_AT',
  invalidValue: 'INVALID_VALUE',
  positionNotFound: 'POSITION_NOT_FOUND',
  snapshotNotFound: 'SNAPSHOT_NOT_FOUND',
} as const;

/**
 * Stable validation and access error codes returned by valuation commands.
 */
export type CreatePortfolioValuationSnapshotErrorCode =
  (typeof CREATE_PORTFOLIO_VALUATION_SNAPSHOT_ERRORS)[keyof typeof CREATE_PORTFOLIO_VALUATION_SNAPSHOT_ERRORS];

/**
 * User-submitted fields required to create or replace one manual valuation
 * snapshot.
 */
export type CreatePortfolioValuationSnapshotInput = {
  accountId: string;
  positionId?: string | null | undefined;
  profileId: string;
  valuedAt?: string | null | undefined;
  value?: string | null | undefined;
};

/**
 * User-submitted fields required to create or replace several valuation
 * snapshots on the same day.
 */
export type CreatePortfolioValuationSnapshotBatchInput = {
  accountId: string;
  entries: Array<{
    positionId: string;
    value: string;
  }>;
  profileId: string;
  valuedAt: string;
};

/**
 * Normalized valuation snapshot payload accepted by persistence adapters.
 */
export type PersistPortfolioValuationSnapshotInput = {
  portfolioPositionId: string;
  source: PortfolioValuationSource;
  valuedAt: Date;
  value: string;
};

/**
 * Persistence port that creates or replaces one position valuation for a day.
 */
export type UpsertPortfolioValuationSnapshot = (
  input: PersistPortfolioValuationSnapshotInput,
) => Promise<PortfolioValuationSnapshotSummary>;

/**
 * Persistence port that creates or replaces several position valuations as one
 * atomic batch.
 */
export type UpsertPortfolioValuationSnapshots = (
  inputs: readonly PersistPortfolioValuationSnapshotInput[],
) => Promise<PortfolioValuationSnapshotSummary[]>;

/**
 * Repository port used to verify that a position belongs to the profile and
 * account receiving a valuation.
 */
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

/**
 * Command result for a single valuation snapshot creation.
 */
export type CreatePortfolioValuationSnapshotResult =
  | { ok: true; snapshot: PortfolioValuationSnapshotSummary }
  | { code: CreatePortfolioValuationSnapshotErrorCode; ok: false };

/**
 * Command result for a batch valuation snapshot creation.
 */
export type CreatePortfolioValuationSnapshotBatchResult =
  | { ok: true; snapshots: PortfolioValuationSnapshotSummary[] }
  | { code: CreatePortfolioValuationSnapshotErrorCode; ok: false };

/**
 * User-submitted fields required to update one manual valuation snapshot.
 */
export type UpdatePortfolioValuationSnapshotInput = {
  accountId: string;
  profileId: string;
  snapshotId?: string | null | undefined;
  valuedAt?: string | null | undefined;
  value?: string | null | undefined;
};

/**
 * Persistence port that moves or changes one manual valuation snapshot.
 */
export type UpdatePortfolioValuationSnapshot = (
  input: UpdatePortfolioValuationSnapshotPersistenceInput,
) => Promise<UpdatePortfolioValuationSnapshotPersistenceResult | null>;

/**
 * Scoped persistence input for updating one manual valuation snapshot.
 */
export type UpdatePortfolioValuationSnapshotPersistenceInput = Pick<
  PersistPortfolioValuationSnapshotInput,
  'portfolioPositionId' | 'valuedAt' | 'value'
> & {
  accountId: string;
  profileId: string;
  snapshotId: string;
};

/**
 * Persistence result returned after updating one snapshot and removing
 * duplicates that would violate the one-position-per-day valuation rule.
 */
export type UpdatePortfolioValuationSnapshotPersistenceResult = {
  deletedSnapshotIds: string[];
  snapshot: PortfolioValuationSnapshotSummary;
};

/**
 * Repository port used to verify that a snapshot belongs to the profile and
 * account being edited.
 */
export type FindAccessiblePortfolioValuationSnapshot = (
  profileId: string,
  accountId: string,
  snapshotId: string,
) => Promise<PortfolioValuationSnapshotSummary | null>;

/**
 * Command result for a valuation snapshot update.
 */
export type UpdatePortfolioValuationSnapshotResult =
  | ({
      ok: true;
    } & UpdatePortfolioValuationSnapshotPersistenceResult)
  | { code: CreatePortfolioValuationSnapshotErrorCode; ok: false };

/**
 * Completeness summary for valuation snapshots entered on one calendar date.
 */
export type PortfolioValuationDateCoverage = {
  expectedPositionIds?: string[];
  isComplete: boolean;
  totalPositionsCount: number;
  valuedPositionsCount: number;
};

/**
 * Records one manual daily valuation for a position owned by the current
 * profile inside the targeted account, updating the existing same-day snapshot
 * when one already exists.
 *
 * @param findAccessiblePortfolioPosition Looks up the position while enforcing
 * profile and account ownership.
 * @param upsertPortfolioValuationSnapshot Persists the normalized manual
 * valuation, replacing an existing snapshot for the same position and day.
 * @param input User-submitted valuation fields and ownership scope.
 * @returns A successful snapshot result or a validation/access error code.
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
 *
 * @param findAccessiblePortfolioPosition Looks up each position while enforcing
 * profile and account ownership.
 * @param upsertPortfolioValuationSnapshots Persists every normalized manual
 * valuation atomically, replacing existing same-day snapshots.
 * @param input Batch valuation fields and ownership scope.
 * @returns All persisted snapshots, or the first validation/access error code.
 */
export async function createPortfolioValuationSnapshots(
  findAccessiblePortfolioPosition: FindAccessiblePortfolioPositionForValuation,
  upsertPortfolioValuationSnapshots: UpsertPortfolioValuationSnapshots,
  input: CreatePortfolioValuationSnapshotBatchInput,
): Promise<CreatePortfolioValuationSnapshotBatchResult> {
  const valuedAt = normalizeValuationDate(input.valuedAt);

  if (!valuedAt) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_VALUATION_SNAPSHOT_ERRORS.invalidValuedAt,
    };
  }

  const persistenceInputs: PersistPortfolioValuationSnapshotInput[] = [];

  for (const entry of input.entries) {
    const normalizedPositionId = entry.positionId.trim();

    if (!normalizedPositionId) {
      return {
        ok: false,
        code: CREATE_PORTFOLIO_VALUATION_SNAPSHOT_ERRORS.invalidPositionId,
      };
    }

    const normalizedValue = normalizeValuationValue(entry.value);

    if (!normalizedValue) {
      return {
        ok: false,
        code: CREATE_PORTFOLIO_VALUATION_SNAPSHOT_ERRORS.invalidValue,
      };
    }

    const accessiblePosition = await findAccessiblePortfolioPosition(
      input.profileId,
      input.accountId,
      normalizedPositionId,
    );

    if (!accessiblePosition) {
      return {
        ok: false,
        code: CREATE_PORTFOLIO_VALUATION_SNAPSHOT_ERRORS.positionNotFound,
      };
    }

    persistenceInputs.push({
      portfolioPositionId: accessiblePosition.id,
      source: PORTFOLIO_VALUATION_SOURCES.manual,
      valuedAt,
      value: normalizedValue,
    });
  }

  const snapshots = await upsertPortfolioValuationSnapshots(persistenceInputs);

  return {
    ok: true,
    snapshots,
  };
}

/**
 * Returns the latest known valuation for each tracked position.
 *
 * @param positions Positions that should be considered in the result.
 * @param snapshots Candidate valuation snapshots, including snapshots that may
 * belong to positions outside the tracked set.
 * @returns A map keyed by position id containing the most recent valuation for
 * each tracked position with at least one snapshot.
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
 *
 * @param positions Positions expected to have valuation coverage.
 * @param snapshots Valuation snapshots to group by calendar day.
 * @returns A map keyed by ISO day containing per-date valuation coverage.
 */
export function calculatePortfolioValuationDateCoverage(
  positions: readonly PortfolioPositionSummary[],
  snapshots: readonly PortfolioValuationSnapshotSummary[],
  accountKind?: PortfolioAccountKind,
  transactions: readonly PortfolioTransactionSummary[] = [],
) {
  const groupedPositionIds = new Map<string, Set<string>>();

  for (const snapshot of snapshots) {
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
    const trackedPositionIds = getExpectedValuationPositionIdsForDay(
      accountKind,
      positions,
      transactions,
      snapshots,
      dayKey,
    );
    const valuedPositionsCount = [...positionIds].filter((positionId) =>
      trackedPositionIds.has(positionId),
    ).length;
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
 *
 * @param findAccessiblePortfolioValuationSnapshot Looks up the existing
 * snapshot while enforcing profile and account ownership.
 * @param updatePersistedPortfolioValuationSnapshot Persists the normalized
 * replacement date and value.
 * @param input User-submitted valuation fields and ownership scope.
 * @returns The updated snapshot plus deleted duplicate ids, or a
 * validation/access error code.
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

  const result = await updatePersistedPortfolioValuationSnapshot({
    accountId: input.accountId,
    profileId: input.profileId,
    portfolioPositionId: existingSnapshot.portfolioPositionId,
    snapshotId,
    valuedAt,
    value: normalizedValue,
  });

  if (!result) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_VALUATION_SNAPSHOT_ERRORS.snapshotNotFound,
    };
  }

  return {
    ok: true,
    ...result,
  };
}

/**
 * Derives dated account-value points from manual position valuations plus the
 * transaction-derived cash ledger.
 *
 * @param transactions Account transactions used to compute cash balances up to
 * each valuation date.
 * @param snapshots Position valuation snapshots used to create timeline dates
 * and carried-forward position values.
 * @param positions Optional tracked-position set used to report per-date
 * valuation coverage even when a position has no snapshot on that date.
 * @param accountKind Account kind used to infer valuation coverage from dated
 * holdings.
 * @param options Timeline calculation options. Disable valuation coverage in
 * server-only summary contexts that never render completeness warnings.
 * @returns Timeline points sorted newest first.
 */
export function calculatePortfolioAccountValuationTimeline(
  transactions: readonly PortfolioTransactionSummary[],
  snapshots: readonly PortfolioValuationSnapshotSummary[],
  positions: readonly PortfolioPositionSummary[] = [],
  accountKind?: PortfolioAccountKind,
  options: {
    corporateActions?: readonly PortfolioCorporateActionSummary[];
    includeValuationCoverage?: boolean;
  } = {},
): PortfolioAccountValuationTimelinePoint[] {
  if (snapshots.length === 0) {
    return [];
  }

  const resolvedAccountKind = accountKind ?? PORTFOLIO_ACCOUNT_KINDS.brokerage;
  const includeValuationCoverage = options.includeValuationCoverage ?? true;
  const corporateActions = getTimelineCorporateActions(options);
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
  let cashBalanceInMinorUnits = BigInt(0);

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
      cashBalanceInMinorUnits = applyTransactionToCashBalance(
        resolvedAccountKind,
        cashBalanceInMinorUnits,
        sortedTransactions[transactionCursor]!,
      );
      transactionCursor += 1;
    }

    for (const snapshot of datedSnapshots) {
      latestValuesByPositionId.set(snapshot.portfolioPositionId, snapshot);
    }

    const carriedSnapshots = [...latestValuesByPositionId.values()].sort(
      comparePositionSnapshots,
    );
    const cashBalance = minorUnitsToMoneyAmount(cashBalanceInMinorUnits);
    const positionValueTotal = sumMoneyAmounts(
      carriedSnapshots.map((snapshot) => snapshot.value),
    );
    const valuationCoverage = includeValuationCoverage
      ? getTimelinePointValuationCoverage(
          getExpectedValuationPositionIdsForDay(
            accountKind,
            positions,
            sortedTransactions,
            sortedSnapshots,
            valuedAtKey,
            corporateActions,
          ),
          datedSnapshots,
        )
      : getSkippedTimelinePointValuationCoverage();

    timeline.push({
      valuedAt,
      cashBalance,
      positionValueTotal,
      totalValue: getAccountValuationTotalValue(
        resolvedAccountKind,
        positionValueTotal,
        cashBalance,
      ),
      valuationCoverage,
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

function getTimelineCorporateActions(options: {
  corporateActions?: readonly PortfolioCorporateActionSummary[];
}) {
  return options.corporateActions || [];
}

/**
 * Builds the latest displayable account valuation with the current cash
 * balance, while preserving the latest valued support or position amounts.
 *
 * @param latestValuation Latest account valuation timeline point.
 * @param cashBalance Current account cash balance from the transaction ledger.
 * @param accountKind Account kind used to decide whether cash is part of the
 * displayed value or only a movement-control balance.
 * @returns A current valuation point, or null when the account has no valuation.
 */
export function createPortfolioCurrentAccountValuationPoint(
  latestValuation: PortfolioAccountValuationTimelinePoint | null | undefined,
  cashBalance: string,
  accountKind: PortfolioAccountKind = PORTFOLIO_ACCOUNT_KINDS.brokerage,
): PortfolioAccountValuationTimelinePoint | null {
  if (!latestValuation) {
    return null;
  }

  return {
    ...latestValuation,
    cashBalance,
    totalValue: getAccountValuationTotalValue(
      accountKind,
      latestValuation.positionValueTotal,
      cashBalance,
    ),
  };
}

function getAccountValuationTotalValue(
  accountKind: PortfolioAccountKind,
  positionValueTotal: string,
  cashBalance: string,
) {
  if (getPortfolioAccountBehavior(accountKind).valuationFamily === 'BALANCE') {
    return positionValueTotal;
  }

  return addMoneyAmounts(positionValueTotal, cashBalance);
}

function getSkippedTimelinePointValuationCoverage(): PortfolioValuationDateCoverage {
  return {
    isComplete: true,
    totalPositionsCount: 0,
    valuedPositionsCount: 0,
  };
}

function applyTransactionToCashBalance(
  accountKind: PortfolioAccountKind,
  currentBalanceInMinorUnits: bigint,
  transaction: Pick<PortfolioTransactionSummary, 'amount' | 'kind'>,
) {
  const direction = getPortfolioTransactionCashFlowDirection(
    accountKind,
    transaction.kind,
  );

  if (direction === 'neutral') {
    return currentBalanceInMinorUnits;
  }

  const amountInMinorUnits = moneyAmountToMinorUnits(transaction.amount);

  return direction === 'credit'
    ? currentBalanceInMinorUnits + amountInMinorUnits
    : currentBalanceInMinorUnits - amountInMinorUnits;
}

/**
 * Returns positions that should be expected in a valuation snapshot set for one
 * historical date.
 *
 * The position database creation date is intentionally ignored. A user can add
 * an old investment to Patriviz today, so economic presence is inferred from
 * dated transactions first, then from first known valuation when no transaction
 * history exists.
 *
 * @param accountKind Account kind controlling amount or quantity holding
 * semantics. When omitted, the helper falls back to the legacy "all tracked
 * positions" denominator.
 * @param positions Candidate positions attached to the account.
 * @param transactions Account transactions used to infer dated holdings.
 * @param snapshots Valuation snapshots used as fallback economic history.
 * @param valuedAt Historical date being checked.
 * @returns Positions that were economically present on the checked date.
 */
export function getExpectedPortfolioValuationPositionsAtDate<
  TPosition extends PortfolioPositionSummary,
>(
  accountKind: PortfolioAccountKind | undefined,
  positions: readonly TPosition[],
  transactions: readonly PortfolioTransactionSummary[],
  snapshots: readonly PortfolioValuationSnapshotSummary[],
  valuedAt: Date,
  corporateActions: readonly PortfolioCorporateActionSummary[] = [],
): TPosition[] {
  if (!accountKind) {
    return [...positions];
  }

  const dayKey = getDayKey(valuedAt);
  const transactionsUpToDate = getTransactionsUpToDay(transactions, dayKey);
  const holdingTransactionsUpToDate = transactionsUpToDate.filter(
    isPositionHoldingTransaction,
  );
  const positionIdsWithHoldingHistory = new Set(
    holdingTransactionsUpToDate.map(
      (transaction) => transaction.portfolioPositionId,
    ),
  );
  const snapshotsUpToDate = snapshots.filter(
    (snapshot) => getDayKey(snapshot.valuedAt) <= dayKey,
  );
  const corporateActionsUpToDate = corporateActions.filter(
    (action) => getDayKey(action.effectiveAt) <= dayKey,
  );
  const positionIdsWithSnapshotHistory = new Set(
    snapshotsUpToDate.map((snapshot) => snapshot.portfolioPositionId),
  );
  const holdingsByPositionId = new Map(
    calculatePortfolioPositionHoldings(
      accountKind,
      positions,
      transactionsUpToDate,
      snapshotsUpToDate,
      corporateActionsUpToDate,
    ).map((position) => [position.id, position.holdingValue]),
  );

  return positions.filter((position) => {
    const hasHoldingHistory = positionIdsWithHoldingHistory.has(position.id);

    if (hasHoldingHistory) {
      return Number(holdingsByPositionId.get(position.id) ?? '0') > 0;
    }

    return positionIdsWithSnapshotHistory.has(position.id);
  });
}

type PortfolioWealthTimelineAccountInput = {
  accountId: string;
  accountKind: PortfolioAccountKind;
  accountName: string;
  timeline: readonly PortfolioAccountValuationTimelinePoint[];
};

/**
 * Latest consolidated wealth value displayed as the dashboard's current value.
 */
export type PortfolioCurrentWealthValueSummary = {
  balanceValueTotal: string;
  cashBalance: string;
  positionValueTotal: string;
  supportValueTotal: string;
  totalValue: string;
  valuedAccountsCount: number;
  valuedAt: Date;
};

/**
 * Derives a consolidated wealth timeline from account valuation timelines.
 *
 * @param accounts Account timelines sorted in any order. Each account timeline
 * can be newest-first or oldest-first because points are grouped by date.
 * @returns Consolidated wealth points sorted newest first.
 */
export function calculatePortfolioWealthValuationTimeline(
  accounts: readonly PortfolioWealthTimelineAccountInput[],
): PortfolioWealthValuationTimelinePoint[] {
  const accountTimelines = accounts.map((account) => ({
    accountId: account.accountId,
    accountKind: account.accountKind,
    accountName: account.accountName,
    pointsByDate: groupTimelinePointsByDate(account.timeline),
  }));
  const dayKeys = getSortedTimelineDayKeys(accountTimelines);
  const latestByAccountId = new Map<
    string,
    PortfolioWealthValuationTimelinePoint['accounts'][number]
  >();
  const timeline: PortfolioWealthValuationTimelinePoint[] = [];

  for (const dayKey of dayKeys) {
    for (const account of accountTimelines) {
      const point = account.pointsByDate.get(dayKey);

      if (!point) {
        continue;
      }

      latestByAccountId.set(account.accountId, {
        accountId: account.accountId,
        accountKind: account.accountKind,
        accountName: account.accountName,
        ...getWealthAccountValueBreakdown(account.accountKind, point),
        totalValue: point.totalValue,
      });
    }

    const accountsAtDate = [...latestByAccountId.values()].sort(
      compareWealthTimelineAccounts,
    );

    timeline.push({
      accounts: accountsAtDate,
      totalValue: sumMoneyAmounts(
        accountsAtDate.map((account) => account.totalValue),
      ),
      valuedAt: new Date(`${dayKey}T00:00:00.000Z`),
    });
  }

  return timeline.reverse();
}

/**
 * Returns the latest known consolidated wealth value.
 *
 * @param timeline Consolidated wealth timeline sorted newest first.
 * @returns The latest wealth value summary, or `null` when no valuation exists.
 */
export function calculateCurrentPortfolioWealthValue(
  timeline: readonly PortfolioWealthValuationTimelinePoint[],
): PortfolioCurrentWealthValueSummary | null {
  const latestPoint = timeline.at(0);

  if (!latestPoint) {
    return null;
  }

  return {
    cashBalance: sumMoneyAmounts(
      latestPoint.accounts.map((account) => account.cashBalance),
    ),
    positionValueTotal: sumMoneyAmounts(
      latestPoint.accounts.map((account) => account.positionValueTotal),
    ),
    supportValueTotal: sumMoneyAmounts(
      latestPoint.accounts.map((account) => account.supportValueTotal),
    ),
    balanceValueTotal: sumMoneyAmounts(
      latestPoint.accounts.map((account) => account.balanceValueTotal),
    ),
    totalValue: latestPoint.totalValue,
    valuedAccountsCount: latestPoint.accounts.length,
    valuedAt: latestPoint.valuedAt,
  };
}

function getWealthAccountValueBreakdown(
  accountKind: PortfolioAccountKind,
  point: PortfolioAccountValuationTimelinePoint,
): {
  balanceValueTotal: string;
  cashBalance: string;
  positionValueTotal: string;
  supportValueTotal: string;
  valuationFamily: PortfolioAccountValuationFamily;
} {
  const valuationFamily =
    getPortfolioAccountBehavior(accountKind).valuationFamily;

  if (valuationFamily === 'BALANCE') {
    return {
      balanceValueTotal: point.positionValueTotal,
      cashBalance: '0.00',
      positionValueTotal: '0.00',
      supportValueTotal: '0.00',
      valuationFamily,
    };
  }

  if (valuationFamily === 'SUPPORT') {
    return {
      balanceValueTotal: '0.00',
      cashBalance: point.cashBalance,
      positionValueTotal: '0.00',
      supportValueTotal: point.positionValueTotal,
      valuationFamily,
    };
  }

  return {
    balanceValueTotal: '0.00',
    cashBalance: point.cashBalance,
    positionValueTotal: point.positionValueTotal,
    supportValueTotal: '0.00',
    valuationFamily,
  };
}

function groupTimelinePointsByDate(
  timeline: readonly PortfolioAccountValuationTimelinePoint[],
) {
  const pointsByDate = new Map<
    string,
    PortfolioAccountValuationTimelinePoint
  >();

  for (const point of timeline) {
    pointsByDate.set(getDayKey(point.valuedAt), point);
  }

  return pointsByDate;
}

function getSortedTimelineDayKeys(
  accountTimelines: ReadonlyArray<{
    pointsByDate: ReadonlyMap<string, PortfolioAccountValuationTimelinePoint>;
  }>,
) {
  return Array.from(
    new Set(
      accountTimelines.flatMap((account) =>
        Array.from(account.pointsByDate.keys()),
      ),
    ),
  ).sort();
}

function compareWealthTimelineAccounts(
  left: PortfolioWealthValuationTimelinePoint['accounts'][number],
  right: PortfolioWealthValuationTimelinePoint['accounts'][number],
) {
  return (
    left.accountName.localeCompare(right.accountName) ||
    left.accountId.localeCompare(right.accountId)
  );
}

function getExpectedValuationPositionIdsForDay(
  accountKind: PortfolioAccountKind | undefined,
  positions: readonly PortfolioPositionSummary[],
  transactions: readonly PortfolioTransactionSummary[],
  snapshots: readonly PortfolioValuationSnapshotSummary[],
  dayKey: string,
  corporateActions: readonly PortfolioCorporateActionSummary[] = [],
) {
  if (positions.length === 0) {
    return new Set(snapshots.map((snapshot) => snapshot.portfolioPositionId));
  }

  return new Set(
    getExpectedPortfolioValuationPositionsAtDate(
      accountKind,
      positions,
      transactions,
      snapshots,
      new Date(`${dayKey}T00:00:00.000Z`),
      corporateActions,
    ).map((position) => position.id),
  );
}

/**
 * Summarizes how complete the direct valuation entries are for one timeline
 * date.
 *
 * @param trackedPositionIds Position ids expected to be valued.
 * @param datedSnapshots Snapshots recorded on the timeline date.
 * @returns Completeness information for that date only, excluding carried
 * values from previous dates.
 */
function getTimelinePointValuationCoverage(
  trackedPositionIds: ReadonlySet<string>,
  datedSnapshots: readonly PortfolioValuationSnapshotSummary[],
): PortfolioValuationDateCoverage {
  const valuedPositionIds = new Set<string>();

  for (const snapshot of datedSnapshots) {
    if (trackedPositionIds.has(snapshot.portfolioPositionId)) {
      valuedPositionIds.add(snapshot.portfolioPositionId);
    }
  }

  const totalPositionsCount = trackedPositionIds.size;
  const valuedPositionsCount = valuedPositionIds.size;

  return {
    expectedPositionIds: [...trackedPositionIds],
    isComplete:
      totalPositionsCount > 0 && valuedPositionsCount === totalPositionsCount,
    totalPositionsCount,
    valuedPositionsCount,
  };
}

function getTransactionsUpToDay(
  transactions: readonly PortfolioTransactionSummary[],
  dayKey: string,
) {
  return transactions.filter(
    (transaction) => getDayKey(transaction.executedAt) <= dayKey,
  );
}

function isPositionHoldingTransaction(
  transaction: PortfolioTransactionSummary,
) {
  return Boolean(
    transaction.portfolioPositionId &&
    (transaction.kind === PORTFOLIO_TRANSACTION_KINDS.positionOpening ||
      transaction.kind === PORTFOLIO_TRANSACTION_KINDS.buy ||
      transaction.kind === PORTFOLIO_TRANSACTION_KINDS.sell),
  );
}

/**
 * Groups valuation snapshots by ISO calendar day while preserving input order
 * within each group.
 */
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

/**
 * Adds database decimal money strings without floating-point arithmetic.
 */
function sumMoneyAmounts(values: readonly string[]) {
  return sumMoneyAmountsInternal(values);
}

/**
 * Adds two database decimal money strings without floating-point arithmetic.
 */
function addMoneyAmounts(left: string, right: string) {
  return addMoneyAmountsInternal(left, right);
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
