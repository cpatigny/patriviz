import { ArrowLeft } from 'lucide-react';
import { notFound, redirect } from 'next/navigation';

import { AppPage } from '@/components/app/app-page';
import { AppShell } from '@/components/app/app-shell';
import { ActionLink } from '@/components/ui/action';
import { CardLabel } from '@/components/ui/card-label';
import { StatusAlert } from '@/components/ui/status-alert';
import { getAuthenticatedAppUser } from '@/lib/auth/app-shell-runtime';
import { getCurrentProfile } from '@/lib/auth/profile-runtime';
import { PORTFOLIO_ACCOUNT_KIND_LABELS } from '@/lib/constants/portfolio';
import { APP_ROUTES } from '@/lib/constants/routes';
import {
  countPrismaPortfolioAccountDeletionBlockingData,
  findPrismaPortfolioAccountByIdForProfileIncludingArchived,
} from '@/lib/portfolio/portfolio-account-repository';
import { calculatePortfolioUnrealizedGainLoss } from '@/lib/portfolio/portfolio-performance';
import { listPrismaPortfolioPositionsByAccountIdForProfile } from '@/lib/portfolio/portfolio-position-repository';
import { listPrismaPortfolioTransactionsByAccountIdForProfile } from '@/lib/portfolio/portfolio-transaction-repository';
import { calculatePortfolioAccountCashBalance } from '@/lib/portfolio/portfolio-transactions';
import {
  calculatePortfolioAccountTaxEstimate,
  calculatePortfolioUnrealizedGainTaxEstimate,
  createPortfolioTaxProfile,
} from '@/lib/portfolio/portfolio-tax-estimates';
import { listPrismaPortfolioTaxImportBatchesByAccountIdForProfile } from '@/lib/portfolio/portfolio-tax-import-repository';
import { listPrismaPortfolioTaxLotsByAccountIdForProfile } from '@/lib/portfolio/portfolio-tax-lot-repository';
import { listPrismaPortfolioValuationSnapshotsByAccountIdForProfile } from '@/lib/portfolio/portfolio-valuation-repository';
import { calculatePortfolioAccountValuationTimeline } from '@/lib/portfolio/portfolio-valuations';

import { ArchivePortfolioAccountButton } from '../archive-portfolio-account-button';
import {
  DeletePortfolioAccountButton,
  DeletePortfolioAccountLinkedDataWarning,
} from '../delete-portfolio-account-button';
import { EditPortfolioAccountDialog } from '../edit-portfolio-account-dialog';
import { RestorePortfolioAccountButton } from '../restore-portfolio-account-button';
import { AccountDetailContent } from './account-detail-content';
import { getAccountDetailDescription } from './account-detail-formatters';
import { AccountSummaryCards } from './account-summary-cards';
import { AccountTaxAssumptionsCard } from './account-tax-assumptions-card';
import { AccountTaxHistoryCard } from './account-tax-history-card';
import { AccountTaxImportCard } from './account-tax-import-card';

type AccountDetailPageProps = {
  params: Promise<{
    accountId: string;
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
}: AccountDetailPageProps) {
  const [{ accountId }, user, currentProfile] = await Promise.all([
    params,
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
    valuationSnapshots,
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
    listPrismaPortfolioValuationSnapshotsByAccountIdForProfile(
      currentProfile.profile.id,
      account.id,
    ),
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
  const latestAccountValuation = accountValuationTimeline[0] ?? null;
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
  const accountTaxEstimate = latestAccountValuation
    ? calculatePortfolioAccountTaxEstimate({
        accountKind: account.kind,
        accountId: account.id,
        accountName: account.name,
        estimatedAt,
        grossValue: latestAccountValuation.totalValue,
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
      })
    : null;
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

        <AccountTaxAssumptionsCard
          account={account}
          readOnly={account.isArchived}
        />

        <AccountTaxHistoryCard
          account={account}
          positions={positionShells}
          readOnly={account.isArchived}
          taxLots={taxLots}
        />

        <AccountTaxImportCard
          account={account}
          importBatches={taxImportBatches}
          readOnly={account.isArchived}
        />

        <AccountDetailContent
          accountId={account.id}
          accountKind={account.kind}
          currency={account.currency}
          initialPositionShells={positionShells}
          initialTransactions={transactions}
          initialValuationSnapshots={valuationSnapshots}
          readOnly={account.isArchived}
        />
      </AppPage>
    </AppShell>
  );
}
