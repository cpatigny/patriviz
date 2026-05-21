/**
 * @fileoverview Server-side dashboard data loader and portfolio summary
 * builder.
 */

import { serializeAnnualPerformanceSectionRows } from '@/components/portfolio/annual-performance-section-model';
import { z } from 'zod';

import type { ProfileSummary } from '@/lib/auth/profile';
import { CACHE_SCOPES } from '@/lib/cache/cache-keys';
import { CACHE_TTL_SECONDS } from '@/lib/cache/cache-policies';
import { readCache, writeCache } from '@/lib/cache/cache-runtime';
import {
  DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY,
  PORTFOLIO_ACCOUNT_KIND_LABELS,
  PORTFOLIO_ACCOUNT_KINDS,
} from '@/lib/constants/portfolio';
import { getPortfolioAccountBehavior } from '@/lib/portfolio/portfolio-account-behavior';
import { downsamplePortfolioChartTimeline } from '@/lib/portfolio/portfolio-chart-timelines';
import { addMoneyAmounts } from '@/lib/portfolio/portfolio-ledger';
import { listPrismaActivePortfolioAccountsByProfileId } from '@/lib/portfolio/portfolio-account-repository';
import {
  calculatePortfolioAnnualPerformance,
  selectPortfolioAnnualPerformanceInput,
} from '@/lib/portfolio/portfolio-annual-performance';
import {
  calculatePortfolioInvestmentValueTimeline,
  calculatePortfolioUnrealizedGainLoss,
} from '@/lib/portfolio/portfolio-performance';
import {
  listPrismaPortfolioPositionsByProfileId,
  type PortfolioPositionSummaryWithAccountId,
} from '@/lib/portfolio/portfolio-position-repository';
import {
  listPrismaPortfolioDashboardTransactionAggregatesByProfileId,
  listPrismaPortfolioCalculationTransactionsByProfileId,
  type PortfolioDashboardTransactionAggregateRow,
  type PortfolioCalculationTransactionSummaryWithAccountId,
} from '@/lib/portfolio/portfolio-transaction-repository';
import {
  listPrismaLatestActivePortfolioAccountValuationsByProfileId,
  listPrismaLatestActivePortfolioPositionValuationsByProfileId,
  listPrismaPortfolioCalculationValuationSnapshotsByProfileId,
  type PortfolioCalculationValuationSnapshotSummaryWithAccountId,
} from '@/lib/portfolio/portfolio-valuation-repository';
import type {
  PortfolioAccountKind,
  PortfolioPositionLatestValuationSummary,
  PortfolioTaxLotSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';
import {
  calculatePortfolioAccountTaxEstimate,
  calculatePortfolioTaxEstimate,
  calculatePortfolioUnrealizedGainTaxEstimate,
  calculatePortfolioUnrealizedGainTaxEstimateSummary,
  createPortfolioTaxProfile,
  type PortfolioTaxProfile,
} from '@/lib/portfolio/tax/estimates/portfolio-tax-estimates';
import { listPrismaPortfolioTaxLotsByProfileId } from '@/lib/portfolio/tax/lots/portfolio-tax-lot-repository';
import {
  allocateCapitalLossCarryforwards,
  getUsableCapitalLossCarryforwardBuckets,
  type CapitalLossCarryforwardBucket,
} from '@/lib/portfolio/tax/shared/portfolio-tax-carryforwards';
import {
  centsToMoneyAmount,
  moneyAmountToCents,
} from '@/lib/portfolio/tax/shared/portfolio-tax-money';
import {
  calculateCurrentPortfolioWealthValue,
  calculatePortfolioAccountValuationTimeline,
  calculatePortfolioWealthValuationTimeline,
} from '@/lib/portfolio/portfolio-valuations';

import type { DashboardAccountMetricBreakdownRow } from '../_components/account-metric-breakdown';
import {
  createDashboardAccountAllocationData,
  createDashboardAccountTypeAllocationData,
  createDashboardAssetTypeAllocationData,
} from '../_components/dashboard-allocation-model';
import type { DashboardUnrealizedGainLossBreakdownRow } from '../_components/unrealized-gain-loss-account-breakdown';
import type { DashboardWealthEvolutionTimelinePoint } from '../_components/wealth-evolution-chart';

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
export type DashboardKpiServerData = Awaited<
  ReturnType<typeof loadDashboardKpiServerData>
>;
export type DashboardActivityServerData = Awaited<
  ReturnType<typeof loadDashboardActivityServerData>
>;
export type DashboardAllocationServerData = Awaited<
  ReturnType<typeof loadDashboardAllocationServerData>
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
type DashboardSecondaryCacheData = Awaited<
  ReturnType<typeof loadUncachedDashboardSecondaryServerData>
>;

const DASHBOARD_CACHE_NAMES = {
  activity: 'activity',
  allocation: 'allocation',
  kpi: 'kpi',
  secondary: 'secondary',
} as const;
const dashboardKpiCacheSchema = z.custom<DashboardKpiCacheData>(isCacheObject);
const dashboardActivityCacheSchema =
  z.custom<DashboardActivityCacheData>(isCacheObject);
const dashboardAllocationCacheSchema =
  z.custom<DashboardAllocationCacheData>(isCacheObject);
const dashboardSecondaryCacheSchema =
  z.custom<DashboardSecondaryCacheData>(isCacheObject);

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
  const cacheInput = {
    name: DASHBOARD_CACHE_NAMES.kpi,
    parts: createDashboardProfileCacheParts(profile),
    schema: dashboardKpiCacheSchema,
    scope: CACHE_SCOPES.dashboard,
  };
  const cachedData = await readCache(cacheInput);

  if (cachedData.hit) {
    return cachedData.value;
  }

  const data = await loadUncachedDashboardKpiServerData(profile);

  await writeCache({
    ...cacheInput,
    ttlSeconds: CACHE_TTL_SECONDS.dashboardAggregate,
    value: data,
  });

  return data;
}

async function loadUncachedDashboardKpiServerData(profile: ProfileSummary) {
  const dataSources = await loadDashboardDataSources(profile.id, {
    includeFullValuationSnapshots: false,
  });
  const transactionAggregatesByAccountId = new Map(
    dataSources.transactionAggregates.map((row) => [row.accountId, row]),
  );
  const accountAnalytics = createDashboardAccountAnalytics(dataSources);
  const wealthTimeline = createDashboardLatestWealthTimeline({
    accounts: dataSources.accounts,
    latestAccountValuations: dataSources.latestAccountValuations,
    transactionAggregatesByAccountId,
  });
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

  return {
    cashBalanceBreakdown: currentSummary.cashBalanceBreakdown,
    currentWealth: currentSummary.currentWealth,
    estimatedAt: taxSummary.estimatedAt,
    taxEstimateSummary: taxSummary.taxEstimateSummary,
    unrealizedGainLoss: currentPerformanceSummary.unrealizedGainLoss,
    unrealizedGainLossBreakdown: taxSummary.unrealizedGainLossBreakdown,
    unrealizedGainTaxEstimateSummary:
      taxSummary.unrealizedGainTaxEstimateSummary,
  };
}

/**
 * Loads dashboard activity totals displayed below the KPI strip.
 *
 * @param profile Authenticated profile used to scope active accounts.
 * @returns Income, fees, and net cash-contribution card props.
 */
export async function loadDashboardActivityServerData(profile: ProfileSummary) {
  const cacheInput = {
    name: DASHBOARD_CACHE_NAMES.activity,
    parts: [profile.id],
    schema: dashboardActivityCacheSchema,
    scope: CACHE_SCOPES.dashboard,
  };
  const cachedData = await readCache(cacheInput);

  if (cachedData.hit) {
    return cachedData.value;
  }

  const data = await loadUncachedDashboardActivityServerData(profile);

  await writeCache({
    ...cacheInput,
    ttlSeconds: CACHE_TTL_SECONDS.dashboardAggregate,
    value: data,
  });

  return data;
}

async function loadUncachedDashboardActivityServerData(
  profile: ProfileSummary,
) {
  const [accounts, transactionAggregates] = await Promise.all([
    listPrismaActivePortfolioAccountsByProfileId(profile.id),
    listPrismaPortfolioDashboardTransactionAggregatesByProfileId(profile.id),
  ]);
  const transactionAggregatesByAccountId = new Map(
    transactionAggregates.map((row) => [row.accountId, row]),
  );

  return createDashboardActivitySummary({
    accounts,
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
  const cacheInput = {
    name: DASHBOARD_CACHE_NAMES.allocation,
    parts: [profileId],
    schema: dashboardAllocationCacheSchema,
    scope: CACHE_SCOPES.dashboard,
  };
  const cachedData = await readCache(cacheInput);

  if (cachedData.hit) {
    return cachedData.value;
  }

  const data = await loadUncachedDashboardAllocationServerData(profileId);

  await writeCache({
    ...cacheInput,
    ttlSeconds: CACHE_TTL_SECONDS.dashboardAggregate,
    value: data,
  });

  return data;
}

async function loadUncachedDashboardAllocationServerData(profileId: string) {
  const [
    accounts,
    allPositions,
    transactionAggregates,
    latestAccountValuations,
    latestPositionValuations,
  ] = await Promise.all([
    listPrismaActivePortfolioAccountsByProfileId(profileId),
    listPrismaPortfolioPositionsByProfileId(profileId),
    listPrismaPortfolioDashboardTransactionAggregatesByProfileId(profileId),
    listPrismaLatestActivePortfolioAccountValuationsByProfileId(profileId),
    listPrismaLatestActivePortfolioPositionValuationsByProfileId(profileId),
  ]);
  const transactionAggregatesByAccountId = new Map(
    transactionAggregates.map((row) => [row.accountId, row]),
  );
  const wealthTimeline = createDashboardLatestWealthTimeline({
    accounts,
    latestAccountValuations,
    transactionAggregatesByAccountId,
  });
  const activePositions = filterActivePortfolioPositions(allPositions);
  const latestValuationSnapshots = groupLatestValuationSnapshotsByAccountId(
    activePositions,
    latestPositionValuations,
  );

  return {
    accountAllocation: createDashboardAccountAllocationData(wealthTimeline),
    accountTypeAllocation:
      createDashboardAccountTypeAllocationData(wealthTimeline),
    assetTypeAllocation: createDashboardAssetTypeAllocationData(
      activePositions,
      Array.from(latestValuationSnapshots.values()).flat(),
    ),
  };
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
  const cacheInput = {
    name: DASHBOARD_CACHE_NAMES.secondary,
    parts: [profile.id],
    schema: dashboardSecondaryCacheSchema,
    scope: CACHE_SCOPES.dashboard,
  };
  const cachedData = await readCache(cacheInput);

  if (cachedData.hit) {
    return cachedData.value;
  }

  const data = await loadUncachedDashboardSecondaryServerData(profile);

  await writeCache({
    ...cacheInput,
    ttlSeconds: CACHE_TTL_SECONDS.dashboardAggregate,
    value: data,
  });

  return data;
}

async function loadUncachedDashboardSecondaryServerData(
  profile: ProfileSummary,
) {
  const dataSources = await loadDashboardDataSources(profile.id);
  const accountAnalytics = createDashboardAccountAnalytics(dataSources);
  const wealthTimeline = createDashboardWealthTimeline(accountAnalytics);
  const chartWealthTimeline = downsamplePortfolioChartTimeline(wealthTimeline, {
    threshold: 60,
  });
  const transactions = getDashboardTransactions(accountAnalytics);
  const annualPerformanceRows = createDashboardAnnualPerformanceRows(
    wealthTimeline,
    transactions,
  );
  const chartSummary = createDashboardChartSummary(accountAnalytics);

  return {
    annualPerformanceRows,
    investmentValueTimeline: chartSummary.investmentValueTimeline,
    wealthTimeline: createDashboardWealthEvolutionTimeline(chartWealthTimeline),
  };
}

function createDashboardProfileCacheParts(profile: ProfileSummary) {
  return [
    profile.id,
    profile.taxHouseholdStatus ?? 'tax-household-null',
    profile.taxMarginalIncomeRate ?? 'tax-rate-null',
    profile.taxCapitalLossCarryforwardAmount ?? 'carryforward-amount-null',
    String(
      profile.taxCapitalLossCarryforwardTaxYear ?? 'carryforward-year-null',
    ),
    JSON.stringify(profile.taxCapitalLossCarryforwards),
  ];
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
    allPositions,
    transactionAggregates,
    allTransactions,
    allValuationSnapshots,
    latestAccountValuations,
    latestPositionValuations,
    allTaxLots,
  ] = await Promise.all([
    listPrismaActivePortfolioAccountsByProfileId(profileId),
    listPrismaPortfolioPositionsByProfileId(profileId),
    listPrismaPortfolioDashboardTransactionAggregatesByProfileId(profileId),
    listPrismaPortfolioCalculationTransactionsByProfileId(profileId),
    options.includeFullValuationSnapshots === false
      ? Promise.resolve([])
      : listPrismaPortfolioCalculationValuationSnapshotsByProfileId(profileId),
    listPrismaLatestActivePortfolioAccountValuationsByProfileId(profileId),
    listPrismaLatestActivePortfolioPositionValuationsByProfileId(profileId),
    listPrismaPortfolioTaxLotsByProfileId(profileId),
  ]);

  return {
    accounts,
    allPositions,
    allTaxLots,
    allTransactions,
    allValuationSnapshots,
    latestAccountValuations,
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
  const positionsByAccountId = groupByAccountId(dataSources.allPositions);
  const transactionsByAccountId = groupByAccountId(dataSources.allTransactions);
  const valuationSnapshotsByAccountId = groupByAccountId(
    dataSources.allValuationSnapshots,
  );
  const latestValuationSnapshotsByAccountId =
    groupLatestValuationSnapshotsByAccountId(
      dataSources.allPositions,
      dataSources.latestPositionValuations,
    );
  const taxLotsByAccountId = groupByAccountId(dataSources.allTaxLots);

  return dataSources.accounts.map((account) => {
    const positions = filterActivePortfolioPositions(
      positionsByAccountId.get(account.id) ?? [],
    );
    const transactions = transactionsByAccountId.get(account.id) ?? [];
    const activePositionIds = new Set(positions.map((position) => position.id));
    const valuationSnapshots = filterPortfolioValuationSnapshotsByPositionIds(
      valuationSnapshotsByAccountId.get(account.id) ?? [],
      activePositionIds,
    );

    return {
      accountId: account.id,
      accountKind: account.kind,
      accountName: account.name,
      openedAt: account.openedAt,
      perAnnuityStartAge: account.perAnnuityStartAge,
      perAnnuityType: account.perAnnuityType,
      perContributionDeductibility: account.perContributionDeductibility,
      perDeductedContributionShareBps: account.perDeductedContributionShareBps,
      positions,
      taxLots: taxLotsByAccountId.get(account.id) ?? [],
      taxExitMode: account.taxExitMode,
      timeline: calculatePortfolioAccountValuationTimeline(
        transactions,
        valuationSnapshots,
        positions,
        account.kind,
        { includeValuationCoverage: false },
      ),
      transactions,
      valuationSnapshots,
      latestValuationSnapshots:
        latestValuationSnapshotsByAccountId.get(account.id) ?? [],
    };
  });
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
 * Builds a one-point dashboard wealth timeline from latest account valuation
 * aggregates and cash-balance aggregates. This keeps the initial dashboard off
 * the full valuation history path; long histories are reserved for deferred
 * charts and annual performance.
 *
 * @param input Active accounts, latest valuation totals, and cash aggregates.
 * @returns One latest wealth point, or an empty timeline when no account has a
 * current value.
 */
function createDashboardLatestWealthTimeline(input: {
  accounts: DashboardDataSources['accounts'];
  latestAccountValuations: DashboardDataSources['latestAccountValuations'];
  transactionAggregatesByAccountId: ReadonlyMap<
    string,
    PortfolioDashboardTransactionAggregateRow
  >;
}) {
  const latestAccountValuationsByAccountId = new Map(
    input.latestAccountValuations.map((valuation) => [
      valuation.accountId,
      valuation,
    ]),
  );
  const valuedAt =
    input.latestAccountValuations.reduce<Date | null>((latestDate, row) => {
      if (!row.latestValuedAt) {
        return latestDate;
      }

      if (!latestDate || row.latestValuedAt > latestDate) {
        return row.latestValuedAt;
      }

      return latestDate;
    }, null) ?? new Date();
  const accounts = input.accounts.flatMap((account) => {
    const latestValuation = latestAccountValuationsByAccountId.get(account.id);
    const cashBalance =
      input.transactionAggregatesByAccountId.get(account.id)?.cashBalance ??
      '0.00';
    const positionValueTotal = latestValuation?.positionValueTotal ?? '0.00';
    const totalValue = addMoneyAmounts(positionValueTotal, cashBalance);

    if (Number(totalValue) === 0) {
      return [];
    }

    const valuationFamily = getPortfolioAccountBehavior(
      account.kind,
    ).valuationFamily;

    return [
      {
        accountId: account.id,
        accountKind: account.kind,
        accountName: account.name,
        balanceValueTotal: valuationFamily === 'BALANCE' ? totalValue : '0.00',
        cashBalance: valuationFamily === 'BALANCE' ? '0.00' : cashBalance,
        positionValueTotal:
          valuationFamily === 'POSITION' ? positionValueTotal : '0.00',
        supportValueTotal:
          valuationFamily === 'SUPPORT' ? positionValueTotal : '0.00',
        totalValue,
        valuationFamily,
      },
    ];
  });

  if (accounts.length === 0) {
    return [];
  }

  return [
    {
      accounts,
      totalValue: accounts.reduce(
        (total, account) => addMoneyAmounts(total, account.totalValue),
        '0.00',
      ),
      valuedAt,
    },
  ];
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
  const latestWealthPoint = wealthTimeline.at(0);
  const cashBalanceBreakdown = (latestWealthPoint?.accounts ?? [])
    .filter((account) => Number(account.cashBalance) !== 0)
    .map((account) =>
      createDashboardAccountMetricBreakdownRow(
        account.accountId,
        account.accountKind,
        account.accountName,
        account.cashBalance,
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

function createDashboardActivitySummary(input: {
  accounts: Awaited<
    ReturnType<typeof listPrismaActivePortfolioAccountsByProfileId>
  >;
  transactionAggregatesByAccountId: ReadonlyMap<
    string,
    PortfolioDashboardTransactionAggregateRow
  >;
}) {
  const { accounts, transactionAggregatesByAccountId } = input;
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
  };
}

/**
 * Builds dashboard tax estimates and after-tax unrealized-gain breakdowns.
 *
 * @param input Profile tax settings, account analytics, and wealth timeline.
 * @returns Tax estimate summaries and account-level taxable gain rows.
 */
function createDashboardTaxSummary(input: {
  accountAnalytics: readonly DashboardAccountAnalytics[];
  profile: ProfileSummary;
  wealthTimeline: ReturnType<typeof createDashboardWealthTimeline>;
}) {
  const { accountAnalytics, profile, wealthTimeline } = input;
  const latestWealthPoint = wealthTimeline.at(0);
  const latestWealthAccountsById = new Map(
    latestWealthPoint?.accounts.map((account) => [
      account.accountId,
      account,
    ]) ?? [],
  );
  const taxProfile = createPortfolioTaxProfile({
    taxCapitalLossCarryforwardAmount: profile.taxCapitalLossCarryforwardAmount,
    taxCapitalLossCarryforwards: profile.taxCapitalLossCarryforwards,
    taxCapitalLossCarryforwardTaxYear:
      profile.taxCapitalLossCarryforwardTaxYear,
    taxHouseholdStatus: profile.taxHouseholdStatus,
    taxMarginalIncomeRate: profile.taxMarginalIncomeRate,
  });
  const estimatedAt = new Date();
  const usableCapitalLossCarryforwardBuckets =
    getUsableCapitalLossCarryforwardBuckets(
      taxProfile.capitalLossCarryforwardBuckets,
      estimatedAt,
    );
  const createAccountTaxEstimateWithCarryforward = (
    account: (typeof accountAnalytics)[number],
    latestAccountValue: NonNullable<
      typeof latestWealthPoint
    >['accounts'][number],
    remainingCapitalLossCarryforwardBuckets: CapitalLossCarryforwardBucket[],
  ) => {
    const accountTaxInput = {
      accountKind: account.accountKind,
      accountId: account.accountId,
      accountName: account.accountName,
      estimatedAt,
      grossValue: latestAccountValue.totalValue,
      openedAt: account.openedAt,
      perAnnuityStartAge: account.perAnnuityStartAge,
      perAnnuityType: account.perAnnuityType,
      perContributionDeductibility: account.perContributionDeductibility,
      perDeductedContributionShareBps: account.perDeductedContributionShareBps,
      positions: account.positions,
      taxExitMode: account.taxExitMode,
      taxLots: account.taxLots,
      transactions: account.transactions,
      valuationSnapshots: account.latestValuationSnapshots,
    };
    const baselineAccountTaxEstimate =
      account.accountKind === PORTFOLIO_ACCOUNT_KINDS.brokerage &&
      remainingCapitalLossCarryforwardBuckets.length > 0
        ? calculatePortfolioAccountTaxEstimate({
            ...accountTaxInput,
            taxProfile: {
              ...taxProfile,
              capitalLossCarryforwardBuckets: [],
              capitalLossCarryforwardCents: 0,
            },
          })
        : null;
    const capitalLossCarryforwardAllocation =
      baselineAccountTaxEstimate?.taxableGainCents !== null &&
      baselineAccountTaxEstimate?.taxableGainCents !== undefined
        ? allocateCapitalLossCarryforwards({
            buckets: remainingCapitalLossCarryforwardBuckets,
            taxableGainCents: baselineAccountTaxEstimate.taxableGainCents,
          })
        : null;
    return {
      estimate: calculatePortfolioAccountTaxEstimate({
        ...accountTaxInput,
        taxProfile: createTaxProfileWithCarryforwardAllocation(
          taxProfile,
          capitalLossCarryforwardAllocation,
        ),
      }),
      remainingCapitalLossCarryforwardBuckets:
        capitalLossCarryforwardAllocation?.remainingBuckets ??
        remainingCapitalLossCarryforwardBuckets,
    };
  };
  const taxEstimateSummary =
    latestWealthPoint && latestWealthPoint.accounts.length > 0
      ? calculatePortfolioTaxEstimate(
          accountAnalytics.reduce<{
            estimates: ReturnType<
              typeof calculatePortfolioAccountTaxEstimate
            >[];
            remainingCapitalLossCarryforwardBuckets: CapitalLossCarryforwardBucket[];
          }>(
            (accumulator, account) => {
              const latestAccountValue = latestWealthAccountsById.get(
                account.accountId,
              );

              if (!latestAccountValue) {
                return accumulator;
              }

              const accountTaxEstimate =
                createAccountTaxEstimateWithCarryforward(
                  account,
                  latestAccountValue,
                  accumulator.remainingCapitalLossCarryforwardBuckets,
                );

              accumulator.remainingCapitalLossCarryforwardBuckets =
                accountTaxEstimate.remainingCapitalLossCarryforwardBuckets;
              accumulator.estimates.push(accountTaxEstimate.estimate);

              return accumulator;
            },
            {
              estimates: [],
              remainingCapitalLossCarryforwardBuckets:
                usableCapitalLossCarryforwardBuckets,
            },
          ).estimates,
        )
      : null;
  const accountUnrealizedGainTaxEstimates = accountAnalytics.reduce<{
    estimates: {
      accountId: string;
      accountKind: PortfolioAccountKind;
      accountName: string;
      estimate: ReturnType<typeof calculatePortfolioUnrealizedGainTaxEstimate>;
      unrealizedGainLoss: ReturnType<
        typeof calculatePortfolioUnrealizedGainLoss
      >;
    }[];
    remainingCapitalLossCarryforwardBuckets: CapitalLossCarryforwardBucket[];
  }>(
    (accumulator, account) => {
      const accountUnrealizedGainLoss = calculatePortfolioUnrealizedGainLoss([
        {
          accountName: account.accountName,
          accountKind: account.accountKind,
          positions: account.positions,
          transactions: account.transactions,
          valuationSnapshots: account.latestValuationSnapshots,
        },
      ]);

      const capitalLossCarryforwardAllocation =
        account.accountKind === PORTFOLIO_ACCOUNT_KINDS.brokerage
          ? allocateCapitalLossCarryforwards({
              buckets: accumulator.remainingCapitalLossCarryforwardBuckets,
              taxableGainCents: moneyAmountToCents(
                accountUnrealizedGainLoss?.amount ?? '0.00',
              ),
            })
          : null;
      const capitalLossCarryforwardCents =
        capitalLossCarryforwardAllocation?.allocatedCents ?? 0;
      const taxProfileWithCarryforwardAllocation =
        createTaxProfileWithCarryforwardAllocation(
          taxProfile,
          capitalLossCarryforwardAllocation,
        );
      const estimate = calculatePortfolioUnrealizedGainTaxEstimate({
        accountId: account.accountId,
        accountKind: account.accountKind,
        accountName: account.accountName,
        estimatedAt,
        openedAt: account.openedAt,
        perAnnuityStartAge: account.perAnnuityStartAge,
        perAnnuityType: account.perAnnuityType,
        perContributionDeductibility: account.perContributionDeductibility,
        perDeductedContributionShareBps:
          account.perDeductedContributionShareBps,
        taxExitMode: account.taxExitMode,
        taxLots: account.taxLots,
        taxProfile: taxProfileWithCarryforwardAllocation,
        unrealizedGainLoss: accountUnrealizedGainLoss,
      });

      if (
        account.accountKind === PORTFOLIO_ACCOUNT_KINDS.brokerage &&
        capitalLossCarryforwardCents > 0
      ) {
        accumulator.remainingCapitalLossCarryforwardBuckets =
          capitalLossCarryforwardAllocation?.remainingBuckets ?? [];
      }

      accumulator.estimates.push({
        accountId: account.accountId,
        accountKind: account.accountKind,
        accountName: account.accountName,
        estimate,
        unrealizedGainLoss: accountUnrealizedGainLoss,
      });

      return accumulator;
    },
    {
      estimates: [],
      remainingCapitalLossCarryforwardBuckets:
        usableCapitalLossCarryforwardBuckets,
    },
  ).estimates;
  const unrealizedGainTaxEstimateSummary =
    calculatePortfolioUnrealizedGainTaxEstimateSummary(
      accountUnrealizedGainTaxEstimates.map((account) => account.estimate),
    );
  const unrealizedGainLossBreakdown = accountAnalytics
    .map((account) => {
      const accountUnrealizedGainTaxEstimate =
        accountUnrealizedGainTaxEstimates.find(
          (estimate) => estimate.accountId === account.accountId,
        );

      return createDashboardUnrealizedGainLossBreakdownRow(
        account.accountId,
        account.accountKind,
        account.accountName,
        accountUnrealizedGainTaxEstimate?.unrealizedGainLoss?.amount ?? '0.00',
        accountUnrealizedGainTaxEstimate?.estimate.afterTaxGainCents ?? null,
        accountUnrealizedGainTaxEstimate?.estimate.status ?? 'not_estimable',
      );
    })
    .filter(isNonZeroDashboardUnrealizedGainLossBreakdownRow)
    .sort(compareDashboardUnrealizedGainLossBreakdownRowsByAbsoluteValue);

  return {
    estimatedAt,
    taxEstimateSummary,
    unrealizedGainLossBreakdown,
    unrealizedGainTaxEstimateSummary,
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

function groupLatestValuationSnapshotsByAccountId(
  positions: readonly PortfolioPositionSummaryWithAccountId[],
  latestValuations: readonly PortfolioPositionLatestValuationSummary[],
) {
  const activePositionsById = new Map(
    positions
      .filter((position) => !position.isArchived)
      .map((position) => [position.id, position]),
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
 * Builds the account-scoped tax profile used after dashboard-level allocation
 * of carryforwards, preserving the tax years retained in method details.
 *
 * @param taxProfile Base profile loaded from the user's tax settings.
 * @param carryforwardAllocation Allocation consumed by the current account.
 * @returns Tax profile scoped to the current account estimate.
 */
function createTaxProfileWithCarryforwardAllocation(
  taxProfile: PortfolioTaxProfile,
  carryforwardAllocation: ReturnType<
    typeof allocateCapitalLossCarryforwards
  > | null,
): PortfolioTaxProfile {
  return {
    ...taxProfile,
    capitalLossCarryforwardBuckets:
      carryforwardAllocation?.allocations.map((allocation) => ({
        amountCents: allocation.allocatedCents,
        taxYear: allocation.taxYear,
      })) ?? [],
    capitalLossCarryforwardCents: carryforwardAllocation?.allocatedCents ?? 0,
  };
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
  value: string,
): DashboardAccountMetricBreakdownRow {
  return {
    accountId,
    accountName,
    secondaryLabel: PORTFOLIO_ACCOUNT_KIND_LABELS[accountKind],
    value,
  };
}

/**
 * Builds one unrealized gain/loss row with gross and after-tax account values.
 *
 * @param accountId Stable account identifier used as the row key.
 * @param accountKind Account type used for the secondary label.
 * @param accountName User-facing account name.
 * @param grossValue Account-level unrealized gain/loss before tax.
 * @param afterTaxGainCents Account-level after-tax gain/loss, when estimable.
 * @param status Reliability status of the after-tax estimate.
 * @returns A compact row consumed by unrealized gain/loss detail dialogs.
 */
function createDashboardUnrealizedGainLossBreakdownRow(
  accountId: string,
  accountKind: PortfolioAccountKind,
  accountName: string,
  grossValue: string,
  afterTaxGainCents: number | null,
  status: DashboardUnrealizedGainLossBreakdownRow['status'],
): DashboardUnrealizedGainLossBreakdownRow {
  return {
    accountId,
    accountName,
    afterTaxGainCents,
    grossValue,
    secondaryLabel: PORTFOLIO_ACCOUNT_KIND_LABELS[accountKind],
    status,
  };
}

/**
 * Keeps zero-value accounts out of unrealized gain/loss breakdowns.
 *
 * @param row Account row derived for unrealized gain/loss.
 * @returns True when the row contributes a non-zero gross amount.
 */
function isNonZeroDashboardUnrealizedGainLossBreakdownRow(
  row: DashboardUnrealizedGainLossBreakdownRow,
) {
  return Number(row.grossValue) !== 0;
}

/**
 * Orders unrealized gain/loss contributors by the largest gross impact.
 *
 * @param left First account metric row.
 * @param right Second account metric row.
 * @returns Sort order for descending absolute gross contribution.
 */
function compareDashboardUnrealizedGainLossBreakdownRowsByAbsoluteValue(
  left: DashboardUnrealizedGainLossBreakdownRow,
  right: DashboardUnrealizedGainLossBreakdownRow,
) {
  return Math.abs(Number(right.grossValue)) - Math.abs(Number(left.grossValue));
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
  return Number(row.value) !== 0;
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
  return Math.abs(Number(right.value)) - Math.abs(Number(left.value));
}
