import { ArrowLeft, Building2, CalendarDays } from 'lucide-react';
import { notFound, redirect } from 'next/navigation';
import { Suspense, type ReactNode } from 'react';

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
import { ArchivePortfolioAccountButton } from '../archive-portfolio-account-button';
import {
  DeletePortfolioAccountButton,
  DeletePortfolioAccountLinkedDataWarning,
} from '../delete-portfolio-account-button';
import { EditPortfolioAccountDialog } from '../edit-portfolio-account-dialog';
import { RestorePortfolioAccountButton } from '../restore-portfolio-account-button';
import { AccountDetailContent } from './_components/account-detail-content';
import { parseAccountHistoryQueryStates } from './_components/account-history-query';
import {
  formatDate,
  getAccountDetailDescription,
} from './_components/account-detail-formatters';
import { AccountSummaryCards } from './_components/account-summary-cards';
import {
  AccountFiscalCardFallback,
  AccountFiscalCardServer,
} from './_tax/account-fiscal-card-server';
import { loadAccountDetailServerData } from './_services/account-detail-server-data';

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

  const accountDetailDataPromise = loadAccountDetailServerData({
    account,
    accountHistoryQuery,
    profile: currentProfile.profile,
  });
  const accountDeletionBlockingDataCountPromise = account.isArchived
    ? countPrismaPortfolioAccountDeletionBlockingData(account.id, account.kind)
    : Promise.resolve(0);
  const [accountDetailData, accountDeletionBlockingDataCount] =
    await Promise.all([
      accountDetailDataPromise,
      accountDeletionBlockingDataCountPromise,
    ]);
  const accountHasLinkedData =
    accountDetailData.positionShells.length > 0 ||
    accountDetailData.hasAnyTransactions ||
    accountDetailData.hasAnyValuationSnapshots;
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
          accountCashBalance={accountDetailData.accountCashBalance}
          accountTaxEstimate={accountDetailData.accountTaxEstimate}
          accountUnrealizedGainLoss={
            accountDetailData.accountUnrealizedGainLoss
          }
          accountUnrealizedGainTaxEstimate={
            accountDetailData.accountUnrealizedGainTaxEstimate
          }
          estimatedAt={accountDetailData.estimatedAt}
          latestAccountValuation={accountDetailData.latestAccountValuation}
          taxLots={accountDetailData.taxLots}
        />

        <AccountDetailContent
          accountId={account.id}
          accountKind={account.kind}
          accountValuationTimeline={accountDetailData.accountValuationTimeline}
          annualPerformanceRows={accountDetailData.annualPerformanceRows}
          currency={account.currency}
          hasAnyTransactions={accountDetailData.hasAnyTransactions}
          hasAnyValuationSnapshots={accountDetailData.hasAnyValuationSnapshots}
          latestPositionValuations={accountDetailData.latestPositionValuations}
          positionMetrics={accountDetailData.positionMetrics}
          positions={accountDetailData.positions}
          transactionKindOptions={accountDetailData.transactionKindOptions}
          fiscalCard={
            <Suspense fallback={<AccountFiscalCardFallback />}>
              <AccountFiscalCardServer
                account={account}
                positions={accountDetailData.positionShells}
                profileId={currentProfile.profile.id}
                readOnly={account.isArchived}
                taxLots={accountDetailData.taxLots}
              />
            </Suspense>
          }
          transactionHistory={accountDetailData.transactionHistory}
          valuationCoverageByDate={accountDetailData.valuationCoverageByDate}
          valuationHistory={accountDetailData.valuationHistory}
          valuationPositionOptions={accountDetailData.valuationPositionOptions}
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
