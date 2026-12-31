/**
 * @fileoverview Server-side dashboard data loader and portfolio summary
 * builder.
 */

import { serializeAnnualPerformanceSectionRows } from '@/components/portfolio/annual-performance-section-model';
import { cache } from 'react';
import { z } from 'zod';

import type { ProfileSummary } from '@/lib/auth/profile';
import { CACHE_SCOPES } from '@/lib/cache/cache-keys';
import { CACHE_TTL_SECONDS } from '@/lib/cache/cache-policies';
import { readThroughCache } from '@/lib/cache/cache-runtime';
import {
  DASHBOARD_CACHE_NAMES,
  createDashboardKpiCacheParts,
  createDashboardProfileCacheParts,
} from '@/lib/cache/portfolio-cache';
import {
  DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY,
  PORTFOLIO_ACCOUNT_KIND_LABELS,
} from '@/lib/constants/portfolio';
import {
  findUsablePrismaPortfolioProfileAnalyticsAggregate,
  listPrismaActivePortfolioAccountAnalyticsAggregateCoverage,
  type PortfolioAccountAnalyticsAggregateSummary,
} from '@/lib/portfolio/portfolio-analytics-aggregate-repository';
import { createPortfolioAggregateCurrentWealthTimeline } from '@/lib/portfolio/portfolio-analytics-aggregate-service';
import {
  PORTFOLIO_ANALYTICS_TIMELINE_GRANULARITIES,
  PORTFOLIO_ANALYTICS_TIMELINE_KINDS,
} from '@/lib/portfolio/portfolio-analytics-aggregate-constants';
import { listUsablePrismaPortfolioProfileTimelineAggregate } from '@/lib/portfolio/portfolio-analytics-timeline-aggregate-repository';
import {
  deserializeInvestmentValueTimelineAggregatePoints,
  deserializeProfileWealthTimelineAggregatePoints,
} from '@/lib/portfolio/portfolio-analytics-timeline-aggregate-service';
import { downsamplePortfolioChartTimeline } from '@/lib/portfolio/portfolio-chart-timelines';
import { calculatePortfolioNetCashContributions } from '@/lib/portfolio/portfolio-ledger';
import { listPrismaActivePortfolioAccountsByProfileId } from '@/lib/portfolio/portfolio-account-repository';
import {
  calculatePortfolioAnnualPerformance,
  isCompletePortfolioMaterializedAnnualPerformance,
  selectPortfolioAnnualPerformanceInput,
} from '@/lib/portfolio/portfolio-annual-performance';
import { listPrismaPortfolioCorporateActionsByProfileId } from '@/lib/portfolio/portfolio-corporate-action-repository';
import {
  positionsForValuationHistory,
  reconcilePortfolioDisposals,
} from '@/lib/portfolio/portfolio-disposal-valuations';
import { recoverPortfolioCalculationRows } from '@/lib/portfolio/portfolio-calculation-row-limit-recovery';
import {
  calculatePortfolioInvestmentValueTimeline,
  calculatePortfolioUnrealizedGainLoss,
  type PortfolioUnrealizedGainLossSummary,
} from '@/lib/portfolio/portfolio-performance';
import {
  calculatePortfolioRealizedGainLoss,
  getRealizedGainLossStatus,
  type PortfolioRealizedGainLossSummary,
} from '@/lib/portfolio/portfolio-realized-gain-loss';
import {
  listPrismaPortfolioPositionsByProfileId,
  type PortfolioPositionSummaryWithAccountId,
} from '@/lib/portfolio/portfolio-position-repository';
import {
  listPrismaPortfolioDashboardTransactionAggregatesByProfileId,
  listPrismaPortfolioDashboardPeriodTransactionsByProfileId,
  listPrismaPortfolioCalculationTransactionsByProfileId,
  type PortfolioDashboardPeriodTransaction,
  type PortfolioDashboardTransactionAggregateRow,
  type PortfolioCalculationTransactionSummaryWithAccountId,
} from '@/lib/portfolio/portfolio-transaction-repository';
import {
  listPrismaLatestActivePortfolioPositionValuationsByProfileId,
  listPrismaPortfolioCalculationValuationSnapshotsByProfileId,
  type PortfolioCalculationValuationSnapshotSummaryWithAccountId,
} from '@/lib/portfolio/portfolio-valuation-repository';
import type {
  PortfolioAccountKind,
  PortfolioAccountSummary,
  PortfolioPositionLatestValuationSummary,
  PortfolioTaxLotSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';
import { listPrismaPortfolioTaxLotsByProfileId } from '@/lib/portfolio/tax/lots/portfolio-tax-lot-repository';
import {
  centsToMoneyAmount,
  moneyAmountToCents,
} from '@/lib/portfolio/tax/shared/portfolio-tax-money';
import {
  calculateCurrentPortfolioWealthValue,
  calculatePortfolioAccountValuationTimeline,
  calculatePortfolioWealthValuationTimeline,
  createPortfolioCurrentAccountValuationPoint,
} from '@/lib/portfolio/portfolio-valuations';

import type { DashboardAccountMetricBreakdownRow } from '../_components/account-metric-breakdown';
import {
  createDashboardAccountAllocationData,
  createDashboardAccountTypeAllocationData,
  createDashboardAssetTypeAllocationData,
  createDashboardAssetTypeAllocationDataFromAggregate,
} from '../_components/dashboard-allocation-model';
import type { DashboardWealthEvolutionTimelinePoint } from '../_components/wealth-evolution-chart';
import { createDashboardTaxSummary } from './dashboard-tax-summary';
import {
  createDashboardValuationFreshness,
  createDashboardYtdReconciliation,
} from './dashboard-cockpit-model';

type AccountScopedDashboardRow =
  | PortfolioPositionSummaryWithAccountId
  | PortfolioCalculationTransactionSummaryWithAccountId
  | PortfolioCalculationValuationSnapshotSummaryWithAccountId
  | (PortfolioValuationSnapshotSummary & { portfolioAccountId: string })
  | PortfolioTaxLotSummary;

export type DashboardServerData = Awaited<
  ReturnType<typeof loadDashboardServerData>
>;
export type DashboardSecondaryServerData = Awaited<
  ReturnType<typeof loadDashboardSecondaryServerData>
>;
export type DashboardCockpitServerData = Awaited<
  ReturnType<typeof loadDashboardCockpitServerData>
>;
export type DashboardKpiServerData = Awaited<
  ReturnType<typeof loadDashboardKpiServerData>
>;
export type DashboardActivityServerData = Awaited<
  ReturnType<typeof loadDashboardActivityServerData>
>;
export type DashboardAllocationServerData = Awaited<
  ReturnType<typeof loadDashboardAllocationServerData>
>;
export type DashboardCompactAllocationServerData = Awaited<
  ReturnType<typeof loadDashboardCompactAllocationServerData>
>;

type DashboardDataSources = Awaited<
  ReturnType<typeof loadDashboardDataSources>
>;

type DashboardAccountAnalytics = ReturnType<
  typeof createDashboardAccountAnalytics
>[number];

type DashboardKpiCacheData = Awaited<
  ReturnType<typeof loadUncachedDashboardKpiServerData>
>;
type DashboardActivityCacheData = Awaited<
  ReturnType<typeof loadUncachedDashboardActivityServerData>
>;
type DashboardAllocationCacheData = Awaited<
  ReturnType<typeof loadUncachedDashboardAllocationServerData>
>;
type DashboardCompactAllocationCacheData = Awaited<
  ReturnType<typeof loadUncachedDashboardCompactAllocationServerData>
>;
type DashboardSecondaryCacheData = Awaited<
  ReturnType<typeof loadUncachedDashboardSecondaryServerDataBundle>
>['data'];

const dashboardKpiCacheSchema = z.custom<DashboardKpiCacheData>(isCacheObject);
const dashboardActivityCacheSchema =
  z.custom<DashboardActivityCacheData>(isCacheObject);
const dashboardAllocationCacheSchema =
  z.custom<DashboardAllocationCacheData>(isCacheObject);
const dashboardCompactAllocationCacheSchema =
  z.custom<DashboardCompactAllocationCacheData>(isCacheObject);
const dashboardSecondaryCacheSchema =
  z.custom<DashboardSecondaryCacheData>(isCacheObject);
const DASHBOARD_WEALTH_CHART_DOWNSAMPLING_THRESHOLD = 60;

const listDashboardActiveAccounts = cache(
  listPrismaActivePortfolioAccountsByProfileId,
);
const findDashboardProfileAggregate = cache((profileId: string) =>
  findUsablePrismaPortfolioProfileAnalyticsAggregate({ profileId }),
);
const listDashboardCorporateActions = cache(
  listPrismaPortfolioCorporateActionsByProfileId,
);
const listDashboardPositions = cache(listPrismaPortfolioPositionsByProfileId);
const listDashboardTransactionAggregates = cache(
  listPrismaPortfolioDashboardTransactionAggregatesByProfileId,
);
const listDashboardCalculationTransactions = cache(
  listPrismaPortfolioCalculationTransactionsByProfileId,
);
const listDashboardPeriodTransactions = cache(
  (profileId: string, fromTimestamp: number, toTimestamp: number) =>
    listPrismaPortfolioDashboardPeriodTransactionsByProfileId({
      from: new Date(fromTimestamp),
      profileId,
      to: new Date(toTimestamp),
    }),
);
const listDashboardCalculationValuationSnapshots = cache(
  listPrismaPortfolioCalculationValuationSnapshotsByProfileId,
);
const listDashboardLatestPositionValuations = cache(
  listPrismaLatestActivePortfolioPositionValuationsByProfileId,
);
const listDashboardTaxLots = cache(listPrismaPortfolioTaxLotsByProfileId);

/**
 * Loads and derives the server-owned data needed by the dashboard route.
 *
 * @param profile Authenticated profile used to scope all portfolio reads.
 * @returns Display-ready dashboard cards, charts, breakdowns, and table rows.
 */
export async function loadDashboardServerData(profile: ProfileSummary) {
  const [kpiData, activityData, allocationData] = await Promise.all([
    loadDashboardKpiServerData(profile),
    loadDashboardActivityServerData(profile),
    loadDashboardAllocationServerData(profile.id),
  ]);

  return {
    ...kpiData,
    ...activityData,
    ...allocationData,
    currency: DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY,
  };
}

/**
 * Loads the first-viewport dashboard KPI data. This is the highest-priority
 * dashboard slice and intentionally avoids full valuation history.
 *
 * @param profile Authenticated profile used for portfolio and tax scoping.
 * @returns Current wealth, tax, cash, and unrealized gain KPI props.
 */
export async function loadDashboardKpiServerData(profile: ProfileSummary) {
  return readThroughCache({
    load: () => loadUncachedDashboardKpiServerData(profile),
    name: DASHBOARD_CACHE_NAMES.kpi,
    parts: createDashboardKpiCacheParts(profile),
    schema: dashboardKpiCacheSchema,
    scope: CACHE_SCOPES.dashboard,
    ttlSeconds: CACHE_TTL_SECONDS.dashboardAggregate,
  });
}

async function loadUncachedDashboardKpiServerData(profile: ProfileSummary) {
  const aggregateData = await loadDashboardAggregateKpiServerData(profile);

  if (aggregateData) {
    return aggregateData;
  }

  const dataSources = await loadDashboardDataSources(profile.id, {
    includeFullValuationSnapshots: false,
  });
  const transactionAggregatesByAccountId = new Map(
    dataSources.transactionAggregates.map((row) => [row.accountId, row]),
  );
  const accountAnalytics = createDashboardAccountAnalytics(dataSources);
  const wealthTimeline = createDashboardCurrentWealthTimeline(
    accountAnalytics,
    transactionAggregatesByAccountId,
  );
  const currentSummary = createDashboardCurrentSummary({
    accountAnalytics,
    transactionAggregatesByAccountId,
    wealthTimeline,
  });
  const currentPerformanceSummary =
    createDashboardCurrentPerformanceSummary(accountAnalytics);
  const taxSummary = createDashboardTaxSummary({
    accountAnalytics,
    profile,
    wealthTimeline,
  });
  const valuationFreshness = createDashboardValuationFreshness({
    accounts: accountAnalytics.map((account) => ({
      accountId: account.accountId,
      accountName: account.accountName,
      hasValuablePositions: account.positions.length > 0,
      valuedAt: getLatestValuationDate(account.latestValuationSnapshots),
    })),
    now: new Date(),
  });

  return {
    cashBalanceBreakdown: currentSummary.cashBalanceBreakdown,
    currentWealth: currentSummary.currentWealth,
    estimatedAt: taxSummary.estimatedAt,
    taxEstimateSummary: taxSummary.taxEstimateSummary,
    valuationFreshness,
    unrealizedGainLoss: currentPerformanceSummary.unrealizedGainLoss,
    unrealizedGainLossBreakdown: taxSummary.unrealizedGainLossBreakdown,
    unrealizedGainTaxEstimateSummary:
      taxSummary.unrealizedGainTaxEstimateSummary,
  };
}

async function loadDashboardAggregateKpiServerData(profile: ProfileSummary) {
  const [accounts, accountCoverage, profileAggregate, positions] =
    await Promise.all([
      listDashboardActiveAccounts(profile.id),
      listPrismaActivePortfolioAccountAnalyticsAggregateCoverage({
        profileId: profile.id,
      }),
      findDashboardProfileAggregate(profile.id),
      listDashboardPositions(profile.id),
    ]);

  if (!profileAggregate) {
    return null;
  }

  const accountAggregatesByAccountId = new Map(
    accountCoverage.aggregates.map((aggregate) => [
      aggregate.portfolioAccountId,
      aggregate,
    ]),
  );
  const accountAggregates = accounts.flatMap((account) => {
    const aggregate = accountAggregatesByAccountId.get(account.id);
    return aggregate ? [{ account, aggregate }] : [];
  });

  if (accountAggregates.length !== accounts.length) {
    return null;
  }

  const wealthTimeline =
    createPortfolioAggregateCurrentWealthTimeline(accountAggregates);
  const currentWealth = calculateCurrentPortfolioWealthValue(wealthTimeline);
  const activePositionAccountIds = new Set(
    filterActivePortfolioPositions(positions).map(
      (position) => position.portfolioAccountId,
    ),
  );
  const valuationFreshness = createDashboardValuationFreshness({
    accounts: accountAggregates.map(({ account, aggregate }) => ({
      accountId: account.id,
      accountName: account.name,
      hasValuablePositions: activePositionAccountIds.has(account.id),
      valuedAt: aggregate.latestValuedAt,
    })),
    now: new Date(),
  });

  return {
    cashBalanceBreakdown:
      createDashboardCashBalanceBreakdownFromAccountAggregates(
        accountAggregates,
      ),
    currentWealth,
    estimatedAt: profileAggregate.computedAt ?? new Date(),
    taxEstimateSummary: profileAggregate.taxTrackingSummary,
    valuationFreshness,
    unrealizedGainLoss:
      createDashboardUnrealizedGainLossFromAggregate(profileAggregate),
    unrealizedGainLossBreakdown:
      createDashboardUnrealizedGainLossBreakdownFromAccountAggregates(
        accountAggregates,
      ),
    unrealizedGainTaxEstimateSummary:
      profileAggregate.unrealizedGainTaxTrackingSummary,
  };
}

/**
 * Loads dashboard activity totals displayed below the KPI strip.
 *
 * @param profile Authenticated profile used to scope active accounts.
 * @returns Income, fees, and net cash-contribution card props.
 */
export async function loadDashboardActivityServerData(profile: ProfileSummary) {
  return readThroughCache({
    load: () => loadUncachedDashboardActivityServerData(profile),
    name: DASHBOARD_CACHE_NAMES.activity,
    parts: createDashboardProfileCacheParts(profile.id),
    schema: dashboardActivityCacheSchema,
    scope: CACHE_SCOPES.dashboard,
    ttlSeconds: CACHE_TTL_SECONDS.dashboardAggregate,
  });
}

async function loadUncachedDashboardActivityServerData(
  profile: ProfileSummary,
) {
  const [accounts, transactionAggregates] = await Promise.all([
    listDashboardActiveAccounts(profile.id),
    listDashboardTransactionAggregates(profile.id),
  ]);
  const accountCoverage =
    await listPrismaActivePortfolioAccountAnalyticsAggregateCoverage({
      profileId: profile.id,
    });
  const transactionAggregatesByAccountId = new Map(
    transactionAggregates.map((row) => [row.accountId, row]),
  );
  const accountAggregatesByAccountId = new Map(
    accountCoverage.aggregates.map((aggregate) => [
      aggregate.portfolioAccountId,
      aggregate,
    ]),
  );
  const hasCompleteAggregateCoverage =
    accountCoverage.aggregates.length === accounts.length;
  const realizedGainLossByAccountId = hasCompleteAggregateCoverage
    ? new Map(
        accounts.map((account) => [
          account.id,
          createDashboardRealizedGainLossFromAggregate(
            accountAggregatesByAccountId.get(account.id) ?? null,
          ),
        ]),
      )
    : await loadDashboardRealizedGainLossByAccountId(profile.id);

  return createDashboardActivitySummary({
    accounts,
    realizedGainLossByAccountId,
    transactionAggregatesByAccountId,
  });
}

/**
 * Loads below-the-fold allocation props from current valuation aggregates.
 *
 * @param profileId Profile id used to scope active portfolio rows.
 * @returns Display-ready allocation rows and totals.
 */
export async function loadDashboardAllocationServerData(profileId: string) {
  return readThroughCache({
    load: () => loadUncachedDashboardAllocationServerData(profileId),
    name: DASHBOARD_CACHE_NAMES.allocation,
    parts: createDashboardProfileCacheParts(profileId),
    schema: dashboardAllocationCacheSchema,
    scope: CACHE_SCOPES.dashboard,
    ttlSeconds: CACHE_TTL_SECONDS.dashboardAggregate,
  });
}

/**
 * Loads only the asset allocation data rendered in the first-screen cockpit.
 *
 * @param profileId Profile id used to scope the portfolio aggregate and fallback reads.
 * @returns Compact asset allocation data without the full Allocation analysis payload.
 */
export async function loadDashboardCompactAllocationServerData(
  profileId: string,
) {
  return readThroughCache({
    load: () => loadUncachedDashboardCompactAllocationServerData(profileId),
    name: DASHBOARD_CACHE_NAMES.compactAllocation,
    parts: createDashboardProfileCacheParts(profileId),
    schema: dashboardCompactAllocationCacheSchema,
    scope: CACHE_SCOPES.dashboard,
    ttlSeconds: CACHE_TTL_SECONDS.dashboardAggregate,
  });
}

async function loadUncachedDashboardCompactAllocationServerData(
  profileId: string,
) {
  const profileAggregate = await findDashboardProfileAggregate(profileId);

  if (profileAggregate?.assetAllocation) {
    return {
      assetTypeAllocation: createDashboardAssetTypeAllocationDataFromAggregate(
        profileAggregate.assetAllocation,
      ),
    };
  }

  const [accounts, transactionAggregates] = await Promise.all([
    listDashboardActiveAccounts(profileId),
    listDashboardTransactionAggregates(profileId),
  ]);
  const transactionAggregatesByAccountId = new Map(
    transactionAggregates.map((row) => [row.accountId, row]),
  );

  return {
    assetTypeAllocation: await loadFallbackDashboardAssetTypeAllocation({
      accounts,
      profileId,
      transactionAggregatesByAccountId,
    }),
  };
}

async function loadUncachedDashboardAllocationServerData(profileId: string) {
  const [accounts, accountCoverage, profileAggregate] = await Promise.all([
    listDashboardActiveAccounts(profileId),
    listPrismaActivePortfolioAccountAnalyticsAggregateCoverage({ profileId }),
    findDashboardProfileAggregate(profileId),
  ]);
  const accountAggregatesByAccountId = new Map(
    accountCoverage.aggregates.map((aggregate) => [
      aggregate.portfolioAccountId,
      aggregate,
    ]),
  );
  const accountAggregates = accounts.flatMap((account) => {
    const aggregate = accountAggregatesByAccountId.get(account.id);

    return aggregate ? [{ account, aggregate }] : [];
  });

  if (
    profileAggregate?.assetAllocation &&
    accountAggregates.length === accounts.length
  ) {
    const wealthTimeline =
      createPortfolioAggregateCurrentWealthTimeline(accountAggregates);

    return {
      accountAllocation: createDashboardAccountAllocationData(wealthTimeline),
      accountTypeAllocation:
        createDashboardAccountTypeAllocationData(wealthTimeline),
      assetTypeAllocation: createDashboardAssetTypeAllocationDataFromAggregate(
        profileAggregate.assetAllocation,
      ),
    };
  }

  const [
    allCorporateActions,
    allPositions,
    transactionAggregates,
    allTransactions,
    latestPositionValuations,
  ] = await Promise.all([
    listDashboardCorporateActions(profileId),
    listDashboardPositions(profileId),
    listDashboardTransactionAggregates(profileId),
    recoverPortfolioCalculationRows(
      listDashboardCalculationTransactions(profileId),
      'dashboard.allocation.transactions',
    ),
    listDashboardLatestPositionValuations(profileId),
  ]);
  const transactionAggregatesByAccountId = new Map(
    transactionAggregates.map((row) => [row.accountId, row]),
  );
  const accountAnalytics = createDashboardAccountAnalytics({
    accounts,
    allCorporateActions,
    allPositions,
    allTaxLots: [],
    allTransactions,
    allValuationSnapshots: [],
    latestPositionValuations,
    transactionAggregates,
  });
  const wealthTimeline = createDashboardCurrentWealthTimeline(
    accountAnalytics,
    transactionAggregatesByAccountId,
  );
  const assetTypeAllocation = profileAggregate?.assetAllocation
    ? createDashboardAssetTypeAllocationDataFromAggregate(
        profileAggregate.assetAllocation,
      )
    : await loadFallbackDashboardAssetTypeAllocation({
        accounts,
        transactionAggregatesByAccountId,
        profileId,
      });

  return {
    accountAllocation: createDashboardAccountAllocationData(wealthTimeline),
    accountTypeAllocation:
      createDashboardAccountTypeAllocationData(wealthTimeline),
    assetTypeAllocation,
  };
}

async function loadFallbackDashboardAssetTypeAllocation(input: {
  accounts: DashboardDataSources['accounts'];
  profileId: string;
  transactionAggregatesByAccountId: ReadonlyMap<
    string,
    PortfolioDashboardTransactionAggregateRow
  >;
}) {
  const [
    corporateActions,
    transactions,
    allPositions,
    latestPositionValuations,
  ] = await Promise.all([
    listDashboardCorporateActions(input.profileId),
    recoverPortfolioCalculationRows(
      listDashboardCalculationTransactions(input.profileId),
      'dashboard.allocation.transactions',
    ),
    listDashboardPositions(input.profileId),
    listDashboardLatestPositionValuations(input.profileId),
  ]);
  const activePositions = filterActivePortfolioPositions(allPositions);
  const latestValuationSnapshots = groupLatestValuationSnapshotsByAccountId(
    activePositions,
    latestPositionValuations,
  );

  return createDashboardAssetTypeAllocationData(
    activePositions,
    reconcilePortfolioDisposals({
      corporateActions,
      transactions,
      valuationSnapshots: Array.from(latestValuationSnapshots.values()).flat(),
    }),
    input.accounts.map((account) => ({
      accountId: account.id,
      accountKind: account.kind,
      accountName: account.name,
      cashBalance: getDashboardTransactionAggregateForAccount(
        input.transactionAggregatesByAccountId,
        account.id,
      ).cashBalance,
    })),
  );
}

/**
 * Loads below-the-fold dashboard sections that are expensive enough to keep out
 * of the initial route response.
 *
 * @param profile Authenticated profile used to scope all portfolio reads.
 * @returns Annual performance rows and invested-capital chart data.
 */
export async function loadDashboardSecondaryServerData(
  profile: ProfileSummary,
) {
  return (
    await loadDashboardSecondaryCacheData({
      periodEnd: new Date(),
      profile,
    })
  ).data;
}

async function loadDashboardSecondaryCacheData(input: {
  minimumPeriodStart?: Date | undefined;
  periodEnd: Date;
  profile: ProfileSummary;
}) {
  let loadedTransactions:
    | readonly Pick<
        PortfolioDashboardPeriodTransaction,
        'amount' | 'assetType' | 'executedAt' | 'feeAmount' | 'kind'
      >[]
    | undefined;
  const data = await readThroughCache({
    load: async () => {
      const loadedData = await loadUncachedDashboardSecondaryServerDataBundle(
        input.profile,
        input.minimumPeriodStart,
        input.periodEnd,
      );

      loadedTransactions = loadedData.transactions;

      return loadedData.data;
    },
    name: DASHBOARD_CACHE_NAMES.secondary,
    parts: createDashboardProfileCacheParts(input.profile.id),
    schema: dashboardSecondaryCacheSchema,
    scope: CACHE_SCOPES.dashboard,
    ttlSeconds: CACHE_TTL_SECONDS.dashboardAggregate,
  });

  return { data, transactions: loadedTransactions };
}

/**
 * Loads secondary chart data plus the current-year reconciliation required by
 * the first-screen cockpit without widening the established secondary-data
 * contract used by the demo and deferred chart components.
 *
 * @param profile Authenticated profile used to scope all dashboard rows.
 * @returns Secondary dashboard data enriched with a tested YTD reconciliation.
 */
export async function loadDashboardCockpitServerData(profile: ProfileSummary) {
  const now = new Date();
  const currentYearStart = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
  const loadedSecondaryData = await loadDashboardSecondaryCacheData({
    minimumPeriodStart: currentYearStart,
    periodEnd: now,
    profile,
  });
  const secondaryData = loadedSecondaryData.data;
  const transactions =
    loadedSecondaryData.transactions ??
    (await listDashboardPeriodTransactions(
      profile.id,
      currentYearStart.getTime(),
      now.getTime(),
    ));

  return {
    ...secondaryData,
    ytdReconciliation: createDashboardYtdReconciliation({
      annualPerformanceRows: secondaryData.annualPerformanceRows,
      now,
      transactions,
    }),
  };
}

async function loadUncachedDashboardSecondaryServerDataBundle(
  profile: ProfileSummary,
  minimumPeriodStart?: Date,
  periodEnd = new Date(),
) {
  const aggregateData = await loadDashboardAggregateSecondaryServerData(
    profile,
    minimumPeriodStart,
    periodEnd,
  );

  if (aggregateData) {
    return aggregateData;
  }

  const dataSources = await loadDashboardDataSources(profile.id);
  const accountAnalytics = createDashboardAccountAnalytics(dataSources);
  const wealthTimeline = createDashboardWealthTimeline(accountAnalytics);
  const chartWealthTimeline = downsamplePortfolioChartTimeline(wealthTimeline, {
    threshold: DASHBOARD_WEALTH_CHART_DOWNSAMPLING_THRESHOLD,
  });
  const transactions = getDashboardTransactions(accountAnalytics);
  const annualPerformanceRows = createDashboardAnnualPerformanceRows(
    wealthTimeline,
    transactions,
  );
  const chartSummary = createDashboardChartSummary(accountAnalytics);

  return {
    data: {
      annualPerformanceRows,
      capitalInvestmentTimeline: createDashboardCapitalInvestmentTimeline(
        chartWealthTimeline,
        accountAnalytics,
      ),
      investmentValueTimeline: chartSummary.investmentValueTimeline,
      wealthTimeline:
        createDashboardWealthEvolutionTimeline(chartWealthTimeline),
    },
    transactions,
  };
}

async function loadDashboardAggregateSecondaryServerData(
  profile: ProfileSummary,
  minimumPeriodStart?: Date,
  periodEnd = new Date(),
) {
  const profileId = profile.id;
  const [profileAggregate, wealthRows, investmentRows] = await Promise.all([
    findDashboardProfileAggregate(profileId),
    listUsablePrismaPortfolioProfileTimelineAggregate({
      granularity: PORTFOLIO_ANALYTICS_TIMELINE_GRANULARITIES.daily,
      kind: PORTFOLIO_ANALYTICS_TIMELINE_KINDS.wealth,
      profileId,
    }),
    listUsablePrismaPortfolioProfileTimelineAggregate({
      granularity: PORTFOLIO_ANALYTICS_TIMELINE_GRANULARITIES.daily,
      kind: PORTFOLIO_ANALYTICS_TIMELINE_KINDS.investmentValue,
      profileId,
    }),
  ]);

  if (
    !profileAggregate ||
    !profileAggregate.annualPerformance ||
    !isCompletePortfolioMaterializedAnnualPerformance(
      profileAggregate.annualPerformance,
    ) ||
    wealthRows.length === 0 ||
    investmentRows.length === 0 ||
    !hasCoherentDashboardAggregateGeneration({
      investmentRows,
      profileComputedAt: profileAggregate.computedAt,
      wealthRows,
    })
  ) {
    return null;
  }

  const wealthTimeline = deserializeProfileWealthTimelineAggregatePoints(
    wealthRows.map((row) => row.value),
  );
  const investmentValueTimeline =
    deserializeInvestmentValueTimelineAggregatePoints(
      investmentRows.map((row) => row.value),
    );
  const chartWealthTimeline = downsamplePortfolioChartTimeline(wealthTimeline, {
    threshold: DASHBOARD_WEALTH_CHART_DOWNSAMPLING_THRESHOLD,
  });
  const earliestCapitalTimelineDate = chartWealthTimeline.at(-1)?.valuedAt;

  if (!earliestCapitalTimelineDate) {
    return null;
  }

  const periodStart = minimumPeriodStart
    ? new Date(
        Math.min(
          earliestCapitalTimelineDate.getTime(),
          minimumPeriodStart.getTime(),
        ),
      )
    : earliestCapitalTimelineDate;
  const transactions = await listDashboardPeriodTransactions(
    profileId,
    periodStart.getTime(),
    periodEnd.getTime(),
  );

  return {
    data: {
      annualPerformanceRows: profileAggregate.annualPerformance.rows,
      capitalInvestmentTimeline:
        createDashboardCapitalInvestmentTimelineFromCurrentNetContributions({
          currentNetCashContributions: profileAggregate.netCashContributions,
          transactions,
          wealthTimeline: chartWealthTimeline,
        }),
      investmentValueTimeline,
      wealthTimeline: createDashboardWealthEvolutionTimeline(wealthTimeline),
    },
    transactions,
  };
}

/**
 * Accepts dashboard aggregates only after both timeline kinds were written in
 * one generation and the profile aggregate was persisted afterward.
 */
function hasCoherentDashboardAggregateGeneration(input: {
  investmentRows: readonly { computedAt: Date | null }[];
  profileComputedAt: Date | null;
  wealthRows: readonly { computedAt: Date | null }[];
}) {
  const investmentComputedAt = getTimelineAggregateComputedAt(
    input.investmentRows,
  );
  const wealthComputedAt = getTimelineAggregateComputedAt(input.wealthRows);

  return (
    input.profileComputedAt !== null &&
    investmentComputedAt !== null &&
    wealthComputedAt !== null &&
    investmentComputedAt.getTime() === wealthComputedAt.getTime() &&
    input.profileComputedAt >= wealthComputedAt
  );
}

/** Returns one shared timeline generation, or null for missing/mixed metadata. */
function getTimelineAggregateComputedAt(
  rows: readonly { computedAt: Date | null }[],
) {
  const computedAt = rows[0]?.computedAt ?? null;

  if (!computedAt) {
    return null;
  }

  const computedAtTimestamp = computedAt.getTime();

  return rows.every((row) => row.computedAt?.getTime() === computedAtTimestamp)
    ? computedAt
    : null;
}

function isCacheObject(value: unknown) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Loads dashboard data sources in one place so concern-specific builders can
 * consume only the slices they need.
 *
 * @param profileId Profile whose active portfolio data should be loaded.
 * @returns Raw repository results grouped by dashboard concern.
 */
async function loadDashboardDataSources(
  profileId: string,
  options: { includeFullValuationSnapshots?: boolean } = {},
) {
  const [
    accounts,
    allCorporateActions,
    allPositions,
    transactionAggregates,
    allTransactions,
    allValuationSnapshots,
    latestPositionValuations,
    allTaxLots,
  ] = await Promise.all([
    listDashboardActiveAccounts(profileId),
    listDashboardCorporateActions(profileId),
    listDashboardPositions(profileId),
    listDashboardTransactionAggregates(profileId),
    recoverPortfolioCalculationRows(
      listDashboardCalculationTransactions(profileId),
      'dashboard.transactions',
    ),
    options.includeFullValuationSnapshots === false
      ? Promise.resolve([])
      : recoverPortfolioCalculationRows(
          listDashboardCalculationValuationSnapshots(profileId),
          'dashboard.valuationSnapshots',
        ),
    listDashboardLatestPositionValuations(profileId),
    recoverPortfolioCalculationRows(
      listDashboardTaxLots(profileId),
      'dashboard.taxLots',
    ),
  ]);

  return {
    accounts,
    allCorporateActions,
    allPositions,
    allTaxLots,
    allTransactions,
    allValuationSnapshots,
    latestPositionValuations,
    transactionAggregates,
  };
}

/**
 * Builds the per-account analytical model shared by dashboard current values,
 * charts, tax estimates, and annual performance.
 *
 * @param dataSources Raw dashboard repository results.
 * @returns Active account analytics with scoped positions, transactions,
 * valuations, tax lots, and account timeline.
 */
function createDashboardAccountAnalytics(dataSources: DashboardDataSources) {
  const actionsByAccountId = groupByAccountId(dataSources.allCorporateActions);
  const positionsByAccountId = groupByAccountId(dataSources.allPositions);
  const transactionsByAccountId = groupByAccountId(dataSources.allTransactions);
  const valuationSnapshotsByAccountId = groupByAccountId(
    dataSources.allValuationSnapshots,
  );
  const latestValuationSnapshotsByAccountId =
    groupLatestValuationSnapshotsByAccountId(
      positionsForValuationHistory(
        dataSources.allPositions,
        dataSources.allTransactions,
      ),
      dataSources.latestPositionValuations,
    );
  const taxLotsByAccountId = groupByAccountId(dataSources.allTaxLots);

  return dataSources.accounts.map((account) => {
    const positions = filterActivePortfolioPositions(
      positionsByAccountId.get(account.id) ?? [],
    );
    const transactions = transactionsByAccountId.get(account.id) ?? [];
    const corporateActions = actionsByAccountId.get(account.id) ?? [];
    const activePositionIds = new Set(
      positionsForValuationHistory(
        positionsByAccountId.get(account.id) ?? [],
        transactions,
      ).map((position) => position.id),
    );
    const fullValuationSnapshots =
      filterPortfolioValuationSnapshotsByPositionIds(
        valuationSnapshotsByAccountId.get(account.id) ?? [],
        activePositionIds,
      );
    const latestValuationSnapshots =
      latestValuationSnapshotsByAccountId.get(account.id) ?? [];
    const valuationSnapshots =
      fullValuationSnapshots.length > 0
        ? fullValuationSnapshots
        : latestValuationSnapshots;

    return {
      accountId: account.id,
      accountKind: account.kind,
      accountName: account.name,
      openedAt: account.openedAt,
      perAnnuityStartAge: account.perAnnuityStartAge,
      perAnnuityType: account.perAnnuityType,
      perContributionDeductibility: account.perContributionDeductibility,
      perDeductedContributionShareBps: account.perDeductedContributionShareBps,
      corporateActions,
      positions,
      taxLots: taxLotsByAccountId.get(account.id) ?? [],
      taxExitMode: account.taxExitMode,
      timeline: calculatePortfolioAccountValuationTimeline(
        transactions,
        valuationSnapshots,
        positions,
        account.kind,
        { corporateActions, includeValuationCoverage: false },
      ),
      transactions,
      valuationSnapshots,
      latestValuationSnapshots,
    };
  });
}

function getLatestValuationDate(
  valuations: readonly { valuedAt: Date }[],
): Date | null {
  return valuations.reduce<Date | null>(
    (latest, valuation) =>
      !latest || valuation.valuedAt > latest ? valuation.valuedAt : latest,
    null,
  );
}

/**
 * Builds the consolidated wealth timeline used by dashboard current values,
 * allocations, and annual performance.
 *
 * @param accountAnalytics Active account analytics for the dashboard.
 * @returns Consolidated wealth timeline sorted by most recent value first.
 */
function createDashboardWealthTimeline(
  accountAnalytics: readonly DashboardAccountAnalytics[],
) {
  return calculatePortfolioWealthValuationTimeline(
    accountAnalytics.map((account) => ({
      accountId: account.accountId,
      accountKind: account.accountKind,
      accountName: account.accountName,
      timeline: account.timeline,
    })),
  );
}

/**
 * Builds the dashboard current-value timeline from latest valuations and
 * current cash aggregates.
 *
 * @param accountAnalytics Active account analytics for the dashboard.
 * @param transactionAggregatesByAccountId Current cash aggregates by account.
 * @returns One-point-per-account wealth timeline sorted by most recent value.
 */
function createDashboardCurrentWealthTimeline(
  accountAnalytics: readonly DashboardAccountAnalytics[],
  transactionAggregatesByAccountId: ReadonlyMap<
    string,
    PortfolioDashboardTransactionAggregateRow
  >,
) {
  return calculatePortfolioWealthValuationTimeline(
    accountAnalytics.map((account) => {
      const latestPoint = account.timeline[0];
      const cashBalance = getDashboardTransactionAggregateForAccount(
        transactionAggregatesByAccountId,
        account.accountId,
      ).cashBalance;

      return {
        accountId: account.accountId,
        accountKind: account.accountKind,
        accountName: account.accountName,
        timeline: [
          createPortfolioCurrentAccountValuationPoint(
            latestPoint,
            cashBalance,
            account.accountKind,
          ),
        ].filter((point) => point !== null),
      };
    }),
  );
}

function createDashboardWealthEvolutionTimeline(
  timeline: ReturnType<typeof createDashboardWealthTimeline>,
): DashboardWealthEvolutionTimelinePoint[] {
  return timeline.map((point) => ({
    accounts: point.accounts.map((account) => ({
      accountId: account.accountId,
      accountName: account.accountName,
      totalValue: account.totalValue,
    })),
    totalValue: point.totalValue,
    valuedAt: point.valuedAt,
  }));
}

/**
 * Returns all dashboard transactions after account scoping has already been
 * applied.
 *
 * @param accountAnalytics Active account analytics for the dashboard.
 * @returns Flattened transaction rows for portfolio-level calculations.
 */
function getDashboardTransactions(
  accountAnalytics: readonly DashboardAccountAnalytics[],
) {
  return accountAnalytics.flatMap((account) => account.transactions);
}

/**
 * Builds the annual performance rows from the wealth timeline and external
 * cash-flow transaction rows.
 *
 * @param wealthTimeline Consolidated wealth timeline.
 * @param transactions Portfolio transaction rows for active accounts.
 * @returns Serialized annual performance section rows.
 */
function createDashboardAnnualPerformanceRows(
  wealthTimeline: Parameters<typeof calculatePortfolioAnnualPerformance>[0],
  transactions: Parameters<typeof calculatePortfolioAnnualPerformance>[1],
) {
  const annualPerformanceInput = selectPortfolioAnnualPerformanceInput(
    wealthTimeline,
    transactions,
    {
      scope: 'portfolio',
    },
  );

  return serializeAnnualPerformanceSectionRows(
    calculatePortfolioAnnualPerformance(
      annualPerformanceInput.timeline,
      annualPerformanceInput.transactions,
      {
        scope: 'portfolio',
      },
    ),
  );
}

/**
 * Builds dashboard current KPI data from current timeline points and database
 * aggregates.
 *
 * @param input Account analytics, aggregate rows, and wealth timeline.
 * @returns Current wealth, cash, income, and contribution summary props.
 */
function createDashboardCurrentSummary(input: {
  accountAnalytics: readonly DashboardAccountAnalytics[];
  transactionAggregatesByAccountId: ReadonlyMap<
    string,
    PortfolioDashboardTransactionAggregateRow
  >;
  wealthTimeline: ReturnType<typeof createDashboardWealthTimeline>;
}) {
  const { accountAnalytics, transactionAggregatesByAccountId, wealthTimeline } =
    input;
  const accountTransactionAggregates = accountAnalytics.map((account) =>
    getDashboardTransactionAggregateForAccount(
      transactionAggregatesByAccountId,
      account.accountId,
    ),
  );
  const totalTransactionAggregate = sumDashboardTransactionAggregates(
    accountTransactionAggregates,
  );
  const netCashContributions = totalTransactionAggregate.netCashContributions;
  const netCashContributionBreakdown = accountAnalytics
    .map((account) => {
      const aggregate = getDashboardTransactionAggregateForAccount(
        transactionAggregatesByAccountId,
        account.accountId,
      );

      return createDashboardAccountMetricBreakdownRow(
        account.accountId,
        account.accountKind,
        account.accountName,
        aggregate.netCashContributions,
      );
    })
    .filter(isNonZeroDashboardAccountMetricBreakdownRow)
    .sort(compareDashboardAccountMetricBreakdownRowsByAbsoluteValue);
  const incomeAndFees = {
    couponsTotal: totalTransactionAggregate.couponsTotal,
    distributionsTotal: totalTransactionAggregate.distributionsTotal,
    dividendsTotal: totalTransactionAggregate.dividendsTotal,
    feesTotal: totalTransactionAggregate.feesTotal,
    incomeTotal: totalTransactionAggregate.incomeTotal,
    otherIncomeTotal: totalTransactionAggregate.otherIncomeTotal,
  };
  const incomeBreakdown = accountAnalytics
    .map((account) => {
      const aggregate = getDashboardTransactionAggregateForAccount(
        transactionAggregatesByAccountId,
        account.accountId,
      );

      return createDashboardAccountMetricBreakdownRow(
        account.accountId,
        account.accountKind,
        account.accountName,
        aggregate.incomeTotal,
      );
    })
    .filter(isNonZeroDashboardAccountMetricBreakdownRow)
    .sort(compareDashboardAccountMetricBreakdownRowsByAbsoluteValue);
  const currentWealth = calculateCurrentPortfolioWealthValue(wealthTimeline);
  const cashBalanceBreakdown = accountAnalytics
    .map((account) => {
      const aggregate = getDashboardTransactionAggregateForAccount(
        transactionAggregatesByAccountId,
        account.accountId,
      );

      return {
        account,
        cashBalance: aggregate.cashBalance,
      };
    })
    .filter(({ cashBalance }) => Number(cashBalance) !== 0)
    .map(({ account, cashBalance }) =>
      createDashboardAccountMetricBreakdownRow(
        account.accountId,
        account.accountKind,
        account.accountName,
        cashBalance,
      ),
    )
    .sort(compareDashboardAccountMetricBreakdownRowsByAbsoluteValue);

  return {
    cashBalanceBreakdown,
    currentWealth,
    incomeAndFees,
    incomeBreakdown,
    netCashContributionBreakdown,
    netCashContributions,
  };
}

function createDashboardCashBalanceBreakdownFromAccountAggregates(
  accountAggregates: readonly {
    account: PortfolioAccountSummary;
    aggregate: PortfolioAccountAnalyticsAggregateSummary;
  }[],
) {
  return accountAggregates
    .map(({ account, aggregate }) =>
      createDashboardAccountMetricBreakdownRow(
        account.id,
        account.kind,
        account.name,
        aggregate.cashBalance,
      ),
    )
    .filter(isNonZeroDashboardAccountMetricBreakdownRow)
    .sort(compareDashboardAccountMetricBreakdownRowsByAbsoluteValue);
}

function createDashboardUnrealizedGainLossFromAggregate(
  aggregate: Pick<
    PortfolioAccountAnalyticsAggregateSummary,
    | 'latestPositionValue'
    | 'unrealizedGainLossAmount'
    | 'unrealizedGainLossRate'
  >,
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
    rate: resolveDashboardUnrealizedGainLossRate({
      latestPositionValue: aggregate.latestPositionValue,
      unrealizedGainLossAmount: aggregate.unrealizedGainLossAmount,
      unrealizedGainLossRate: aggregate.unrealizedGainLossRate,
    }),
  };
}

function resolveDashboardUnrealizedGainLossRate(aggregate: {
  latestPositionValue: PortfolioAccountAnalyticsAggregateSummary['latestPositionValue'];
  unrealizedGainLossAmount: NonNullable<
    PortfolioAccountAnalyticsAggregateSummary['unrealizedGainLossAmount']
  >;
  unrealizedGainLossRate: PortfolioAccountAnalyticsAggregateSummary['unrealizedGainLossRate'];
}) {
  if (aggregate.unrealizedGainLossRate !== null) {
    return Number(aggregate.unrealizedGainLossRate);
  }

  const currentValueCents = moneyAmountToCents(
    aggregate.latestPositionValue ?? '0.00',
  );
  const amountCents = moneyAmountToCents(aggregate.unrealizedGainLossAmount);
  const costBasisCents = currentValueCents - amountCents;

  return costBasisCents > 0 ? amountCents / costBasisCents : null;
}

function createDashboardUnrealizedGainLossBreakdownFromAccountAggregates(
  accountAggregates: readonly {
    account: PortfolioAccountSummary;
    aggregate: PortfolioAccountAnalyticsAggregateSummary;
  }[],
) {
  return accountAggregates
    .map(({ account, aggregate }) => {
      const accountTaxEstimate =
        aggregate.unrealizedGainTaxTrackingSummary?.accountEstimates.find(
          (estimate) => estimate.accountId === account.id,
        );

      return {
        accountId: account.id,
        accountName: account.name,
        afterTaxGainCents: accountTaxEstimate?.afterTaxGainCents ?? null,
        grossValue: aggregate.unrealizedGainLossAmount ?? '0.00',
        secondaryLabel: PORTFOLIO_ACCOUNT_KIND_LABELS[account.kind],
        status: accountTaxEstimate?.status ?? 'not_estimable',
      };
    })
    .filter((row) => Number(row.grossValue) !== 0)
    .sort((left, right) => {
      return (
        Math.abs(Number(right.grossValue)) - Math.abs(Number(left.grossValue))
      );
    });
}

function createDashboardActivitySummary(input: {
  accounts: Awaited<
    ReturnType<typeof listPrismaActivePortfolioAccountsByProfileId>
  >;
  realizedGainLossByAccountId: ReadonlyMap<
    string,
    PortfolioRealizedGainLossSummary | null
  >;
  transactionAggregatesByAccountId: ReadonlyMap<
    string,
    PortfolioDashboardTransactionAggregateRow
  >;
}) {
  const {
    accounts,
    realizedGainLossByAccountId,
    transactionAggregatesByAccountId,
  } = input;
  const accountTransactionAggregates = accounts.map((account) =>
    getDashboardTransactionAggregateForAccount(
      transactionAggregatesByAccountId,
      account.id,
    ),
  );
  const totalTransactionAggregate = sumDashboardTransactionAggregates(
    accountTransactionAggregates,
  );
  const netCashContributionBreakdown = accounts
    .map((account) => {
      const aggregate = getDashboardTransactionAggregateForAccount(
        transactionAggregatesByAccountId,
        account.id,
      );

      return createDashboardAccountMetricBreakdownRow(
        account.id,
        account.kind,
        account.name,
        aggregate.netCashContributions,
      );
    })
    .filter(isNonZeroDashboardAccountMetricBreakdownRow)
    .sort(compareDashboardAccountMetricBreakdownRowsByAbsoluteValue);
  const incomeBreakdown = accounts
    .map((account) => {
      const aggregate = getDashboardTransactionAggregateForAccount(
        transactionAggregatesByAccountId,
        account.id,
      );

      return createDashboardAccountMetricBreakdownRow(
        account.id,
        account.kind,
        account.name,
        aggregate.incomeTotal,
      );
    })
    .filter(isNonZeroDashboardAccountMetricBreakdownRow)
    .sort(compareDashboardAccountMetricBreakdownRowsByAbsoluteValue);
  const realizedGainLossBreakdown = accounts
    .flatMap((account) => {
      const summary = realizedGainLossByAccountId.get(account.id);

      if (!summary) {
        return [];
      }

      return [
        createDashboardAccountMetricBreakdownRow(
          account.id,
          account.kind,
          account.name,
          summary.amount,
          summary.status,
        ),
      ];
    })
    .sort(compareDashboardAccountMetricBreakdownRowsByAbsoluteValue);

  return {
    incomeAndFees: {
      couponsTotal: totalTransactionAggregate.couponsTotal,
      distributionsTotal: totalTransactionAggregate.distributionsTotal,
      dividendsTotal: totalTransactionAggregate.dividendsTotal,
      feesTotal: totalTransactionAggregate.feesTotal,
      incomeTotal: totalTransactionAggregate.incomeTotal,
      otherIncomeTotal: totalTransactionAggregate.otherIncomeTotal,
    },
    incomeBreakdown,
    netCashContributionBreakdown,
    netCashContributions: totalTransactionAggregate.netCashContributions,
    realizedGainLoss: createDashboardRealizedGainLossSummary(
      [...realizedGainLossByAccountId.values()].filter(
        (summary): summary is PortfolioRealizedGainLossSummary =>
          summary !== null,
      ),
    ),
    realizedGainLossBreakdown,
  };
}

async function loadDashboardRealizedGainLossByAccountId(profileId: string) {
  const dataSources = await loadDashboardDataSources(profileId);
  const actionsByAccountId = groupByAccountId(dataSources.allCorporateActions);
  const positionsByAccountId = groupByAccountId(dataSources.allPositions);
  const transactionsByAccountId = groupByAccountId(dataSources.allTransactions);
  const valuationSnapshotsByAccountId = groupByAccountId(
    dataSources.allValuationSnapshots,
  );

  return new Map(
    dataSources.accounts.map((account) => [
      account.id,
      calculatePortfolioRealizedGainLoss({
        corporateActions: actionsByAccountId.get(account.id) ?? [],
        accountKind: account.kind,
        positions: positionsByAccountId.get(account.id) ?? [],
        transactions: transactionsByAccountId.get(account.id) ?? [],
        valuationSnapshots: valuationSnapshotsByAccountId.get(account.id) ?? [],
      }),
    ]),
  );
}

function createDashboardRealizedGainLossFromAggregate(
  aggregate: PortfolioAccountAnalyticsAggregateSummary | null,
): PortfolioRealizedGainLossSummary | null {
  if (
    !aggregate ||
    aggregate.realizedGainLossTransactionCount === null ||
    aggregate.realizedGainLossExcludedCount === null
  ) {
    return null;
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

  return {
    amount:
      status === 'not_computable' ? null : aggregate.realizedGainLossAmount,
    directFeesTotal:
      status === 'not_computable' ? null : aggregate.realizedGainLossDirectFees,
    excludedCount,
    removedCostBasisTotal:
      status === 'not_computable' ? null : aggregate.realizedGainLossCostBasis,
    salesProceedsTotal:
      status === 'not_computable'
        ? null
        : aggregate.realizedGainLossSalesProceeds,
    status,
    transactionCount,
  };
}

function createDashboardRealizedGainLossSummary(
  summaries: readonly PortfolioRealizedGainLossSummary[],
): PortfolioRealizedGainLossSummary | null {
  const transactionCount = summaries.reduce(
    (total, summary) => total + summary.transactionCount,
    0,
  );
  const excludedCount = summaries.reduce(
    (total, summary) => total + summary.excludedCount,
    0,
  );

  if (transactionCount === 0 && excludedCount === 0) {
    return null;
  }

  const status = getRealizedGainLossStatus({
    excludedCount,
    transactionCount,
  });

  if (status === 'not_computable') {
    return {
      amount: null,
      directFeesTotal: null,
      excludedCount,
      removedCostBasisTotal: null,
      salesProceedsTotal: null,
      status,
      transactionCount,
    };
  }

  const calculatedSummaries = summaries.filter(
    (summary) => summary.transactionCount > 0,
  );

  return {
    amount: sumDashboardNullableMoney(
      calculatedSummaries.map((summary) => summary.amount),
    ),
    directFeesTotal: sumDashboardNullableMoney(
      calculatedSummaries.map((summary) => summary.directFeesTotal),
    ),
    excludedCount,
    removedCostBasisTotal: sumDashboardNullableMoney(
      calculatedSummaries.map((summary) => summary.removedCostBasisTotal),
    ),
    salesProceedsTotal: sumDashboardNullableMoney(
      calculatedSummaries.map((summary) => summary.salesProceedsTotal),
    ),
    status,
    transactionCount,
  };
}

/**
 * Builds current dashboard performance data from latest valuations only.
 *
 * @param accountAnalytics Active account analytics for the dashboard.
 * @returns Gross unrealized gain/loss summary.
 */
function createDashboardCurrentPerformanceSummary(
  accountAnalytics: readonly DashboardAccountAnalytics[],
) {
  const currentValueInputs = accountAnalytics.map((account) => ({
    accountName: account.accountName,
    accountKind: account.accountKind,
    corporateActions: account.corporateActions,
    positions: account.positions,
    transactions: account.transactions,
    valuationSnapshots: account.latestValuationSnapshots,
  }));

  return {
    unrealizedGainLoss:
      calculatePortfolioUnrealizedGainLoss(currentValueInputs),
  };
}

/**
 * Builds dashboard chart-specific invested-capital data.
 *
 * @param accountAnalytics Active account analytics for the dashboard.
 * @returns Investment timeline data for the deferred chart.
 */
function createDashboardChartSummary(
  accountAnalytics: readonly DashboardAccountAnalytics[],
) {
  const investmentInputs = accountAnalytics.map((account) => ({
    accountName: account.accountName,
    accountKind: account.accountKind,
    corporateActions: account.corporateActions,
    positions: account.positions,
    transactions: account.transactions,
    valuationSnapshots: account.valuationSnapshots,
  }));

  return {
    investmentValueTimeline: downsamplePortfolioChartTimeline(
      calculatePortfolioInvestmentValueTimeline(investmentInputs, {
        maxTimelinePoints: 80,
      }),
    ),
  };
}

/**
 * Builds the dashboard total-wealth versus net-contributions timeline used by
 * the invested-capital chart.
 *
 * @param wealthTimeline Consolidated wealth points displayed on the dashboard.
 * @param accountAnalytics Active account analytics with dated transactions.
 * @returns Timeline sorted newest first with values aligned to dashboard KPIs.
 */
function createDashboardCapitalInvestmentTimeline(
  wealthTimeline: ReturnType<typeof createDashboardWealthTimeline>,
  accountAnalytics: readonly {
    accountKind: PortfolioAccountKind;
    transactions: readonly Pick<
      PortfolioCalculationTransactionSummaryWithAccountId,
      'amount' | 'executedAt' | 'kind'
    >[];
  }[],
) {
  return wealthTimeline.map((point) => {
    const investedValueInMinorUnits = accountAnalytics.reduce(
      (total, account) => {
        const datedTransactions = account.transactions.filter(
          (transaction) => transaction.executedAt <= point.valuedAt,
        );
        const accountNetContributions = calculatePortfolioNetCashContributions(
          account.accountKind,
          datedTransactions,
        );

        return total + moneyAmountToCents(accountNetContributions);
      },
      0,
    );

    return {
      investedValue: centsToMoneyAmount(investedValueInMinorUnits),
      totalValue: point.totalValue,
      valuedAt: point.valuedAt,
    };
  });
}

/**
 * Reconstructs historical capital from the current aggregate and only the
 * transactions after the earliest displayed point.
 */
function createDashboardCapitalInvestmentTimelineFromCurrentNetContributions(input: {
  currentNetCashContributions: string;
  transactions: readonly PortfolioDashboardPeriodTransaction[];
  wealthTimeline: ReturnType<typeof createDashboardWealthTimeline>;
}) {
  const currentNetCashContributionsInMinorUnits = moneyAmountToCents(
    input.currentNetCashContributions,
  );

  return input.wealthTimeline.map((point) => {
    const laterNetContributionsInMinorUnits = input.transactions.reduce(
      (total, transaction) => {
        if (transaction.executedAt <= point.valuedAt) {
          return total;
        }

        return (
          total +
          moneyAmountToCents(
            calculatePortfolioNetCashContributions(transaction.accountKind, [
              transaction,
            ]),
          )
        );
      },
      0,
    );

    return {
      investedValue: centsToMoneyAmount(
        currentNetCashContributionsInMinorUnits -
          laterNetContributionsInMinorUnits,
      ),
      totalValue: point.totalValue,
      valuedAt: point.valuedAt,
    };
  });
}

function groupLatestValuationSnapshotsByAccountId(
  positions: readonly PortfolioPositionSummaryWithAccountId[],
  latestValuations: readonly PortfolioPositionLatestValuationSummary[],
) {
  const activePositionsById = new Map(
    positions.map((position) => [position.id, position]),
  );

  return groupByAccountId(
    latestValuations.flatMap((valuation) => {
      const position = activePositionsById.get(valuation.portfolioPositionId);

      if (!position) {
        return [];
      }

      return [
        {
          createdAt: valuation.valuedAt,
          id: `latest-${valuation.portfolioPositionId}`,
          portfolioAccountId: position.portfolioAccountId,
          portfolioPositionId: valuation.portfolioPositionId,
          positionAssetType: position.assetType,
          positionLabel: position.label,
          positionSymbol: position.symbol,
          source: 'MANUAL',
          updatedAt: valuation.valuedAt,
          valuedAt: valuation.valuedAt,
          value: valuation.value,
        } satisfies PortfolioValuationSnapshotSummary & {
          portfolioAccountId: string;
        },
      ];
    }),
  );
}

/**
 * Groups account-scoped dashboard rows by their parent account identifier.
 *
 * @param rows Rows returned by profile-wide portfolio repositories.
 * @returns A map keyed by portfolio account id.
 */
function groupByAccountId<T extends AccountScopedDashboardRow>(
  rows: readonly T[],
) {
  const groupedRows = new Map<string, T[]>();

  for (const row of rows) {
    const accountRows = groupedRows.get(row.portfolioAccountId) ?? [];
    accountRows.push(row);
    groupedRows.set(row.portfolioAccountId, accountRows);
  }

  return groupedRows;
}

/**
 * Resolves one dashboard transaction aggregate row, falling back to zeros for
 * accounts without transactions.
 *
 * @param aggregatesByAccountId Aggregate rows keyed by account id.
 * @param accountId Account whose aggregate should be returned.
 * @returns The persisted aggregate row, or an all-zero row.
 */
function getDashboardTransactionAggregateForAccount(
  aggregatesByAccountId: ReadonlyMap<
    string,
    PortfolioDashboardTransactionAggregateRow
  >,
  accountId: string,
): PortfolioDashboardTransactionAggregateRow {
  return (
    aggregatesByAccountId.get(accountId) ??
    createEmptyDashboardTransactionAggregate(accountId)
  );
}

/**
 * Sums account-scoped dashboard transaction aggregates without re-reading the
 * underlying transaction rows.
 *
 * @param aggregates Account-level aggregate rows.
 * @returns A synthetic aggregate row representing the whole dashboard scope.
 */
function sumDashboardTransactionAggregates(
  aggregates: readonly PortfolioDashboardTransactionAggregateRow[],
): PortfolioDashboardTransactionAggregateRow {
  const totals = aggregates.reduce(
    (accumulator, aggregate) => ({
      cashBalance:
        accumulator.cashBalance + moneyAmountToCents(aggregate.cashBalance),
      couponsTotal:
        accumulator.couponsTotal + moneyAmountToCents(aggregate.couponsTotal),
      distributionsTotal:
        accumulator.distributionsTotal +
        moneyAmountToCents(aggregate.distributionsTotal),
      dividendsTotal:
        accumulator.dividendsTotal +
        moneyAmountToCents(aggregate.dividendsTotal),
      feesTotal:
        accumulator.feesTotal + moneyAmountToCents(aggregate.feesTotal),
      incomeTotal:
        accumulator.incomeTotal + moneyAmountToCents(aggregate.incomeTotal),
      netCashContributions:
        accumulator.netCashContributions +
        moneyAmountToCents(aggregate.netCashContributions),
      otherIncomeTotal:
        accumulator.otherIncomeTotal +
        moneyAmountToCents(aggregate.otherIncomeTotal),
    }),
    {
      cashBalance: 0,
      couponsTotal: 0,
      distributionsTotal: 0,
      dividendsTotal: 0,
      feesTotal: 0,
      incomeTotal: 0,
      netCashContributions: 0,
      otherIncomeTotal: 0,
    },
  );

  return {
    accountId: 'dashboard-total',
    cashBalance: centsToMoneyAmount(totals.cashBalance),
    couponsTotal: centsToMoneyAmount(totals.couponsTotal),
    distributionsTotal: centsToMoneyAmount(totals.distributionsTotal),
    dividendsTotal: centsToMoneyAmount(totals.dividendsTotal),
    feesTotal: centsToMoneyAmount(totals.feesTotal),
    incomeTotal: centsToMoneyAmount(totals.incomeTotal),
    netCashContributions: centsToMoneyAmount(totals.netCashContributions),
    otherIncomeTotal: centsToMoneyAmount(totals.otherIncomeTotal),
  };
}

/**
 * Creates an empty dashboard aggregate for active accounts with no matching
 * transaction rows.
 *
 * @param accountId Account represented by the zero aggregate.
 * @returns Dashboard aggregate row with all monetary totals at zero.
 */
function createEmptyDashboardTransactionAggregate(
  accountId: string,
): PortfolioDashboardTransactionAggregateRow {
  return {
    accountId,
    cashBalance: '0.00',
    couponsTotal: '0.00',
    distributionsTotal: '0.00',
    dividendsTotal: '0.00',
    feesTotal: '0.00',
    incomeTotal: '0.00',
    netCashContributions: '0.00',
    otherIncomeTotal: '0.00',
  };
}

/**
 * Keeps archived position shells out of active dashboard valuation and
 * performance calculations while preserving their account-detail history.
 *
 * @param positions Account-scoped position rows loaded for the profile.
 * @returns Only positions still followed in the active portfolio.
 */
function filterActivePortfolioPositions(
  positions: readonly PortfolioPositionSummaryWithAccountId[],
) {
  return positions.filter((position) => !position.isArchived);
}

/**
 * Removes valuation snapshots linked to archived positions from active
 * dashboard totals and charts.
 *
 * @param snapshots Account-scoped valuation snapshot rows loaded for the
 * profile.
 * @param activePositionIds Position ids retained for the active dashboard.
 * @returns Valuations attached to active positions only.
 */
function filterPortfolioValuationSnapshotsByPositionIds(
  snapshots: readonly PortfolioCalculationValuationSnapshotSummaryWithAccountId[],
  activePositionIds: ReadonlySet<string>,
) {
  return snapshots.filter((snapshot) =>
    activePositionIds.has(snapshot.portfolioPositionId),
  );
}

/**
 * Builds one dashboard metric row with consistent account-type wording.
 *
 * @param accountId Stable account identifier used as the row key.
 * @param accountKind Account type used for the secondary label.
 * @param accountName User-facing account name.
 * @param value Normalized money value contributed by this account.
 * @returns A compact row consumed by dashboard metric cards.
 */
function createDashboardAccountMetricBreakdownRow(
  accountId: string,
  accountKind: PortfolioAccountKind,
  accountName: string,
  value: string | null,
  status?: DashboardAccountMetricBreakdownRow['status'],
): DashboardAccountMetricBreakdownRow {
  const row: DashboardAccountMetricBreakdownRow = {
    accountId,
    accountName,
    secondaryLabel: PORTFOLIO_ACCOUNT_KIND_LABELS[accountKind],
    value,
  };

  if (status) {
    row.status = status;
  }

  return row;
}

/**
 * Keeps zero-value accounts out of compact dashboard metric breakdowns.
 *
 * @param row Account row derived for a dashboard metric.
 * @returns True when the row contributes a non-zero amount.
 */
function isNonZeroDashboardAccountMetricBreakdownRow(
  row: DashboardAccountMetricBreakdownRow,
) {
  return row.value !== null && Number(row.value) !== 0;
}

/**
 * Orders dashboard metric contributors from the largest absolute impact to
 * the smallest so card breakdowns can be scanned quickly.
 *
 * @param left First account metric row.
 * @param right Second account metric row.
 * @returns Sort order for descending absolute contribution.
 */
function compareDashboardAccountMetricBreakdownRowsByAbsoluteValue(
  left: DashboardAccountMetricBreakdownRow,
  right: DashboardAccountMetricBreakdownRow,
) {
  return Math.abs(Number(right.value ?? 0)) - Math.abs(Number(left.value ?? 0));
}

function sumDashboardNullableMoney(values: readonly (string | null)[]) {
  const presentValues = values.filter(
    (value): value is string => value !== null,
  );

  return presentValues.length > 0
    ? centsToMoneyAmount(
        presentValues.reduce(
          (total, value) => total + moneyAmountToCents(value),
          0,
        ),
      )
    : null;
}
