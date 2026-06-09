/**
 * @fileoverview Server-side accounts list data loader and account-card metric
 * builder.
 */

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
import { recoverPortfolioCalculationRows } from '@/lib/portfolio/portfolio-calculation-row-limit-recovery';
import {
  listPrismaPortfolioPositionsByProfileId,
  type PortfolioPositionSummaryWithAccountId,
} from '@/lib/portfolio/portfolio-position-repository';
import {
  listPrismaPortfolioCalculationTransactionsByProfileId,
  listPrismaPortfolioDashboardTransactionAggregatesByProfileId,
} from '@/lib/portfolio/portfolio-transaction-repository';
import {
  listPrismaLatestActivePortfolioAccountValuationsByProfileId,
  listPrismaLatestActivePortfolioPositionValuationsByProfileId,
  listPrismaPortfolioCalculationValuationSnapshotsByProfileId,
} from '@/lib/portfolio/portfolio-valuation-repository';
import { addMoneyAmounts } from '@/lib/portfolio/portfolio-ledger';
import { calculatePortfolioAccountValuationTimeline } from '@/lib/portfolio/portfolio-valuations';
import type {
  PortfolioAccountCategory,
  PortfolioAccountSummary,
  PortfolioPositionLatestValuationSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';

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
};

type AccountCardMetricRecords = {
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
  status,
}: LoadAccountsListServerDataInput) {
  const showsArchivedAccounts =
    getSingleSearchParamValue(status) === ARCHIVED_ACCOUNT_LIST_STATUS;
  const [activeAccounts, archivedAccounts] = await Promise.all([
    listPrismaActivePortfolioAccountsByProfileId(profileId),
    listPrismaArchivedPortfolioAccountsByProfileId(profileId),
  ]);
  const allAccounts = showsArchivedAccounts ? archivedAccounts : activeAccounts;
  const pageCount = Math.max(
    1,
    Math.ceil(allAccounts.length / ACCOUNTS_LIST_PAGE_SIZE),
  );
  const currentPage = clampAccountListPage(page, pageCount);
  const accounts = paginateAccounts(allAccounts, currentPage);
  const accountMetricsPromise =
    accounts.length > 0
      ? getAccountCardMetrics(profileId, accounts)
      : Promise.resolve(new Map<string, PortfolioAccountCardMetrics>());
  const archivedAccountLinkedDataCountsPromise = showsArchivedAccounts
    ? countPrismaPortfolioAccountsDeletionBlockingData(archivedAccounts)
    : Promise.resolve(new Map<string, number>());
  const [accountMetrics, archivedAccountLinkedDataCounts] = await Promise.all([
    accountMetricsPromise,
    archivedAccountLinkedDataCountsPromise,
  ]);

  return {
    accountGroups: groupPortfolioAccountsByCategory(accounts),
    accountMetrics,
    accounts,
    activeAccountsCount: activeAccounts.length,
    archivedAccountLinkedDataCounts,
    archivedAccountsCount: archivedAccounts.length,
    emptyState: getAccountsEmptyState(showsArchivedAccounts),
    pagination: {
      currentPage,
      pageCount,
      pageSize: ACCOUNTS_LIST_PAGE_SIZE,
      totalCount: allAccounts.length,
    },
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

function getAccountsEmptyState(showsArchivedAccounts: boolean) {
  if (showsArchivedAccounts) {
    return {
      title: 'Aucun compte archivé',
      description:
        'Les comptes archivés apparaîtront ici pour consultation ou restauration.',
    };
  }

  return {
    title: 'Aucun compte créé pour le moment',
    description:
      'Créez votre premier compte pour commencer à organiser vos placements, votre épargne bancaire et votre poche crypto.',
  };
}

function groupPortfolioAccountsByCategory(
  accounts: PortfolioAccountSummary[],
): PortfolioAccountGroup[] {
  return ACCOUNT_CATEGORY_ORDER.map((category) => ({
    accounts: accounts.filter(
      (account) => getPortfolioAccountCategory(account.kind) === category,
    ),
    category,
  })).filter((group) => group.accounts.length > 0);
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

  const [
    positions,
    transactions,
    transactionAggregates,
    latestAccountValuations,
    latestPositionValuations,
  ] = await Promise.all([
    listPrismaPortfolioPositionsByProfileId(profileId),
    recoverPortfolioCalculationRows(
      listPrismaPortfolioCalculationTransactionsByProfileId(profileId),
      'accounts-list.active.transactions',
    ),
    listPrismaPortfolioDashboardTransactionAggregatesByProfileId(profileId),
    listPrismaLatestActivePortfolioAccountValuationsByProfileId(profileId),
    listPrismaLatestActivePortfolioPositionValuationsByProfileId(profileId),
  ]);
  const positionsByAccountId = groupRecordsByAccountId(positions);
  const transactionsByAccountId = groupRecordsByAccountId(transactions);
  const transactionAggregatesByAccountId = new Map(
    transactionAggregates.map((aggregate) => [aggregate.accountId, aggregate]),
  );
  const latestAccountValuationsByAccountId = new Map(
    latestAccountValuations.map((valuation) => [
      valuation.accountId,
      valuation,
    ]),
  );
  const latestValuationSnapshotsByAccountId =
    groupLatestValuationSnapshotsByAccountId(
      positions,
      latestPositionValuations,
    );

  return new Map(
    accounts.map((account) => {
      const aggregate = transactionAggregatesByAccountId.get(account.id);
      const latestAccountValuation = latestAccountValuationsByAccountId.get(
        account.id,
      );

      return [
        account.id,
        createAccountCardMetrics(account, {
          latestTotalValue: latestAccountValuation
            ? addMoneyAmounts(
                latestAccountValuation.positionValueTotal,
                aggregate?.cashBalance ?? '0.00',
              )
            : null,
          latestValuedAt: latestAccountValuation?.latestValuedAt ?? null,
          positions: positionsByAccountId.get(account.id) ?? [],
          transactions: transactionsByAccountId.get(account.id) ?? [],
          valuationSnapshots:
            latestValuationSnapshotsByAccountId.get(account.id) ?? [],
        }),
      ];
    }),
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
  const [positions, transactions, valuationSnapshots] = await Promise.all([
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
  const positionsByAccountId = groupRecordsByAccountId(positions);
  const transactionsByAccountId = groupRecordsByAccountId(transactions);
  const valuationSnapshotsByAccountId =
    groupRecordsByAccountId(valuationSnapshots);

  return new Map(
    accounts.map((account) => [
      account.id,
      createAccountCardMetrics(account, {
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
      accountPositions,
    ),
    accountPositions,
    account.kind,
    { includeValuationCoverage: false },
  )[0];

  return {
    totalValue: latestAccountValuation?.totalValue ?? null,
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
    positions
      .filter((position) => !position.isArchived)
      .map((position) => [position.id, position]),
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
