import { ArrowLeft, Building2, CalendarDays } from 'lucide-react';
import { notFound, redirect } from 'next/navigation';
import type { ReactNode } from 'react';

import { AppPage } from '@/components/app/app-page';
import { AppShell } from '@/components/app/app-shell';
import type { AnnualPerformanceSectionRow } from '@/components/portfolio/annual-performance-section';
import { ActionLink } from '@/components/ui/action';
import { CardLabel } from '@/components/ui/card-label';
import { StatusAlert } from '@/components/ui/status-alert';
import { getAuthenticatedAppUser } from '@/lib/auth/app-shell-runtime';
import { getCurrentProfile } from '@/lib/auth/profile-runtime';
import {
  PORTFOLIO_ACCOUNT_KIND_LABELS,
  PORTFOLIO_TRANSACTION_KINDS,
} from '@/lib/constants/portfolio';
import { APP_ROUTES } from '@/lib/constants/routes';
import {
  countPrismaPortfolioAccountDeletionBlockingData,
  findPrismaPortfolioAccountByIdForProfileIncludingArchived,
} from '@/lib/portfolio/portfolio-account-repository';
import { calculatePortfolioAnnualPerformance } from '@/lib/portfolio/portfolio-annual-performance';
import { calculatePortfolioUnrealizedGainLoss } from '@/lib/portfolio/portfolio-performance';
import { calculatePortfolioPositionMetrics } from '@/lib/portfolio/portfolio-position-metrics';
import { listPrismaPortfolioPositionsByAccountIdForProfile } from '@/lib/portfolio/portfolio-position-repository';
import { getPortfolioTransactionKindDisplayLabel } from '@/lib/portfolio/portfolio-position-transaction-rules';
import {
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
  type PortfolioTaxProfile,
} from '@/lib/portfolio/tax/estimates/portfolio-tax-estimates';
import { listPrismaPortfolioTaxImportBatchesByAccountIdForProfile } from '@/lib/portfolio/tax/imports/portfolio-tax-import-repository';
import { listPrismaPortfolioTaxLotsByAccountIdForProfile } from '@/lib/portfolio/tax/lots/portfolio-tax-lot-repository';
import {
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
  PortfolioPositionHoldingSummary,
  PortfolioPositionSummary,
  PortfolioTaxLotSummary,
  PortfolioTransactionKind,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';

import { ArchivePortfolioAccountButton } from '../archive-portfolio-account-button';
import {
  DeletePortfolioAccountButton,
  DeletePortfolioAccountLinkedDataWarning,
} from '../delete-portfolio-account-button';
import { EditPortfolioAccountDialog } from '../edit-portfolio-account-dialog';
import { RestorePortfolioAccountButton } from '../restore-portfolio-account-button';
import { AccountDetailContent } from './_components/account-detail-content';
import {
  ACCOUNT_TRANSACTIONS_PAGE_SIZE,
  ALL_FILTER_VALUES,
  VALUATION_GROUPS_PAGE_SIZE,
  type AccountHistoryFilterOption,
  parseAccountHistoryQueryStates,
} from './_components/account-history-query';
import {
  formatDate,
  getAccountDetailDescription,
} from './_components/account-detail-formatters';
import { AccountSummaryCards } from './_components/account-summary-cards';
import { AccountFiscalCard } from './_tax/account-fiscal-card';

type AccountDetailPageProps = {
  params: Promise<{
    accountId: string;
  }>;
  searchParams?: Promise<{
    [key: string]: string | string[] | undefined;
  }>;
};

/**
 * Renders the account detail page with its summary, historical valuation data,
 * and tabbed account records for the authenticated profile.
 *
 * @param props Route props containing the account id params promise.
 * @returns The account detail page, or redirects/not-found responses when the
 * current profile cannot access the account.
 */
export default async function AccountDetailPage({
  params,
  searchParams = Promise.resolve({}),
}: AccountDetailPageProps) {
  const [{ accountId }, accountHistoryQuery, user, currentProfile] =
    await Promise.all([
      params,
      searchParams.then(parseAccountHistoryQueryStates),
      getAuthenticatedAppUser(),
      getCurrentProfile(),
    ]);

  if (!currentProfile) {
    redirect(APP_ROUTES.home);
  }

  const account =
    await findPrismaPortfolioAccountByIdForProfileIncludingArchived(
      currentProfile.profile.id,
      accountId,
    );

  if (!account) {
    notFound();
  }

  const [
    positionShells,
    transactions,
    transactionPage,
    valuationSnapshots,
    valuationSnapshotGroupPage,
    taxLots,
    taxImportBatches,
  ] = await Promise.all([
    listPrismaPortfolioPositionsByAccountIdForProfile(
      currentProfile.profile.id,
      account.id,
    ),
    listPrismaPortfolioTransactionsByAccountIdForProfile(
      currentProfile.profile.id,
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
      profileId: currentProfile.profile.id,
    }),
    listPrismaPortfolioValuationSnapshotsByAccountIdForProfile(
      currentProfile.profile.id,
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
      profileId: currentProfile.profile.id,
    }),
    listPrismaPortfolioTaxLotsByAccountIdForProfile({
      accountId: account.id,
      profileId: currentProfile.profile.id,
    }),
    listPrismaPortfolioTaxImportBatchesByAccountIdForProfile({
      accountId: account.id,
      profileId: currentProfile.profile.id,
    }),
  ]);
  const accountCashBalance = calculatePortfolioAccountCashBalance(transactions);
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
    taxCapitalLossCarryforwardAmount:
      currentProfile.profile.taxCapitalLossCarryforwardAmount,
    taxCapitalLossCarryforwards:
      currentProfile.profile.taxCapitalLossCarryforwards,
    taxCapitalLossCarryforwardTaxYear:
      currentProfile.profile.taxCapitalLossCarryforwardTaxYear,
    taxHouseholdStatus: currentProfile.profile.taxHouseholdStatus,
    taxMarginalIncomeRate: currentProfile.profile.taxMarginalIncomeRate,
  });
  const positionMetrics = Array.from(
    calculatePortfolioPositionMetrics({
      accountId: account.id,
      accountKind: account.kind,
      accountName: account.name,
      estimatedAt,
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
    }).values(),
  );
  const annualPerformanceRows = calculatePortfolioAnnualPerformance(
    accountValuationTimeline,
    transactions,
    { scope: 'account' },
  ).map(serializeAnnualPerformanceRow);
  const transactionKindOptions = getTransactionKindFilterOptions(
    account.kind,
    transactions,
  );
  const valuationPositionOptions =
    getValuationPositionFilterOptions(valuationSnapshots);
  const valuationCoverageByDate = getValuationCoverageByDate({
    accountKind: account.kind,
    positions,
    transactions,
    valuationSnapshots,
    visibleSnapshots: valuationSnapshotGroupPage.items,
  });
  const latestAccountValuation = accountValuationTimeline[0] ?? null;
  const accountTaxEstimate = calculateAccountTaxEstimateOrNull({
    account,
    estimatedAt,
    latestAccountValuation,
    positionShells,
    taxLots,
    taxProfile,
    transactions,
    valuationSnapshots,
  });
  const accountUnrealizedGainLoss = calculatePortfolioUnrealizedGainLoss([
    {
      accountKind: account.kind,
      accountName: account.name,
      positions: positionShells,
      transactions,
      valuationSnapshots,
    },
  ]);
  const accountUnrealizedGainTaxEstimate =
    calculatePortfolioUnrealizedGainTaxEstimate({
      accountId: account.id,
      accountKind: account.kind,
      accountName: account.name,
      estimatedAt,
      openedAt: account.openedAt,
      perAnnuityStartAge: account.perAnnuityStartAge,
      perAnnuityType: account.perAnnuityType,
      perContributionDeductibility: account.perContributionDeductibility,
      perDeductedContributionShareBps: account.perDeductedContributionShareBps,
      taxExitMode: account.taxExitMode,
      taxLots,
      taxProfile,
      unrealizedGainLoss: accountUnrealizedGainLoss,
    });
  const accountHasLinkedData =
    positionShells.length > 0 ||
    transactions.length > 0 ||
    valuationSnapshots.length > 0;
  const accountDeletionBlockingDataCount = account.isArchived
    ? await countPrismaPortfolioAccountDeletionBlockingData(
        account.id,
        account.kind,
      )
    : 0;
  const accountDeletionBlocked = accountDeletionBlockingDataCount > 0;

  return (
    <AppShell user={user}>
      <AppPage>
        <header className="flex flex-col gap-6 border-b border-border pb-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-3xl space-y-4">
            <div className="space-y-3">
              <ActionLink
                href={APP_ROUTES.accounts}
                variant="subtle"
                size="compact"
                iconStart={
                  <ArrowLeft
                    aria-hidden="true"
                    className="h-4 w-4 transition-transform duration-200 ease-out group-hover:-translate-x-0.5"
                  />
                }
              >
                Retour aux comptes
              </ActionLink>
              <div className="space-y-2">
                <CardLabel size="md">
                  {PORTFOLIO_ACCOUNT_KIND_LABELS[account.kind]}
                </CardLabel>
                <h1 className="text-balance text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                  {account.name}
                </h1>
                <AccountHeaderMetadata
                  institution={account.institution}
                  openedAt={account.openedAt}
                />
              </div>
            </div>
            <p className="max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base">
              {getAccountDetailDescription(account.kind)}
            </p>
          </div>

          {account.isArchived ? (
            <div className="flex flex-col items-start gap-3 sm:items-end">
              <div className="flex flex-col items-start gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
                <RestorePortfolioAccountButton accountId={account.id} />
                <DeletePortfolioAccountButton
                  accountId={account.id}
                  accountName={account.name}
                  hasLinkedData={accountDeletionBlocked}
                  redirectToArchivedAccounts
                  showLinkedDataWarning={false}
                />
              </div>
              {accountDeletionBlocked ? (
                <DeletePortfolioAccountLinkedDataWarning className="max-w-md" />
              ) : null}
            </div>
          ) : (
            <div className="flex flex-col items-start gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
              <EditPortfolioAccountDialog
                account={account}
                hasLinkedData={accountHasLinkedData}
              />
              <ArchivePortfolioAccountButton accountId={account.id} />
            </div>
          )}
        </header>

        {account.isArchived ? (
          <StatusAlert
            variant="warning"
            title="Compte archivé"
            description="Ce compte est conservé en lecture seule. Restaurez-le pour reprendre les ajouts, modifications et suppressions."
            className="rounded-xl"
          />
        ) : null}

        <AccountSummaryCards
          account={account}
          accountCashBalance={accountCashBalance}
          accountTaxEstimate={accountTaxEstimate}
          accountUnrealizedGainLoss={accountUnrealizedGainLoss}
          accountUnrealizedGainTaxEstimate={accountUnrealizedGainTaxEstimate}
          estimatedAt={estimatedAt}
          latestAccountValuation={latestAccountValuation}
          taxLots={taxLots}
        />

        <AccountDetailContent
          accountId={account.id}
          accountKind={account.kind}
          accountValuationTimeline={accountValuationTimeline}
          annualPerformanceRows={annualPerformanceRows}
          currency={account.currency}
          hasAnyTransactions={transactions.length > 0}
          hasAnyValuationSnapshots={valuationSnapshots.length > 0}
          latestPositionValuations={latestPositionValuations}
          positionMetrics={positionMetrics}
          positions={positions}
          transactionKindOptions={transactionKindOptions}
          fiscalCard={
            <AccountFiscalCard
              account={account}
              importBatches={taxImportBatches}
              positions={positionShells}
              readOnly={account.isArchived}
              taxLots={taxLots}
            />
          }
          transactionHistory={{
            currentPage: transactionPage.currentPage,
            filters: accountHistoryQuery.transactions.filters,
            pageCount: transactionPage.pageCount,
            totalCount: transactionPage.totalCount,
            transactions: transactionPage.items,
          }}
          valuationCoverageByDate={valuationCoverageByDate}
          valuationHistory={{
            currentPage: valuationSnapshotGroupPage.currentPage,
            filters: accountHistoryQuery.valuations.filters,
            pageCount: valuationSnapshotGroupPage.pageCount,
            totalCount: valuationSnapshotGroupPage.totalCount,
            valuationSnapshots: valuationSnapshotGroupPage.items,
          }}
          valuationPositionOptions={valuationPositionOptions}
          readOnly={account.isArchived}
        />
      </AppPage>
    </AppShell>
  );
}

function AccountHeaderMetadata({
  institution,
  openedAt,
}: {
  institution: string | null;
  openedAt: Date;
}) {
  return (
    <dl className="flex flex-wrap gap-2 pt-1 text-xs">
      <AccountHeaderMetadataItem
        icon={<Building2 aria-hidden="true" className="h-3.5 w-3.5" />}
        label="Établissement"
        value={institution ?? 'Non renseigné'}
      />
      <AccountHeaderMetadataItem
        icon={<CalendarDays aria-hidden="true" className="h-3.5 w-3.5" />}
        label="Date d’ouverture"
        value={formatDate(openedAt)}
      />
    </dl>
  );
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
  transactions: readonly PortfolioTransactionSummary[],
): AccountHistoryFilterOption[] {
  const optionsByKind = new Map<string, AccountHistoryFilterOption>();

  for (const transaction of transactions) {
    if (optionsByKind.has(transaction.kind)) {
      continue;
    }

    optionsByKind.set(transaction.kind, {
      label: getPortfolioTransactionKindDisplayLabel(
        transaction.kind,
        transaction.assetType,
        accountKind,
      ),
      value: transaction.kind,
    });
  }

  return Array.from(optionsByKind.values());
}

function getValuationPositionFilterOptions(
  snapshots: readonly PortfolioValuationSnapshotSummary[],
): AccountHistoryFilterOption[] {
  const optionsByPosition = new Map<string, AccountHistoryFilterOption>();

  for (const snapshot of snapshots) {
    if (optionsByPosition.has(snapshot.portfolioPositionId)) {
      continue;
    }

    optionsByPosition.set(snapshot.portfolioPositionId, {
      label: snapshot.positionSymbol
        ? `${snapshot.positionLabel} · ${snapshot.positionSymbol}`
        : snapshot.positionLabel,
      value: snapshot.portfolioPositionId,
    });
  }

  return Array.from(optionsByPosition.values());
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

function AccountHeaderMetadataItem({
  icon,
  label,
  value,
}: {
  icon: ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-border bg-muted/40 px-3 py-1.5">
      <span className="text-muted-foreground">{icon}</span>
      <dt className="font-medium text-app-text-subtle">{label}</dt>
      <dd className="text-zinc-100">{value}</dd>
    </div>
  );
}
