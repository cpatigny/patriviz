/**
 * @fileoverview Server-side account-detail data loader and summary builder.
 */

import type { AnnualPerformanceSectionRow } from '@/components/portfolio/annual-performance-section';
import type { ProfileSummary } from '@/lib/auth/profile';
import { PORTFOLIO_TRANSACTION_KINDS } from '@/lib/constants/portfolio';
import { calculatePortfolioAnnualPerformance } from '@/lib/portfolio/portfolio-annual-performance';
import {
  calculatePortfolioUnrealizedGainLoss,
  type PortfolioUnrealizedGainLossSummary,
} from '@/lib/portfolio/portfolio-performance';
import { calculatePortfolioPositionMetrics } from '@/lib/portfolio/portfolio-position-metrics';
import { listPrismaPortfolioPositionsByAccountIdForProfile } from '@/lib/portfolio/portfolio-position-repository';
import { getPortfolioTransactionKindDisplayLabel } from '@/lib/portfolio/portfolio-position-transaction-rules';
import {
  getPrismaPortfolioTransactionHistoryPresenceByAccountIdForProfile,
  listPrismaPortfolioTransactionKindFilterSummariesByAccountIdForProfile,
  listPrismaPortfolioTransactionsByAccountIdForProfile,
  listPrismaPortfolioTransactionsPageByAccountIdForProfile,
} from '@/lib/portfolio/portfolio-transaction-repository';
import {
  calculatePortfolioAccountCashBalance,
  calculatePortfolioPositionHoldings,
} from '@/lib/portfolio/portfolio-transactions';
import {
  calculatePortfolioAccountTaxEstimate,
  calculatePortfolioUnrealizedGainTaxEstimate,
  createPortfolioTaxProfile,
  type PortfolioAccountTaxEstimate,
  type PortfolioTaxProfile,
  type PortfolioUnrealizedGainTaxEstimate,
} from '@/lib/portfolio/tax/estimates/portfolio-tax-estimates';
import { listPrismaPortfolioTaxLotsByAccountIdForProfile } from '@/lib/portfolio/tax/lots/portfolio-tax-lot-repository';
import {
  getPrismaPortfolioValuationHistoryPresenceByAccountIdForProfile,
  listPrismaPortfolioValuationPositionFilterSummariesByAccountIdForProfile,
  listPrismaPortfolioValuationSnapshotGroupPageByAccountIdForProfile,
  listPrismaPortfolioValuationSnapshotsByAccountIdForProfile,
} from '@/lib/portfolio/portfolio-valuation-repository';
import {
  calculateLatestPortfolioPositionValuations,
  calculatePortfolioAccountValuationTimeline,
  getExpectedPortfolioValuationPositionsAtDate,
} from '@/lib/portfolio/portfolio-valuations';
import type {
  PortfolioAccountDetail,
  PortfolioAccountValuationTimelinePoint,
  PortfolioPositionHoldingSummary,
  PortfolioPositionLatestValuationSummary,
  PortfolioPositionSummary,
  PortfolioTaxLotSummary,
  PortfolioTransactionKind,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';

import {
  ACCOUNT_TRANSACTIONS_PAGE_SIZE,
  ALL_FILTER_VALUES,
  type AccountHistoryFilterOption,
  VALUATION_GROUPS_PAGE_SIZE,
  type AccountHistoryQueryState,
} from '../_components/account-history-query';

export type AccountDetailServerData = {
  accountCashBalance: string;
  accountTaxEstimate: PortfolioAccountTaxEstimate | null;
  accountUnrealizedGainLoss: PortfolioUnrealizedGainLossSummary | null;
  accountUnrealizedGainTaxEstimate: PortfolioUnrealizedGainTaxEstimate;
  accountValuationTimeline: PortfolioAccountValuationTimelinePoint[];
  annualPerformanceRows: AnnualPerformanceSectionRow[];
  estimatedAt: Date;
  hasAnyTransactions: boolean;
  hasAnyValuationSnapshots: boolean;
  latestAccountValuation: PortfolioAccountValuationTimelinePoint | null;
  latestPositionValuations: PortfolioPositionLatestValuationSummary[];
  positionMetrics: ReturnType<
    typeof calculatePortfolioPositionMetrics
  > extends Map<string, infer TMetric>
    ? TMetric[]
    : never;
  positions: PortfolioPositionHoldingSummary[];
  positionShells: PortfolioPositionSummary[];
  taxLots: PortfolioTaxLotSummary[];
  taxProfile: PortfolioTaxProfile;
  transactionHistory: {
    currentPage: number;
    filters: AccountHistoryQueryState['filters'];
    pageCount: number;
    totalCount: number;
    transactions: PortfolioTransactionSummary[];
  };
  transactionKindOptions: AccountHistoryFilterOption[];
  valuationCoverageByDate: Record<string, PortfolioPositionHoldingSummary[]>;
  valuationHistory: {
    currentPage: number;
    filters: AccountHistoryQueryState['filters'];
    pageCount: number;
    totalCount: number;
    valuationSnapshots: PortfolioValuationSnapshotSummary[];
  };
  valuationPositionOptions: AccountHistoryFilterOption[];
};

type LoadAccountDetailServerDataInput = {
  account: PortfolioAccountDetail;
  accountHistoryQuery: {
    transactions: AccountHistoryQueryState;
    valuations: AccountHistoryQueryState;
  };
  profile: ProfileSummary;
};

/**
 * Loads and derives the server-owned account-detail data passed to the page.
 *
 * @param input Profile, account, and current history query state.
 * @returns Account summary, tab data, fiscal data, and paginated histories.
 */
export async function loadAccountDetailServerData({
  account,
  accountHistoryQuery,
  profile,
}: LoadAccountDetailServerDataInput): Promise<AccountDetailServerData> {
  const [
    positionShells,
    transactions,
    transactionPage,
    valuationSnapshots,
    valuationSnapshotGroupPage,
    transactionHistoryPresence,
    transactionKindFilterSummaries,
    valuationHistoryPresence,
    valuationPositionFilterSummaries,
    taxLots,
  ] = await Promise.all([
    listPrismaPortfolioPositionsByAccountIdForProfile(profile.id, account.id),
    listPrismaPortfolioTransactionsByAccountIdForProfile(
      profile.id,
      account.id,
    ),
    listPrismaPortfolioTransactionsPageByAccountIdForProfile({
      accountId: account.id,
      currentPage: accountHistoryQuery.transactions.currentPage,
      filters: {
        endDate: accountHistoryQuery.transactions.filters.endDate,
        kind: parsePortfolioTransactionKind(
          accountHistoryQuery.transactions.filters.optionValue,
        ),
        query: accountHistoryQuery.transactions.filters.query,
        startDate: accountHistoryQuery.transactions.filters.startDate,
      },
      pageSize: ACCOUNT_TRANSACTIONS_PAGE_SIZE,
      profileId: profile.id,
    }),
    listPrismaPortfolioValuationSnapshotsByAccountIdForProfile(
      profile.id,
      account.id,
    ),
    listPrismaPortfolioValuationSnapshotGroupPageByAccountIdForProfile({
      accountId: account.id,
      currentPage: accountHistoryQuery.valuations.currentPage,
      filters: {
        endDate: accountHistoryQuery.valuations.filters.endDate,
        positionId:
          accountHistoryQuery.valuations.filters.optionValue ===
          ALL_FILTER_VALUES
            ? undefined
            : accountHistoryQuery.valuations.filters.optionValue,
        query: accountHistoryQuery.valuations.filters.query,
        startDate: accountHistoryQuery.valuations.filters.startDate,
      },
      pageSize: VALUATION_GROUPS_PAGE_SIZE,
      profileId: profile.id,
    }),
    getPrismaPortfolioTransactionHistoryPresenceByAccountIdForProfile(
      profile.id,
      account.id,
    ),
    listPrismaPortfolioTransactionKindFilterSummariesByAccountIdForProfile(
      profile.id,
      account.id,
    ),
    getPrismaPortfolioValuationHistoryPresenceByAccountIdForProfile(
      profile.id,
      account.id,
    ),
    listPrismaPortfolioValuationPositionFilterSummariesByAccountIdForProfile(
      profile.id,
      account.id,
    ),
    listPrismaPortfolioTaxLotsByAccountIdForProfile({
      accountId: account.id,
      profileId: profile.id,
    }),
  ]);
  const estimatedAt = new Date();
  const accountValuationTimeline = calculatePortfolioAccountValuationTimeline(
    transactions,
    valuationSnapshots,
    positionShells,
    account.kind,
  );
  const positions = calculatePortfolioPositionHoldings(
    account.kind,
    positionShells,
    transactions,
    valuationSnapshots,
  );
  const latestPositionValuations = Array.from(
    calculateLatestPortfolioPositionValuations(
      positionShells,
      valuationSnapshots,
    ).values(),
  );
  const taxProfile = createPortfolioTaxProfile({
    taxCapitalLossCarryforwardAmount: profile.taxCapitalLossCarryforwardAmount,
    taxCapitalLossCarryforwards: profile.taxCapitalLossCarryforwards,
    taxCapitalLossCarryforwardTaxYear:
      profile.taxCapitalLossCarryforwardTaxYear,
    taxHouseholdStatus: profile.taxHouseholdStatus,
    taxMarginalIncomeRate: profile.taxMarginalIncomeRate,
  });
  const latestAccountValuation = accountValuationTimeline[0] ?? null;
  const accountUnrealizedGainLoss = calculatePortfolioUnrealizedGainLoss([
    {
      accountKind: account.kind,
      accountName: account.name,
      positions: positionShells,
      transactions,
      valuationSnapshots,
    },
  ]);

  return {
    accountCashBalance: calculatePortfolioAccountCashBalance(transactions),
    accountTaxEstimate: calculateAccountTaxEstimateOrNull({
      account,
      estimatedAt,
      latestAccountValuation,
      positionShells,
      taxLots,
      taxProfile,
      transactions,
      valuationSnapshots,
    }),
    accountUnrealizedGainLoss,
    accountUnrealizedGainTaxEstimate:
      calculatePortfolioUnrealizedGainTaxEstimate({
        accountId: account.id,
        accountKind: account.kind,
        accountName: account.name,
        estimatedAt,
        openedAt: account.openedAt,
        perAnnuityStartAge: account.perAnnuityStartAge,
        perAnnuityType: account.perAnnuityType,
        perContributionDeductibility: account.perContributionDeductibility,
        perDeductedContributionShareBps:
          account.perDeductedContributionShareBps,
        taxExitMode: account.taxExitMode,
        taxLots,
        taxProfile,
        unrealizedGainLoss: accountUnrealizedGainLoss,
      }),
    accountValuationTimeline,
    annualPerformanceRows: calculatePortfolioAnnualPerformance(
      accountValuationTimeline,
      transactions,
      { scope: 'account' },
    ).map(serializeAnnualPerformanceRow),
    estimatedAt,
    hasAnyTransactions: transactionHistoryPresence.hasAnyTransactions,
    hasAnyValuationSnapshots: valuationHistoryPresence.hasAnyValuationSnapshots,
    latestAccountValuation,
    latestPositionValuations,
    positionMetrics: Array.from(
      calculatePortfolioPositionMetrics({
        accountId: account.id,
        accountKind: account.kind,
        accountName: account.name,
        estimatedAt,
        openedAt: account.openedAt,
        perAnnuityStartAge: account.perAnnuityStartAge,
        perAnnuityType: account.perAnnuityType,
        perContributionDeductibility: account.perContributionDeductibility,
        perDeductedContributionShareBps:
          account.perDeductedContributionShareBps,
        positions: positionShells,
        taxExitMode: account.taxExitMode,
        taxLots,
        taxProfile,
        transactions,
        valuationSnapshots,
      }).values(),
    ),
    positions,
    positionShells,
    taxLots,
    taxProfile,
    transactionHistory: {
      currentPage: transactionPage.currentPage,
      filters: accountHistoryQuery.transactions.filters,
      pageCount: transactionPage.pageCount,
      totalCount: transactionPage.totalCount,
      transactions: transactionPage.items,
    },
    transactionKindOptions: getTransactionKindFilterOptions(
      account.kind,
      transactionKindFilterSummaries,
    ),
    valuationCoverageByDate: getValuationCoverageByDate({
      accountKind: account.kind,
      positions,
      transactions,
      valuationSnapshots,
      visibleSnapshots: valuationSnapshotGroupPage.items,
    }),
    valuationHistory: {
      currentPage: valuationSnapshotGroupPage.currentPage,
      filters: accountHistoryQuery.valuations.filters,
      pageCount: valuationSnapshotGroupPage.pageCount,
      totalCount: valuationSnapshotGroupPage.totalCount,
      valuationSnapshots: valuationSnapshotGroupPage.items,
    },
    valuationPositionOptions: getValuationPositionFilterOptions(
      valuationPositionFilterSummaries,
    ),
  };
}

function calculateAccountTaxEstimateOrNull({
  account,
  estimatedAt,
  latestAccountValuation,
  positionShells,
  taxLots,
  taxProfile,
  transactions,
  valuationSnapshots,
}: {
  account: PortfolioAccountDetail;
  estimatedAt: Date;
  latestAccountValuation: { totalValue: string } | null;
  positionShells: PortfolioPositionSummary[];
  taxLots: PortfolioTaxLotSummary[];
  taxProfile: PortfolioTaxProfile;
  transactions: PortfolioTransactionSummary[];
  valuationSnapshots: PortfolioValuationSnapshotSummary[];
}) {
  if (!latestAccountValuation) {
    return null;
  }

  return calculatePortfolioAccountTaxEstimate({
    accountKind: account.kind,
    accountId: account.id,
    accountName: account.name,
    estimatedAt,
    grossValue: latestAccountValuation.totalValue,
    openedAt: account.openedAt,
    perAnnuityStartAge: account.perAnnuityStartAge,
    perAnnuityType: account.perAnnuityType,
    perContributionDeductibility: account.perContributionDeductibility,
    perDeductedContributionShareBps: account.perDeductedContributionShareBps,
    positions: positionShells,
    taxExitMode: account.taxExitMode,
    taxLots,
    taxProfile,
    transactions,
    valuationSnapshots,
  });
}

function serializeAnnualPerformanceRow(
  row: ReturnType<typeof calculatePortfolioAnnualPerformance>[number],
): AnnualPerformanceSectionRow {
  return {
    ...row,
    endValue: row.endValue?.toString() ?? null,
    gainLossAmount: row.gainLossAmount?.toString() ?? null,
    netContributionsAmount: row.netContributionsAmount.toString(),
    startValue: row.startValue?.toString() ?? null,
  };
}

function getTransactionKindFilterOptions(
  accountKind: PortfolioAccountDetail['kind'],
  summaries: readonly {
    assetType: PortfolioTransactionSummary['assetType'];
    kind: PortfolioTransactionKind;
  }[],
): AccountHistoryFilterOption[] {
  const optionsByKind = new Map<string, AccountHistoryFilterOption>();

  for (const summary of summaries) {
    if (optionsByKind.has(summary.kind)) {
      continue;
    }

    optionsByKind.set(summary.kind, {
      label: getPortfolioTransactionKindDisplayLabel(
        summary.kind,
        summary.assetType,
        accountKind,
      ),
      value: summary.kind,
    });
  }

  return Array.from(optionsByKind.values());
}

function getValuationPositionFilterOptions(
  summaries: readonly {
    positionLabel: string;
    positionSymbol: string | null;
    value: string;
  }[],
): AccountHistoryFilterOption[] {
  return summaries.map((summary) => ({
    label: summary.positionSymbol
      ? `${summary.positionLabel} · ${summary.positionSymbol}`
      : summary.positionLabel,
    value: summary.value,
  }));
}

function getValuationCoverageByDate({
  accountKind,
  positions,
  transactions,
  valuationSnapshots,
  visibleSnapshots,
}: {
  accountKind: PortfolioAccountDetail['kind'];
  positions: readonly PortfolioPositionHoldingSummary[];
  transactions: readonly PortfolioTransactionSummary[];
  valuationSnapshots: readonly PortfolioValuationSnapshotSummary[];
  visibleSnapshots: readonly PortfolioValuationSnapshotSummary[];
}) {
  const coverageByDate: Record<string, PortfolioPositionHoldingSummary[]> = {};
  const visibleSnapshotsByDate = new Map<
    string,
    PortfolioValuationSnapshotSummary[]
  >();

  for (const snapshot of visibleSnapshots) {
    const dateKey = getUtcDateKey(snapshot.valuedAt);
    const snapshotsAtDate = visibleSnapshotsByDate.get(dateKey) ?? [];

    snapshotsAtDate.push(snapshot);
    visibleSnapshotsByDate.set(dateKey, snapshotsAtDate);
  }

  for (const [dateKey, snapshotsAtDate] of visibleSnapshotsByDate) {
    const firstSnapshot = snapshotsAtDate[0];

    if (!firstSnapshot) {
      continue;
    }

    const valuedPositionIds = new Set(
      snapshotsAtDate.map((snapshot) => snapshot.portfolioPositionId),
    );
    const expectedPositions = getExpectedPortfolioValuationPositionsAtDate(
      accountKind,
      positions,
      transactions,
      valuationSnapshots,
      firstSnapshot.valuedAt,
    );

    coverageByDate[dateKey] = expectedPositions.filter(
      (position) => !valuedPositionIds.has(position.id),
    );
  }

  return coverageByDate;
}

function getUtcDateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function parsePortfolioTransactionKind(
  value: string,
): PortfolioTransactionKind | undefined {
  if (value === ALL_FILTER_VALUES) {
    return undefined;
  }

  return Object.values(PORTFOLIO_TRANSACTION_KINDS).includes(
    value as PortfolioTransactionKind,
  )
    ? (value as PortfolioTransactionKind)
    : undefined;
}
