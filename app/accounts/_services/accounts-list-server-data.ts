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
import { calculatePortfolioUnrealizedGainLoss } from '@/lib/portfolio/portfolio-performance';
import { listPrismaPortfolioPositionsByProfileId } from '@/lib/portfolio/portfolio-position-repository';
import { listPrismaPortfolioCalculationTransactionsByProfileId } from '@/lib/portfolio/portfolio-transaction-repository';
import { listPrismaPortfolioCalculationValuationSnapshotsByProfileId } from '@/lib/portfolio/portfolio-valuation-repository';
import { calculatePortfolioAccountValuationTimeline } from '@/lib/portfolio/portfolio-valuations';
import type {
  PortfolioAccountCategory,
  PortfolioAccountSummary,
} from '@/lib/types/portfolio';

const ARCHIVED_ACCOUNT_LIST_STATUS = 'archived';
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

type LoadAccountsListServerDataInput = {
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
  profileId,
  status,
}: LoadAccountsListServerDataInput) {
  const showsArchivedAccounts =
    getSingleSearchParamValue(status) === ARCHIVED_ACCOUNT_LIST_STATUS;
  const [activeAccounts, archivedAccounts] = await Promise.all([
    listPrismaActivePortfolioAccountsByProfileId(profileId),
    listPrismaArchivedPortfolioAccountsByProfileId(profileId),
  ]);
  const accounts = showsArchivedAccounts ? archivedAccounts : activeAccounts;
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
    showsArchivedAccounts,
  };
}

function getSingleSearchParamValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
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
  const [positions, transactions, valuationSnapshots] = await Promise.all([
    listPrismaPortfolioPositionsByProfileId(profileId),
    listPrismaPortfolioCalculationTransactionsByProfileId(profileId),
    listPrismaPortfolioCalculationValuationSnapshotsByProfileId(profileId),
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
  records: {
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
  },
): PortfolioAccountCardMetrics {
  const accountPositions = records.positions.filter(
    (position) => !position.isArchived,
  );
  const activePositionIds = new Set(
    accountPositions.map((position) => position.id),
  );
  const accountValuationSnapshots = records.valuationSnapshots.filter(
    (snapshot) => activePositionIds.has(snapshot.portfolioPositionId),
  );
  const latestAccountValuation = calculatePortfolioAccountValuationTimeline(
    records.transactions,
    accountValuationSnapshots,
    accountPositions,
    account.kind,
  )[0];
  const unrealizedGainLoss = calculatePortfolioUnrealizedGainLoss([
    {
      accountKind: account.kind,
      accountName: account.name,
      positions: accountPositions,
      transactions: records.transactions,
      valuationSnapshots: accountValuationSnapshots,
    },
  ]);

  return {
    latestTotalValue: latestAccountValuation?.totalValue ?? null,
    latestValuedAt: latestAccountValuation?.valuedAt ?? null,
    unrealizedGainLossAmount: unrealizedGainLoss?.amount ?? null,
    unrealizedGainLossRate: unrealizedGainLoss?.rate ?? null,
  };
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
