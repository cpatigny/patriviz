/**
 * @fileoverview Server-side accounts list data loader and account-card metric
 * builder.
 */

import { listPrismaPortfolioCorporateActionsByProfileId } from '@/lib/portfolio/portfolio-corporate-action-repository';
import { positionsForValuationHistory } from '@/lib/portfolio/portfolio-disposal-valuations';
import { PORTFOLIO_ACCOUNT_CATEGORIES } from '@/lib/constants/portfolio';
import { getPortfolioAccountCategory } from '@/lib/portfolio/portfolio-account-behavior';
import {
  countPrismaPortfolioAccountsDeletionBlockingData,
  listPrismaActivePortfolioAccountsByProfileId,
  listPrismaArchivedPortfolioAccountsByProfileId,
} from '@/lib/portfolio/portfolio-account-repository';
import {
  listPrismaActivePortfolioAccountAnalyticsAggregateCoverage,
  type PortfolioAccountAnalyticsAggregateSummary,
} from '@/lib/portfolio/portfolio-analytics-aggregate-repository';
import { calculatePortfolioUnrealizedGainLoss } from '@/lib/portfolio/portfolio-performance';
import { sumMoneyAmounts } from '@/lib/portfolio/money';
import { recoverPortfolioCalculationRows } from '@/lib/portfolio/portfolio-calculation-row-limit-recovery';
import {
  listPrismaPortfolioPositionsByProfileId,
  type PortfolioPositionSummaryWithAccountId,
} from '@/lib/portfolio/portfolio-position-repository';
import { calculatePortfolioAccountCashBalance } from '@/lib/portfolio/portfolio-ledger';
import { listPrismaPortfolioCalculationTransactionsByProfileId } from '@/lib/portfolio/portfolio-transaction-repository';
import {
  listPrismaLatestActivePortfolioPositionValuationsByProfileId,
  listPrismaPortfolioCalculationValuationSnapshotsByProfileId,
} from '@/lib/portfolio/portfolio-valuation-repository';
import {
  calculatePortfolioAccountValuationTimeline,
  createPortfolioCurrentAccountValuationPoint,
} from '@/lib/portfolio/portfolio-valuations';
import type {
  PortfolioAccountCategory,
  PortfolioAccountSummary,
  PortfolioPositionLatestValuationSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';

import {
  filterPortfolioAccounts,
  normalizeAccountsSearchQuery,
} from './accounts-list-query';

const ARCHIVED_ACCOUNT_LIST_STATUS = 'archived';
export const ACCOUNTS_LIST_PAGE_QUERY_PARAM = 'page';
export const ACCOUNTS_LIST_PAGE_SIZE = 9;
const ACCOUNT_CATEGORY_ORDER = [
  PORTFOLIO_ACCOUNT_CATEGORIES.investment,
  PORTFOLIO_ACCOUNT_CATEGORIES.employeeSavings,
  PORTFOLIO_ACCOUNT_CATEGORIES.bankSavings,
  PORTFOLIO_ACCOUNT_CATEGORIES.crypto,
] as const;

export type PortfolioAccountCardMetrics = {
  latestTotalValue: string | null;
  latestValuedAt: Date | null;
  unrealizedGainLossAmount: string | null;
  unrealizedGainLossRate: number | null;
};

export type PortfolioAccountGroup = {
  accounts: PortfolioAccountSummary[];
  category: PortfolioAccountCategory;
  latestTotalValue: string | null;
  totalAccountCount: number;
};

type AccountCardMetricRecords = {
  corporateActions: Awaited<
    ReturnType<typeof listPrismaPortfolioCorporateActionsByProfileId>
  >;
  latestTotalValue?: string | null;
  latestValuedAt?: Date | null;
  positions: Awaited<
    ReturnType<typeof listPrismaPortfolioPositionsByProfileId>
  >;
  transactions: Awaited<
    ReturnType<typeof listPrismaPortfolioCalculationTransactionsByProfileId>
  >;
  valuationSnapshots: Awaited<
    ReturnType<
      typeof listPrismaPortfolioCalculationValuationSnapshotsByProfileId
    >
  >;
};

type LoadAccountsListServerDataInput = {
  page?: string | string[] | undefined;
  profileId: string;
  search?: string | string[] | undefined;
  status?: string | string[] | undefined;
};

/**
 * Loads accounts list rows, card metrics, and archived deletion blockers.
 *
 * @param input Profile scope and status query value.
 * @returns Grouped account rows plus metrics and list metadata.
 */
export async function loadAccountsListServerData({
  page,
  profileId,
  search,
  status,
}: LoadAccountsListServerDataInput) {
  const showsArchivedAccounts =
    getSingleSearchParamValue(status) === ARCHIVED_ACCOUNT_LIST_STATUS;
  const [activeAccounts, archivedAccounts] = await Promise.all([
    listPrismaActivePortfolioAccountsByProfileId(profileId),
    listPrismaArchivedPortfolioAccountsByProfileId(profileId),
  ]);
  const allAccounts = showsArchivedAccounts ? archivedAccounts : activeAccounts;
  const searchQuery = normalizeAccountsSearchQuery(
    getSingleSearchParamValue(search) ?? '',
  );
  const hasSearchQuery = searchQuery.length > 0;
  const filteredAccounts = filterPortfolioAccounts(allAccounts, searchQuery);
  const pageCount = Math.max(
    1,
    Math.ceil(filteredAccounts.length / ACCOUNTS_LIST_PAGE_SIZE),
  );
  const currentPage = clampAccountListPage(page, pageCount);
  const accounts = paginateAccounts(filteredAccounts, currentPage);
  const accountMetricsPromise =
    filteredAccounts.length > 0
      ? getAccountCardMetrics(profileId, filteredAccounts)
      : Promise.resolve(new Map<string, PortfolioAccountCardMetrics>());
  const archivedAccountLinkedDataCountsPromise = showsArchivedAccounts
    ? countPrismaPortfolioAccountsDeletionBlockingData(archivedAccounts)
    : Promise.resolve(new Map<string, number>());
  const [accountMetrics, archivedAccountLinkedDataCounts] = await Promise.all([
    accountMetricsPromise,
    archivedAccountLinkedDataCountsPromise,
  ]);

  return {
    accountGroups: buildPortfolioAccountGroups({
      accountMetrics,
      filteredAccounts,
      pageAccounts: accounts,
    }),
    accountMetrics,
    accounts,
    activeAccountsCount: activeAccounts.length,
    archivedAccountLinkedDataCounts,
    archivedAccountsCount: archivedAccounts.length,
    hasSearchQuery,
    pagination: {
      currentPage,
      pageCount,
      pageSize: ACCOUNTS_LIST_PAGE_SIZE,
      totalCount: filteredAccounts.length,
    },
    searchQuery,
    showsArchivedAccounts,
  };
}

function getSingleSearchParamValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function clampAccountListPage(
  value: string | string[] | undefined,
  pageCount: number,
) {
  const parsedPage = Number.parseInt(
    getSingleSearchParamValue(value) ?? '1',
    10,
  );

  if (!Number.isFinite(parsedPage)) {
    return 1;
  }

  return Math.min(Math.max(parsedPage, 1), pageCount);
}

function paginateAccounts(
  accounts: PortfolioAccountSummary[],
  currentPage: number,
) {
  const startIndex = (currentPage - 1) * ACCOUNTS_LIST_PAGE_SIZE;
  return accounts.slice(startIndex, startIndex + ACCOUNTS_LIST_PAGE_SIZE);
}

function buildPortfolioAccountGroups({
  accountMetrics,
  filteredAccounts,
  pageAccounts,
}: {
  accountMetrics: ReadonlyMap<string, PortfolioAccountCardMetrics>;
  filteredAccounts: readonly PortfolioAccountSummary[];
  pageAccounts: PortfolioAccountSummary[];
}): PortfolioAccountGroup[] {
  return ACCOUNT_CATEGORY_ORDER.flatMap((category) => {
    const accounts = pageAccounts.filter(
      (account) => getPortfolioAccountCategory(account.kind) === category,
    );

    if (accounts.length === 0) {
      return [];
    }

    const allCategoryAccounts = filteredAccounts.filter(
      (account) => getPortfolioAccountCategory(account.kind) === category,
    );
    const latestValues = allCategoryAccounts.flatMap((account) => {
      const latestValue = accountMetrics.get(account.id)?.latestTotalValue;
      return latestValue === null || latestValue === undefined
        ? []
        : [latestValue];
    });

    return [
      {
        accounts,
        category,
        latestTotalValue:
          latestValues.length > 0 ? sumMoneyAmounts(latestValues) : null,
        totalAccountCount: allCategoryAccounts.length,
      },
    ];
  });
}

/**
 * Builds account card metrics from profile-level portfolio history.
 *
 * @param profileId Current profile id used to load portfolio records.
 * @param accounts Accounts whose card metrics should be calculated.
 * @returns Metrics indexed by account id.
 */
async function getAccountCardMetrics(
  profileId: string,
  accounts: readonly PortfolioAccountSummary[],
) {
  if (!accounts.some((account) => account.isArchived)) {
    return getActiveAccountCardMetrics(profileId, accounts);
  }

  return getLegacyAccountCardMetrics(profileId, accounts);
}

async function getActiveAccountCardMetrics(
  profileId: string,
  accounts: readonly PortfolioAccountSummary[],
) {
  const aggregateMetrics = await getAggregateAccountCardMetrics(
    profileId,
    accounts,
  );

  if (aggregateMetrics) {
    return aggregateMetrics;
  }

  const [actions, positions, transactions, latestPositionValuations] =
    await Promise.all([
      listPrismaPortfolioCorporateActionsByProfileId(profileId),
      listPrismaPortfolioPositionsByProfileId(profileId),
      recoverPortfolioCalculationRows(
        listPrismaPortfolioCalculationTransactionsByProfileId(profileId),
        'accounts-list.active.transactions',
      ),
      listPrismaLatestActivePortfolioPositionValuationsByProfileId(profileId),
    ]);
  const actionsByAccountId = groupRecordsByAccountId(actions);
  const positionsByAccountId = groupRecordsByAccountId(positions);
  const transactionsByAccountId = groupRecordsByAccountId(transactions);
  const latestValuationSnapshotsByAccountId =
    groupLatestValuationSnapshotsByAccountId(
      positionsForValuationHistory(positions, transactions),
      latestPositionValuations,
    );

  return new Map(
    accounts.map((account) => [
      account.id,
      createAccountCardMetrics(account, {
        corporateActions: actionsByAccountId.get(account.id) ?? [],
        positions: positionsByAccountId.get(account.id) ?? [],
        transactions: transactionsByAccountId.get(account.id) ?? [],
        valuationSnapshots:
          latestValuationSnapshotsByAccountId.get(account.id) ?? [],
      }),
    ]),
  );
}

async function getAggregateAccountCardMetrics(
  profileId: string,
  accounts: readonly PortfolioAccountSummary[],
) {
  const coverage =
    await listPrismaActivePortfolioAccountAnalyticsAggregateCoverage({
      profileId,
    });
  const requestedAccountIds = new Set(accounts.map((account) => account.id));
  const aggregatesByAccountId = new Map(
    coverage.aggregates
      .filter((aggregate) =>
        requestedAccountIds.has(aggregate.portfolioAccountId),
      )
      .map((aggregate) => [aggregate.portfolioAccountId, aggregate]),
  );

  if (aggregatesByAccountId.size !== requestedAccountIds.size) {
    return null;
  }

  const accountMetrics = new Map<string, PortfolioAccountCardMetrics>();

  for (const account of accounts) {
    const aggregate = aggregatesByAccountId.get(account.id);

    if (!aggregate) {
      return null;
    }

    accountMetrics.set(
      account.id,
      createAccountCardMetricsFromAggregate(aggregate),
    );
  }

  return accountMetrics;
}

function createAccountCardMetricsFromAggregate(
  aggregate: PortfolioAccountAnalyticsAggregateSummary,
): PortfolioAccountCardMetrics {
  return {
    latestTotalValue: aggregate.latestTotalValue,
    latestValuedAt: aggregate.latestValuedAt,
    unrealizedGainLossAmount: aggregate.unrealizedGainLossAmount,
    unrealizedGainLossRate:
      aggregate.unrealizedGainLossRate === null
        ? null
        : Number(aggregate.unrealizedGainLossRate),
  };
}

async function getLegacyAccountCardMetrics(
  profileId: string,
  accounts: readonly PortfolioAccountSummary[],
) {
  const [actions, positions, transactions, valuationSnapshots] =
    await Promise.all([
      listPrismaPortfolioCorporateActionsByProfileId(profileId),
      listPrismaPortfolioPositionsByProfileId(profileId),
      recoverPortfolioCalculationRows(
        listPrismaPortfolioCalculationTransactionsByProfileId(profileId),
        'accounts-list.legacy.transactions',
      ),
      recoverPortfolioCalculationRows(
        listPrismaPortfolioCalculationValuationSnapshotsByProfileId(profileId),
        'accounts-list.legacy.valuationSnapshots',
      ),
    ]);
  const actionsByAccountId = groupRecordsByAccountId(actions);
  const positionsByAccountId = groupRecordsByAccountId(positions);
  const transactionsByAccountId = groupRecordsByAccountId(transactions);
  const valuationSnapshotsByAccountId =
    groupRecordsByAccountId(valuationSnapshots);

  return new Map(
    accounts.map((account) => [
      account.id,
      createAccountCardMetrics(account, {
        corporateActions: actionsByAccountId.get(account.id) ?? [],
        positions: positionsByAccountId.get(account.id) ?? [],
        transactions: transactionsByAccountId.get(account.id) ?? [],
        valuationSnapshots: valuationSnapshotsByAccountId.get(account.id) ?? [],
      }),
    ]),
  );
}

function createAccountCardMetrics(
  account: PortfolioAccountSummary,
  records: AccountCardMetricRecords,
): PortfolioAccountCardMetrics {
  const accountPositions = records.positions.filter(
    (position) => !position.isArchived,
  );
  const latestAccountValuation = resolveAccountCardLatestValuation(
    account,
    records,
    accountPositions,
  );
  const unrealizedGainLoss = calculatePortfolioUnrealizedGainLoss([
    {
      accountKind: account.kind,
      accountName: account.name,
      corporateActions: records.corporateActions,
      positions: accountPositions,
      transactions: records.transactions,
      valuationSnapshots: getActivePositionValuationSnapshots(
        records.valuationSnapshots,
        accountPositions,
      ),
    },
  ]);

  return {
    latestTotalValue: latestAccountValuation.totalValue,
    latestValuedAt: latestAccountValuation.valuedAt,
    unrealizedGainLossAmount: unrealizedGainLoss?.amount ?? null,
    unrealizedGainLossRate: unrealizedGainLoss?.rate ?? null,
  };
}

function resolveAccountCardLatestValuation(
  account: PortfolioAccountSummary,
  records: AccountCardMetricRecords,
  accountPositions: Awaited<
    ReturnType<typeof listPrismaPortfolioPositionsByProfileId>
  >,
) {
  if (
    records.latestTotalValue !== undefined &&
    records.latestValuedAt !== undefined
  ) {
    return {
      totalValue: records.latestTotalValue ?? null,
      valuedAt: records.latestValuedAt ?? null,
    };
  }

  const latestAccountValuation = calculatePortfolioAccountValuationTimeline(
    records.transactions,
    getActivePositionValuationSnapshots(
      records.valuationSnapshots,
      positionsForValuationHistory(records.positions, records.transactions),
    ),
    accountPositions,
    account.kind,
    {
      corporateActions: records.corporateActions,
      includeValuationCoverage: false,
    },
  )[0];
  const cashBalance = calculatePortfolioAccountCashBalance(
    account.kind,
    records.transactions,
  );

  return {
    totalValue:
      createPortfolioCurrentAccountValuationPoint(
        latestAccountValuation,
        cashBalance,
        account.kind,
      )?.totalValue ?? null,
    valuedAt: latestAccountValuation?.valuedAt ?? null,
  };
}

function getActivePositionValuationSnapshots(
  valuationSnapshots: readonly PortfolioValuationSnapshotSummary[],
  activePositions: Awaited<
    ReturnType<typeof listPrismaPortfolioPositionsByProfileId>
  >,
) {
  const activePositionIds = new Set(
    activePositions.map((position) => position.id),
  );

  return valuationSnapshots.filter((snapshot) =>
    activePositionIds.has(snapshot.portfolioPositionId),
  );
}

function groupLatestValuationSnapshotsByAccountId(
  positions: readonly PortfolioPositionSummaryWithAccountId[],
  latestValuations: readonly PortfolioPositionLatestValuationSummary[],
) {
  const activePositionsById = new Map(
    positions.map((position) => [position.id, position]),
  );

  return groupRecordsByAccountId(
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

function groupRecordsByAccountId<
  TRecord extends {
    portfolioAccountId: string;
  },
>(records: readonly TRecord[]) {
  return records.reduce<Map<string, TRecord[]>>((groups, record) => {
    const existingRecords = groups.get(record.portfolioAccountId) ?? [];
    existingRecords.push(record);
    groups.set(record.portfolioAccountId, existingRecords);
    return groups;
  }, new Map<string, TRecord[]>());
}
