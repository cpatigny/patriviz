/**
 * @fileoverview Server-side account-detail data loader and summary builder.
 */

import type { AnnualPerformanceSectionRow } from '@/components/portfolio/annual-performance-section';
import type { ProfileSummary } from '@/lib/auth/profile';
import { PORTFOLIO_TRANSACTION_KINDS } from '@/lib/constants/portfolio';
import {
  PORTFOLIO_ANALYTICS_TIMELINE_GRANULARITIES,
  PORTFOLIO_ANALYTICS_TIMELINE_KINDS,
} from '@/lib/portfolio/portfolio-analytics-aggregate-constants';
import {
  findUsablePrismaPortfolioAccountAnalyticsAggregate,
  type PortfolioAccountAnalyticsAggregateSummary,
} from '@/lib/portfolio/portfolio-analytics-aggregate-repository';
import {
  listUsablePrismaPortfolioAccountTimelineAggregate,
  type PortfolioAnalyticsTimelineAggregatePoint,
} from '@/lib/portfolio/portfolio-analytics-timeline-aggregate-repository';
import {
  deserializeAccountWealthTimelineAggregatePoints,
  type SerializedPortfolioAccountValuationTimelinePoint,
} from '@/lib/portfolio/portfolio-analytics-timeline-aggregate-service';
import { findPrismaEarliestPortfolioAccountHistoricalDataDate } from '@/lib/portfolio/portfolio-account-repository';
import { isCompletePortfolioMaterializedAnnualPerformance } from '@/lib/portfolio/portfolio-annual-performance';
import {
  calculatePortfolioUnrealizedGainLoss,
  type PortfolioUnrealizedGainLossSummary,
} from '@/lib/portfolio/portfolio-performance';
import {
  calculatePortfolioRealizedGainLoss,
  getRealizedGainLossStatus,
  type PortfolioRealizedGainLossSummary,
} from '@/lib/portfolio/portfolio-realized-gain-loss';
import { recoverPortfolioCalculationRows } from '@/lib/portfolio/portfolio-calculation-row-limit-recovery';
import { calculatePortfolioPositionMetrics } from '@/lib/portfolio/portfolio-position-metrics';
import { listPrismaPortfolioCorporateActionsByAccountIdForProfile } from '@/lib/portfolio/portfolio-corporate-action-repository';
import {
  getPrismaPortfolioPositionFreshnessByAccountIdForProfile,
  listPrismaPortfolioPositionsByAccountIdForProfile,
} from '@/lib/portfolio/portfolio-position-repository';
import { getPortfolioTransactionKindDisplayLabel } from '@/lib/portfolio/portfolio-position-transaction-rules';
import {
  getPrismaPortfolioTransactionFreshnessByAccountIdForProfile,
  getPrismaPortfolioTransactionHistoryPresenceByAccountIdForProfile,
  listPrismaPortfolioAccountOnboardingTransactionsByAccountIdForProfile,
  listPrismaPortfolioCalculationTransactionsByAccountIdForProfile,
  listPrismaPortfolioTransactionKindFilterSummariesByAccountIdForProfile,
  listPrismaPortfolioTransactionsPageByAccountIdForProfile,
} from '@/lib/portfolio/portfolio-transaction-repository';
import {
  calculatePortfolioAccountCashBalance,
  calculatePortfolioPositionHoldings,
} from '@/lib/portfolio/portfolio-transactions';
import { addMoneyAmounts } from '@/lib/portfolio/portfolio-ledger';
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
  getPrismaPortfolioValuationFreshnessByAccountIdForProfile,
  getPrismaPortfolioValuationHistoryPresenceByAccountIdForProfile,
  listPrismaLatestPortfolioPositionValuationsByAccountIdForProfile,
  listPrismaPortfolioCalculationValuationSnapshotsByAccountIdForProfile,
  listPrismaPortfolioValuationPositionFilterSummariesByAccountIdForProfile,
  listPrismaPortfolioValuationSnapshotGroupPageByAccountIdForProfile,
} from '@/lib/portfolio/portfolio-valuation-repository';
import { getExpectedPortfolioValuationPositionsAtDate } from '@/lib/portfolio/portfolio-valuations';
import {
  centsToMoneyAmount,
  moneyAmountToCents,
} from '@/lib/portfolio/tax/shared/portfolio-tax-money';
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
  PortfolioCorporateActionSummary,
} from '@/lib/types/portfolio';

import {
  ACCOUNT_TRANSACTIONS_PAGE_SIZE,
  ALL_FILTER_VALUES,
  type AccountHistoryFilterOption,
  VALUATION_GROUPS_PAGE_SIZE,
  type AccountHistoryQueryState,
} from '../_components/account-history-query';
import {
  ACCOUNT_DETAIL_TAB_VALUES,
  type AccountDetailTabValue,
} from '../_components/account-detail-tab-values';
import { buildAccountDetailPerformanceData } from './account-detail-performance-data';

export type AccountDetailServerData = {
  accountCashBalance: string;
  accountTaxEstimate: PortfolioAccountTaxEstimate | null;
  accountValuationTimeline: PortfolioAccountValuationTimelinePoint[];
  accountUnrealizedGainLoss: PortfolioUnrealizedGainLossSummary | null;
  accountUnrealizedGainTaxEstimate: PortfolioUnrealizedGainTaxEstimate;
  annualPerformanceRows: AnnualPerformanceSectionRow[];
  estimatedAt: Date;
  hasAnyTransactions: boolean;
  hasAnyValuationSnapshots: boolean;
  hasTaxLots: boolean;
  latestAccountValuation: PortfolioAccountValuationTimelinePoint | null;
  latestPositionValuations: PortfolioPositionLatestValuationSummary[];
  positionMetrics: ReturnType<
    typeof calculatePortfolioPositionMetrics
  > extends Map<string, infer TMetric>
    ? TMetric[]
    : never;
  positions: PortfolioPositionHoldingSummary[];
  positionShells: PortfolioPositionSummary[];
  taxProfile: PortfolioTaxProfile;
  taxLots: PortfolioTaxLotSummary[];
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

export type AccountDetailContentServerData = {
  corporateActions: PortfolioCorporateActionSummary[];
  hasFundingTransaction: boolean;
  hasAnyTransactions: boolean;
  hasAnyValuationSnapshots: boolean;
  latestPositionValuations: PortfolioPositionLatestValuationSummary[];
  positionMetrics: AccountDetailServerData['positionMetrics'];
  positions: PortfolioPositionHoldingSummary[];
  transactionKindOptions?: AccountHistoryFilterOption[] | undefined;
  transactionHistory?:
    | AccountDetailServerData['transactionHistory']
    | undefined;
  valuationCoverageByDate?:
    | Record<string, PortfolioPositionHoldingSummary[]>
    | undefined;
  valuationHistory?: AccountDetailServerData['valuationHistory'] | undefined;
  valuationPositionOptions?: AccountHistoryFilterOption[] | undefined;
};

export type AccountDetailServerDataLoaders = {
  accountAggregate: () => Promise<PortfolioAccountAnalyticsAggregateSummary | null>;
  corporateActions: () => Promise<PortfolioCorporateActionSummary[]>;
  accountHistoryQuery: LoadAccountDetailServerDataInput['accountHistoryQuery'];
  latestPositionValuations: () => Promise<
    PortfolioPositionLatestValuationSummary[]
  >;
  onboardingTransactions: () => Promise<PortfolioTransactionSummary[]>;
  positionFreshness: () => Promise<AccountChartFreshnessSummary>;
  positionShells: () => Promise<PortfolioPositionSummary[]>;
  taxLots: () => Promise<PortfolioTaxLotSummary[]>;
  earliestHistoricalDataDate: () => Promise<Date | null>;
  transactionHistoryPresence: () => Promise<{ hasAnyTransactions: boolean }>;
  transactionKindFilterSummaries: () => Promise<
    Array<{
      assetType: PortfolioTransactionSummary['assetType'];
      kind: PortfolioTransactionKind;
    }>
  >;
  transactionPage: () => Promise<{
    currentPage: number;
    items: PortfolioTransactionSummary[];
    pageCount: number;
    totalCount: number;
  }>;
  transactionFreshness: () => Promise<AccountChartFreshnessSummary>;
  transactions: () => Promise<PortfolioTransactionSummary[]>;
  valuationHistoryPresence: () => Promise<{
    hasAnyValuationSnapshots: boolean;
  }>;
  valuationPositionFilterSummaries: () => Promise<
    Array<{
      positionLabel: string;
      positionSymbol: string | null;
      value: string;
    }>
  >;
  valuationSnapshotGroupPage: () => Promise<{
    currentPage: number;
    items: PortfolioValuationSnapshotSummary[];
    pageCount: number;
    totalCount: number;
  }>;
  valuationFreshness: () => Promise<AccountChartFreshnessSummary>;
  valuationSnapshots: () => Promise<PortfolioValuationSnapshotSummary[]>;
};

export type AccountSummaryServerData = Pick<
  AccountDetailServerData,
  | 'accountCashBalance'
  | 'accountTaxEstimate'
  | 'accountUnrealizedGainLoss'
  | 'estimatedAt'
  | 'hasTaxLots'
  | 'latestAccountValuation'
> & {
  accountUnrealizedGainTaxEstimate: PortfolioUnrealizedGainTaxEstimate | null;
};

export type AccountOnboardingServerData = {
  hasAnyValuationSnapshots: boolean;
  hasFundingTransaction: boolean;
  initialValuationValuesByPositionId: Record<string, string>;
  positions: PortfolioPositionHoldingSummary[];
};

export type AccountFiscalServerData = Pick<
  AccountDetailServerData,
  'positionShells' | 'taxLots'
>;

export type AccountAnalysisServerData = {
  /** Undefined retains the aggregate-first chart action when bounded inputs are incomplete. */
  accountValuationTimeline:
    | PortfolioAccountValuationTimelinePoint[]
    | undefined;
  annualPerformanceRows: AnnualPerformanceSectionRow[];
  chartDataVersion: string;
  hasAnyValuationSnapshots: boolean;
  positions: PortfolioPositionSummary[];
  realizedGainLoss: PortfolioRealizedGainLossSummary | null;
};

type AccountChartFreshnessSummary = {
  count: number;
  latestUpdatedAt: Date | null;
};

export type AccountHeaderActionsServerData = Pick<
  AccountDetailServerData,
  'hasAnyTransactions' | 'hasAnyValuationSnapshots' | 'positionShells'
> & {
  earliestHistoricalDataDate: Date | null;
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
 * Creates lazy, request-scoped account-detail repository loaders.
 *
 * @param input Profile, account, and current history query state.
 * @returns Shared loaders that route sections can invoke independently.
 */
export function createAccountDetailServerDataLoaders({
  account,
  accountHistoryQuery,
  profile,
}: LoadAccountDetailServerDataInput): AccountDetailServerDataLoaders {
  return {
    accountAggregate: memoizeRequestLoader(() =>
      findUsablePrismaPortfolioAccountAnalyticsAggregate({
        portfolioAccountId: account.id,
        profileId: profile.id,
      }),
    ),
    accountHistoryQuery,
    corporateActions: memoizeRequestLoader(() =>
      listPrismaPortfolioCorporateActionsByAccountIdForProfile(
        profile.id,
        account.id,
      ),
    ),
    latestPositionValuations: memoizeRequestLoader(() =>
      listPrismaLatestPortfolioPositionValuationsByAccountIdForProfile(
        profile.id,
        account.id,
      ),
    ),
    onboardingTransactions: memoizeRequestLoader(() =>
      listPrismaPortfolioAccountOnboardingTransactionsByAccountIdForProfile(
        profile.id,
        account.id,
      ),
    ),
    positionFreshness: memoizeRequestLoader(() =>
      getPrismaPortfolioPositionFreshnessByAccountIdForProfile({
        accountId: account.id,
        profileId: profile.id,
      }),
    ),
    positionShells: memoizeRequestLoader(() =>
      listPrismaPortfolioPositionsByAccountIdForProfile(profile.id, account.id),
    ),
    taxLots: memoizeRequestLoader(() =>
      recoverPortfolioCalculationRows(
        listPrismaPortfolioTaxLotsByAccountIdForProfile({
          accountId: account.id,
          profileId: profile.id,
        }),
        'account-detail.taxLots',
      ),
    ),
    earliestHistoricalDataDate: memoizeRequestLoader(() =>
      findPrismaEarliestPortfolioAccountHistoricalDataDate({
        accountId: account.id,
        profileId: profile.id,
      }),
    ),
    transactionHistoryPresence: memoizeRequestLoader(() =>
      getPrismaPortfolioTransactionHistoryPresenceByAccountIdForProfile(
        profile.id,
        account.id,
      ),
    ),
    transactionKindFilterSummaries: memoizeRequestLoader(() =>
      listPrismaPortfolioTransactionKindFilterSummariesByAccountIdForProfile(
        profile.id,
        account.id,
      ),
    ),
    transactionPage: memoizeRequestLoader(() =>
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
    ),
    transactionFreshness: memoizeRequestLoader(() =>
      getPrismaPortfolioTransactionFreshnessByAccountIdForProfile({
        accountId: account.id,
        profileId: profile.id,
      }),
    ),
    transactions: memoizeRequestLoader(() =>
      recoverPortfolioCalculationRows(
        listPrismaPortfolioCalculationTransactionsByAccountIdForProfile(
          profile.id,
          account.id,
        ),
        'account-detail.transactions',
      ),
    ),
    valuationHistoryPresence: memoizeRequestLoader(() =>
      getPrismaPortfolioValuationHistoryPresenceByAccountIdForProfile(
        profile.id,
        account.id,
      ),
    ),
    valuationPositionFilterSummaries: memoizeRequestLoader(() =>
      listPrismaPortfolioValuationPositionFilterSummariesByAccountIdForProfile(
        profile.id,
        account.id,
      ),
    ),
    valuationSnapshotGroupPage: memoizeRequestLoader(() =>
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
    ),
    valuationFreshness: memoizeRequestLoader(() =>
      getPrismaPortfolioValuationFreshnessByAccountIdForProfile({
        accountId: account.id,
        profileId: profile.id,
      }),
    ),
    valuationSnapshots: memoizeRequestLoader(() =>
      recoverPortfolioCalculationRows(
        listPrismaPortfolioCalculationValuationSnapshotsByAccountIdForProfile(
          profile.id,
          account.id,
        ),
        'account-detail.valuationSnapshots',
      ),
    ),
  };
}

function memoizeRequestLoader<T>(load: () => Promise<T>) {
  let promise: Promise<T> | undefined;
  return () => {
    promise ??= load();
    return promise;
  };
}

/**
 * Loads and derives the server-owned account-detail data passed to the page.
 *
 * @param input Profile, account, and current history query state.
 * @returns Account summary, tab data, fiscal data, and paginated histories.
 */
export async function loadAccountDetailServerData(
  input: LoadAccountDetailServerDataInput,
): Promise<AccountDetailContentServerData> {
  return loadAccountDetailContentServerData({
    account: input.account,
    dataLoaders: createAccountDetailServerDataLoaders(input),
    profile: input.profile,
  });
}

/**
 * Resolves the minimal data required by account header actions.
 *
 * @param input Shared account detail loaders.
 * @returns Linked-data flags used by account mutation controls.
 */
export async function loadAccountHeaderActionsServerData({
  dataLoaders,
}: {
  dataLoaders: AccountDetailServerDataLoaders;
}): Promise<AccountHeaderActionsServerData> {
  const [
    positionShells,
    transactionHistoryPresence,
    valuationHistoryPresence,
    earliestHistoricalDataDate,
  ] = await Promise.all([
    dataLoaders.positionShells(),
    dataLoaders.transactionHistoryPresence(),
    dataLoaders.valuationHistoryPresence(),
    dataLoaders.earliestHistoricalDataDate(),
  ]);

  return {
    earliestHistoricalDataDate,
    hasAnyTransactions: transactionHistoryPresence.hasAnyTransactions,
    hasAnyValuationSnapshots: valuationHistoryPresence.hasAnyValuationSnapshots,
    positionShells,
  };
}

/**
 * Resolves the minimal account setup state shared by summary and onboarding.
 *
 * @param input Account scope and shared request loaders.
 * @returns Active holdings, valuation presence, and setup transaction facts.
 */
export async function loadAccountOnboardingServerData({
  account,
  dataLoaders,
}: {
  account: PortfolioAccountDetail;
  dataLoaders: AccountDetailServerDataLoaders;
}): Promise<AccountOnboardingServerData> {
  const [positionShells, transactions, valuationPresence] = await Promise.all([
    dataLoaders.positionShells(),
    dataLoaders.onboardingTransactions(),
    dataLoaders.valuationHistoryPresence(),
  ]);

  return {
    hasAnyValuationSnapshots: valuationPresence.hasAnyValuationSnapshots,
    hasFundingTransaction: transactions.some(
      (transaction) =>
        transaction.kind === PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
    ),
    initialValuationValuesByPositionId:
      getInitialValuationValuesByPositionId(transactions),
    positions: calculatePortfolioPositionHoldings(
      account.kind,
      positionShells,
      transactions,
    ).filter((position) => !position.isArchived),
  };
}

function getInitialValuationValuesByPositionId(
  transactions: readonly PortfolioTransactionSummary[],
) {
  return Object.fromEntries(
    transactions.flatMap((transaction) => {
      if (
        transaction.kind !== PORTFOLIO_TRANSACTION_KINDS.positionOpening ||
        !transaction.portfolioPositionId ||
        Number(transaction.amount) <= 0
      ) {
        return [];
      }

      return [[transaction.portfolioPositionId, transaction.amount]];
    }),
  );
}

/**
 * Resolves the account summary card data without waiting for paginated history
 * sections.
 *
 * @param input Account, profile, and shared account detail loaders.
 * @returns Account KPI and fiscal summary values.
 */
export async function loadAccountSummaryServerData({
  account,
  dataLoaders,
  profile,
}: {
  account: PortfolioAccountDetail;
  dataLoaders: AccountDetailServerDataLoaders;
  profile: ProfileSummary;
}): Promise<AccountSummaryServerData> {
  const aggregate = await dataLoaders.accountAggregate();

  if (aggregate && isCoherentAccountSummaryAggregate(aggregate)) {
    return createAccountSummaryServerDataFromAggregate(account, aggregate);
  }

  const [
    corporateActions,
    positionShells,
    transactions,
    valuationSnapshots,
    taxLots,
  ] = await Promise.all([
    dataLoaders.corporateActions(),
    dataLoaders.positionShells(),
    dataLoaders.transactions(),
    dataLoaders.valuationSnapshots(),
    dataLoaders.taxLots(),
  ]);
  const estimatedAt = new Date();
  const calculationData = buildAccountCalculationData({
    account,
    corporateActions,
    estimatedAt,
    positionShells,
    profile,
    taxLots,
    transactions,
    valuationSnapshots,
  });

  return {
    accountCashBalance: calculatePortfolioAccountCashBalance(
      account.kind,
      transactions,
    ),
    accountTaxEstimate: calculateAccountTaxEstimateOrNull({
      account,
      estimatedAt,
      latestAccountValuation: calculationData.latestAccountValuation,
      positionShells,
      taxLots,
      taxProfile: calculationData.taxProfile,
      transactions,
      valuationSnapshots,
      corporateActions,
    }),
    accountUnrealizedGainLoss: calculationData.accountUnrealizedGainLoss,
    accountUnrealizedGainTaxEstimate:
      calculationData.accountUnrealizedGainTaxEstimate,
    estimatedAt,
    hasTaxLots: taxLots.length > 0,
    latestAccountValuation: calculationData.latestAccountValuation,
  };
}

function createAccountSummaryServerDataFromAggregate(
  account: PortfolioAccountDetail,
  aggregate: PortfolioAccountAnalyticsAggregateSummary,
): AccountSummaryServerData {
  const accountTaxEstimate =
    aggregate.taxTrackingSummary?.accountEstimates.find(
      (estimate) => estimate.accountId === account.id,
    ) ?? null;
  const accountUnrealizedGainTaxEstimate =
    aggregate.unrealizedGainTaxTrackingSummary?.accountEstimates.find(
      (estimate) => estimate.accountId === account.id,
    ) ?? null;

  return {
    accountCashBalance: aggregate.cashBalance,
    accountTaxEstimate,
    accountUnrealizedGainLoss:
      createAccountUnrealizedGainLossFromAggregate(aggregate),
    accountUnrealizedGainTaxEstimate,
    estimatedAt: aggregate.computedAt ?? new Date(),
    hasTaxLots:
      Boolean(aggregate.taxTrackingSummary) ||
      Boolean(aggregate.unrealizedGainTaxTrackingSummary),
    latestAccountValuation:
      createLatestAccountValuationFromAggregate(aggregate),
  };
}

/**
 * Checks the latest account valuation invariant before trusting a materialized
 * aggregate for above-the-fold account summary cards.
 *
 * @param aggregate Materialized account analytics row returned by persistence.
 * @returns True when the latest total can be displayed consistently.
 */
function isCoherentAccountSummaryAggregate(
  aggregate: PortfolioAccountAnalyticsAggregateSummary,
) {
  if (!aggregate.latestTotalValue && !aggregate.latestValuedAt) {
    return true;
  }

  if (!aggregate.latestTotalValue || !aggregate.latestValuedAt) {
    return false;
  }

  return (
    aggregate.latestTotalValue ===
    addMoneyAmounts(
      aggregate.latestPositionValue ?? '0.00',
      aggregate.latestCashBalance ?? '0.00',
    )
  );
}

function createAccountUnrealizedGainLossFromAggregate(
  aggregate: PortfolioAccountAnalyticsAggregateSummary,
): PortfolioUnrealizedGainLossSummary | null {
  if (aggregate.unrealizedGainLossAmount === null) {
    return null;
  }

  const currentValueTotal = aggregate.latestPositionValue ?? '0.00';

  return {
    amount: aggregate.unrealizedGainLossAmount,
    costBasisTotal: centsToMoneyAmount(
      moneyAmountToCents(currentValueTotal) -
        moneyAmountToCents(aggregate.unrealizedGainLossAmount),
    ),
    currentValueTotal,
    excludedCashAccountNames: [],
    excludedCashValueTotal: '0.00',
    excludedUnmeasurablePositions: [],
    excludedUnmeasurablePositionsCount: 0,
    excludedUnmeasurableValueTotal: '0.00',
    rate:
      aggregate.unrealizedGainLossRate === null
        ? null
        : Number(aggregate.unrealizedGainLossRate),
  };
}

function createLatestAccountValuationFromAggregate(
  aggregate: PortfolioAccountAnalyticsAggregateSummary,
): PortfolioAccountValuationTimelinePoint | null {
  if (!aggregate.latestTotalValue || !aggregate.latestValuedAt) {
    return null;
  }

  return {
    cashBalance: aggregate.latestCashBalance ?? '0.00',
    positionValueTotal: aggregate.latestPositionValue ?? '0.00',
    positions: [],
    totalValue: aggregate.latestTotalValue,
    valuationCoverage: {
      isComplete: true,
      totalPositionsCount: 0,
      valuedPositionsCount: 0,
    },
    valuedAt: aggregate.latestValuedAt,
  };
}

/**
 * Resolves fiscal card inputs independently from account history tabs.
 *
 * @param input Shared account detail loaders.
 * @returns Fiscal lots and position shells needed by the fiscal card.
 */
export async function loadAccountFiscalServerData({
  dataLoaders,
}: {
  dataLoaders: AccountDetailServerDataLoaders;
}): Promise<AccountFiscalServerData> {
  const [positionShells, taxLots] = await Promise.all([
    dataLoaders.positionShells(),
    dataLoaders.taxLots(),
  ]);

  return { positionShells, taxLots };
}

/**
 * Resolves below-the-fold account analysis data from the shared request-scoped
 * loaders also available to the detail tabs.
 *
 * @param input Account and shared account detail loaders.
 * @returns Account chart timelines and annual performance rows.
 */
export async function loadAccountAnalysisServerData({
  account,
  dataLoaders,
  profileId,
}: {
  account: PortfolioAccountDetail;
  dataLoaders: AccountDetailServerDataLoaders;
  profileId: string;
}): Promise<AccountAnalysisServerData> {
  const [
    aggregate,
    positionFreshness,
    transactionFreshness,
    valuationFreshness,
  ] = await Promise.all([
    dataLoaders.accountAggregate(),
    dataLoaders.positionFreshness(),
    dataLoaders.transactionFreshness(),
    dataLoaders.valuationFreshness(),
  ]);
  const chartDataVersion = createAccountChartDataVersion({
    positions: positionFreshness,
    transactions: transactionFreshness,
    valuations: valuationFreshness,
  });
  const aggregateAnalysis = await loadCompleteAccountAggregateAnalysis({
    account,
    aggregate,
    dataLoaders,
    profileId,
  });

  if (aggregateAnalysis) {
    return {
      ...aggregateAnalysis,
      chartDataVersion,
      hasAnyValuationSnapshots: valuationFreshness.count > 0,
    };
  }

  const [
    corporateActions,
    positionShells,
    transactions,
    valuationSnapshots,
    valuationHistoryPresence,
  ] = await Promise.all([
    dataLoaders.corporateActions(),
    dataLoaders.positionShells(),
    dataLoaders.transactions(),
    dataLoaders.valuationSnapshots(),
    dataLoaders.valuationHistoryPresence(),
  ]);
  const performanceData = buildAccountDetailPerformanceData({
    accountKind: account.kind,
    corporateActions,
    positions: positionShells,
    transactions,
    valuationSnapshots,
  });

  return {
    accountValuationTimeline:
      transactionFreshness.count > transactions.length ||
      valuationFreshness.count > valuationSnapshots.length
        ? undefined
        : performanceData.accountValuationTimeline,
    annualPerformanceRows: performanceData.annualPerformanceRows,
    chartDataVersion,
    hasAnyValuationSnapshots: valuationHistoryPresence.hasAnyValuationSnapshots,
    positions: calculatePortfolioPositionHoldings(
      account.kind,
      positionShells,
      transactions,
      valuationSnapshots,
      corporateActions,
    ).filter((position) => !position.isArchived),
    realizedGainLoss: createAccountRealizedGainLoss({
      accountKind: account.kind,
      aggregate,
      positions: positionShells,
      transactions,
      valuationSnapshots,
      corporateActions,
    }),
  };
}

/**
 * Resolves account analysis from complete, coherent materialized aggregates.
 *
 * @param input Account scope, summary aggregate, and shared bounded loaders.
 * @returns Aggregate-backed analysis, or null when histories must be rebuilt.
 */
async function loadCompleteAccountAggregateAnalysis({
  account,
  aggregate,
  dataLoaders,
  profileId,
}: {
  account: PortfolioAccountDetail;
  aggregate: PortfolioAccountAnalyticsAggregateSummary | null;
  dataLoaders: AccountDetailServerDataLoaders;
  profileId: string;
}): Promise<Omit<
  AccountAnalysisServerData,
  'chartDataVersion' | 'hasAnyValuationSnapshots'
> | null> {
  if (
    !aggregate ||
    !isCoherentAccountSummaryAggregate(aggregate) ||
    !isCompletePortfolioMaterializedAnnualPerformance(
      aggregate.annualPerformance,
    )
  ) {
    return null;
  }

  const rows =
    await listUsablePrismaPortfolioAccountTimelineAggregate<SerializedPortfolioAccountValuationTimelinePoint>(
      {
        granularity: PORTFOLIO_ANALYTICS_TIMELINE_GRANULARITIES.daily,
        kind: PORTFOLIO_ANALYTICS_TIMELINE_KINDS.wealth,
        portfolioAccountId: account.id,
        profileId,
      },
    );
  const accountValuationTimeline =
    deserializeAccountWealthTimelineAggregatePoints(
      rows.map((row) => row.value),
    );
  const realizedGainLoss =
    createAccountRealizedGainLossFromAggregate(aggregate);

  if (
    realizedGainLoss === undefined ||
    !isCoherentAccountAnalysisTimelineGeneration(aggregate, rows) ||
    !isCoherentAccountAnalysisTimeline(aggregate, accountValuationTimeline)
  ) {
    return null;
  }

  const positionShells = await dataLoaders.positionShells();

  return {
    accountValuationTimeline,
    annualPerformanceRows: aggregate.annualPerformance.rows,
    positions: positionShells.filter((position) => !position.isArchived),
    realizedGainLoss,
  };
}

/**
 * Verifies that every materialized timeline row belongs to one generation that
 * is at least as recent as the summary aggregate generation.
 *
 * @param aggregate Fresh account summary aggregate.
 * @param rows Fresh materialized timeline rows with persistence metadata.
 * @returns True when rows are empty or their generation is complete and current.
 */
function isCoherentAccountAnalysisTimelineGeneration(
  aggregate: PortfolioAccountAnalyticsAggregateSummary,
  rows: readonly PortfolioAnalyticsTimelineAggregatePoint[],
) {
  if (rows.length === 0) {
    return true;
  }

  const aggregateComputedAt = aggregate.computedAt;
  const timelineComputedAt = rows[0]?.computedAt;

  if (!aggregateComputedAt || !timelineComputedAt) {
    return false;
  }

  const timelineGeneration = timelineComputedAt.getTime();

  return (
    timelineGeneration >= aggregateComputedAt.getTime() &&
    rows.every((row) => row.computedAt?.getTime() === timelineGeneration)
  );
}

/**
 * Verifies that the materialized timeline and current summary describe the
 * same latest account valuation.
 *
 * @param aggregate Fresh account summary aggregate.
 * @param timeline Fresh materialized account valuation timeline.
 * @returns True when empty coverage or the latest point is coherent.
 */
function isCoherentAccountAnalysisTimeline(
  aggregate: PortfolioAccountAnalyticsAggregateSummary,
  timeline: readonly PortfolioAccountValuationTimelinePoint[],
) {
  if (!aggregate.latestTotalValue && !aggregate.latestValuedAt) {
    return timeline.length === 0;
  }

  const latestPoint = timeline[0];

  if (
    !latestPoint ||
    !aggregate.latestTotalValue ||
    !aggregate.latestValuedAt
  ) {
    return false;
  }

  return (
    latestPoint.totalValue === aggregate.latestTotalValue &&
    latestPoint.cashBalance === (aggregate.latestCashBalance ?? '0.00') &&
    latestPoint.positionValueTotal ===
      (aggregate.latestPositionValue ?? '0.00') &&
    latestPoint.valuedAt.getTime() === aggregate.latestValuedAt.getTime()
  );
}

function createAccountRealizedGainLoss({
  accountKind,
  aggregate,
  positions,
  transactions,
  valuationSnapshots,
  corporateActions,
}: {
  accountKind: PortfolioAccountDetail['kind'];
  aggregate: PortfolioAccountAnalyticsAggregateSummary | null;
  positions: readonly PortfolioPositionSummary[];
  transactions: readonly PortfolioTransactionSummary[];
  valuationSnapshots: readonly PortfolioValuationSnapshotSummary[];
  corporateActions: readonly PortfolioCorporateActionSummary[];
}): PortfolioRealizedGainLossSummary | null {
  const aggregateSummary =
    createAccountRealizedGainLossFromAggregate(aggregate);

  if (aggregateSummary !== undefined) {
    return aggregateSummary;
  }

  return calculatePortfolioRealizedGainLoss({
    accountKind,
    positions,
    transactions,
    valuationSnapshots,
    corporateActions,
  });
}

function createAccountRealizedGainLossFromAggregate(
  aggregate: PortfolioAccountAnalyticsAggregateSummary | null,
): PortfolioRealizedGainLossSummary | null | undefined {
  if (
    !aggregate ||
    aggregate.realizedGainLossTransactionCount === null ||
    aggregate.realizedGainLossExcludedCount === null
  ) {
    return undefined;
  }

  const transactionCount = aggregate.realizedGainLossTransactionCount;
  const excludedCount = aggregate.realizedGainLossExcludedCount;

  if (transactionCount === 0 && excludedCount === 0) {
    return null;
  }

  const status = getRealizedGainLossStatus({
    excludedCount,
    transactionCount,
  });
  const hasComputableAmount = status !== 'not_computable';

  return {
    amount: hasComputableAmount ? aggregate.realizedGainLossAmount : null,
    directFeesTotal: hasComputableAmount
      ? aggregate.realizedGainLossDirectFees
      : null,
    excludedCount,
    removedCostBasisTotal: hasComputableAmount
      ? aggregate.realizedGainLossCostBasis
      : null,
    salesProceedsTotal: hasComputableAmount
      ? aggregate.realizedGainLossSalesProceeds
      : null,
    status,
    transactionCount,
  };
}

/**
 * Builds a stable account chart freshness key from the data families that
 * affect account-level timelines.
 *
 * @param input Position, transaction, and valuation freshness summaries.
 * @returns Primitive version string suitable for client effect dependencies.
 */
function createAccountChartDataVersion(input: {
  positions: AccountChartFreshnessSummary;
  transactions: AccountChartFreshnessSummary;
  valuations: AccountChartFreshnessSummary;
}) {
  return [
    createAccountChartFreshnessSegment('positions', input.positions),
    createAccountChartFreshnessSegment('transactions', input.transactions),
    createAccountChartFreshnessSegment('valuations', input.valuations),
  ].join('|');
}

function createAccountChartFreshnessSegment(
  label: string,
  summary: AccountChartFreshnessSummary,
) {
  return [
    label,
    summary.count,
    summary.latestUpdatedAt?.toISOString() ?? 'none',
  ].join(':');
}

/**
 * Resolves the full account detail content data for tabs, charts, and
 * position-level metrics.
 *
 * @param input Account, profile, and shared account detail loaders.
 * @returns Full account detail content payload.
 */
export async function loadAccountDetailContentServerData({
  account,
  dataLoaders,
  initialTab = ACCOUNT_DETAIL_TAB_VALUES.positions,
  profile,
}: {
  account: PortfolioAccountDetail;
  dataLoaders: AccountDetailServerDataLoaders;
  initialTab?: AccountDetailTabValue | undefined;
  profile: ProfileSummary;
}): Promise<AccountDetailContentServerData> {
  if (initialTab === ACCOUNT_DETAIL_TAB_VALUES.transactions) {
    const [
      corporateActions,
      positionShells,
      transactions,
      transactionHistoryPresence,
      valuationHistoryPresence,
      transactionPage,
      transactionKindFilterSummaries,
    ] = await Promise.all([
      dataLoaders.corporateActions(),
      dataLoaders.positionShells(),
      dataLoaders.onboardingTransactions(),
      dataLoaders.transactionHistoryPresence(),
      dataLoaders.valuationHistoryPresence(),
      dataLoaders.transactionPage(),
      dataLoaders.transactionKindFilterSummaries(),
    ]);

    return {
      corporateActions,
      hasFundingTransaction: transactions.some(
        (transaction) =>
          transaction.kind === PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
      ),
      hasAnyTransactions: transactionHistoryPresence.hasAnyTransactions,
      hasAnyValuationSnapshots:
        valuationHistoryPresence.hasAnyValuationSnapshots,
      latestPositionValuations: [],
      positionMetrics: [],
      positions: calculatePortfolioPositionHoldings(
        account.kind,
        positionShells,
        transactions,
        [],
        corporateActions,
      ),
      transactionHistory: {
        currentPage: transactionPage.currentPage,
        filters: dataLoaders.accountHistoryQuery.transactions.filters,
        pageCount: transactionPage.pageCount,
        totalCount: transactionPage.totalCount,
        transactions: transactionPage.items,
      },
      transactionKindOptions: getTransactionKindFilterOptions(
        account.kind,
        transactionKindFilterSummaries,
      ),
    };
  }

  if (initialTab === ACCOUNT_DETAIL_TAB_VALUES.valuations) {
    const [
      corporateActions,
      positionShells,
      transactions,
      valuationSnapshots,
      valuationHistoryPresence,
      latestPositionValuations,
      valuationSnapshotGroupPage,
      valuationPositionFilterSummaries,
    ] = await Promise.all([
      dataLoaders.corporateActions(),
      dataLoaders.positionShells(),
      dataLoaders.onboardingTransactions(),
      dataLoaders.valuationSnapshots(),
      dataLoaders.valuationHistoryPresence(),
      dataLoaders.latestPositionValuations(),
      dataLoaders.valuationSnapshotGroupPage(),
      dataLoaders.valuationPositionFilterSummaries(),
    ]);
    const positions = calculatePortfolioPositionHoldings(
      account.kind,
      positionShells,
      transactions,
      valuationSnapshots,
      corporateActions,
    );

    return {
      corporateActions,
      hasFundingTransaction: false,
      hasAnyTransactions: false,
      hasAnyValuationSnapshots:
        valuationHistoryPresence.hasAnyValuationSnapshots,
      latestPositionValuations,
      positionMetrics: [],
      positions,
      valuationCoverageByDate: getValuationCoverageByDate({
        accountKind: account.kind,
        corporateActions,
        positions,
        transactions,
        valuationSnapshots,
        visibleSnapshots: valuationSnapshotGroupPage.items,
      }),
      valuationHistory: {
        currentPage: valuationSnapshotGroupPage.currentPage,
        filters: dataLoaders.accountHistoryQuery.valuations.filters,
        pageCount: valuationSnapshotGroupPage.pageCount,
        totalCount: valuationSnapshotGroupPage.totalCount,
        valuationSnapshots: valuationSnapshotGroupPage.items,
      },
      valuationPositionOptions: getValuationPositionFilterOptions(
        valuationPositionFilterSummaries,
      ),
    };
  }

  const taxLotsPromise = dataLoaders.taxLots();
  const [
    corporateActions,
    positionShells,
    transactions,
    valuationSnapshots,
    transactionHistoryPresence,
    valuationHistoryPresence,
    latestPositionValuations,
  ] = await Promise.all([
    dataLoaders.corporateActions(),
    dataLoaders.positionShells(),
    dataLoaders.transactions(),
    dataLoaders.valuationSnapshots(),
    dataLoaders.transactionHistoryPresence(),
    dataLoaders.valuationHistoryPresence(),
    dataLoaders.latestPositionValuations(),
  ]);
  const positions = calculatePortfolioPositionHoldings(
    account.kind,
    positionShells,
    transactions,
    valuationSnapshots,
    corporateActions,
  );

  const contentData: AccountDetailContentServerData = {
    corporateActions,
    hasFundingTransaction: transactions.some(
      (transaction) =>
        transaction.kind === PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
    ),
    hasAnyTransactions: transactionHistoryPresence.hasAnyTransactions,
    hasAnyValuationSnapshots: valuationHistoryPresence.hasAnyValuationSnapshots,
    latestPositionValuations,
    positionMetrics: [],
    positions,
  };

  const taxLots = await taxLotsPromise;
  const estimatedAt = new Date();
  const calculationData = buildAccountCalculationData({
    account,
    corporateActions,
    estimatedAt,
    positionShells,
    profile,
    taxLots,
    transactions,
    valuationSnapshots,
  });

  return {
    ...contentData,
    positionMetrics: Array.from(
      calculatePortfolioPositionMetrics({
        accountId: account.id,
        accountKind: account.kind,
        accountName: account.name,
        corporateActions,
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
        taxProfile: calculationData.taxProfile,
        transactions,
        valuationSnapshots,
      }).values(),
    ),
  };
}

function calculateAccountTaxEstimateOrNull({
  account,
  corporateActions,
  estimatedAt,
  latestAccountValuation,
  positionShells,
  taxLots,
  taxProfile,
  transactions,
  valuationSnapshots,
}: {
  account: PortfolioAccountDetail;
  corporateActions: PortfolioCorporateActionSummary[];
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
    corporateActions,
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

function buildAccountCalculationData({
  account,
  corporateActions,
  estimatedAt,
  positionShells,
  profile,
  taxLots,
  transactions,
  valuationSnapshots,
}: {
  account: PortfolioAccountDetail;
  corporateActions: PortfolioCorporateActionSummary[];
  estimatedAt: Date;
  positionShells: PortfolioPositionSummary[];
  profile: ProfileSummary;
  taxLots: PortfolioTaxLotSummary[];
  transactions: PortfolioTransactionSummary[];
  valuationSnapshots: PortfolioValuationSnapshotSummary[];
}) {
  const performanceData = buildAccountDetailPerformanceData({
    accountKind: account.kind,
    corporateActions,
    positions: positionShells,
    transactions,
    valuationSnapshots,
  });
  const taxProfile = createPortfolioTaxProfile({
    taxCapitalLossCarryforwardAmount: profile.taxCapitalLossCarryforwardAmount,
    taxCapitalLossCarryforwards: profile.taxCapitalLossCarryforwards,
    taxCapitalLossCarryforwardTaxYear:
      profile.taxCapitalLossCarryforwardTaxYear,
    taxHouseholdStatus: profile.taxHouseholdStatus,
    taxMarginalIncomeRate: profile.taxMarginalIncomeRate,
  });
  const accountUnrealizedGainLoss = calculatePortfolioUnrealizedGainLoss([
    {
      accountKind: account.kind,
      accountName: account.name,
      corporateActions,
      positions: positionShells,
      transactions,
      valuationSnapshots,
    },
  ]);

  return {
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
    latestAccountValuation: performanceData.latestAccountValuation,
    taxProfile,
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
  corporateActions,
  positions,
  transactions,
  valuationSnapshots,
  visibleSnapshots,
}: {
  accountKind: PortfolioAccountDetail['kind'];
  corporateActions: readonly PortfolioCorporateActionSummary[];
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
      corporateActions,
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
