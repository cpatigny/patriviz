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
import { findPrismaPortfolioAccountByIdForProfileIncludingArchived } from '@/lib/portfolio/portfolio-account-repository';
import { listPrismaPortfolioPositionsByAccountId } from '@/lib/portfolio/portfolio-position-repository';
import { listPrismaPortfolioTransactionsByAccountId } from '@/lib/portfolio/portfolio-transaction-repository';
import { calculatePortfolioAccountCashBalance } from '@/lib/portfolio/portfolio-transactions';
import { listPrismaPortfolioValuationSnapshotsByAccountId } from '@/lib/portfolio/portfolio-valuation-repository';
import { calculatePortfolioAccountValuationTimeline } from '@/lib/portfolio/portfolio-valuations';

import { ArchivePortfolioAccountButton } from '../archive-portfolio-account-button';
import { DeletePortfolioAccountButton } from '../delete-portfolio-account-button';
import { EditPortfolioAccountDialog } from '../edit-portfolio-account-dialog';
import { RestorePortfolioAccountButton } from '../restore-portfolio-account-button';
import { AccountDetailContent } from './account-detail-content';
import { getAccountDetailDescription } from './account-detail-formatters';
import { AccountSummaryCards } from './account-summary-cards';

type DashboardAccountDetailPageProps = {
  params: Promise<{
    accountId: string;
  }>;
};

/**
 * Account detail page showing the account summary and tabbed account data.
 */
export default async function DashboardAccountDetailPage({
  params,
}: DashboardAccountDetailPageProps) {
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

  const [positionShells, transactions, valuationSnapshots] = await Promise.all([
    listPrismaPortfolioPositionsByAccountId(account.id),
    listPrismaPortfolioTransactionsByAccountId(account.id),
    listPrismaPortfolioValuationSnapshotsByAccountId(account.id),
  ]);
  const accountCashBalance = calculatePortfolioAccountCashBalance(transactions);
  const accountValuationTimeline = calculatePortfolioAccountValuationTimeline(
    transactions,
    valuationSnapshots,
  );
  const latestAccountValuation = accountValuationTimeline[0] ?? null;
  const accountHasLinkedData =
    positionShells.length > 0 ||
    transactions.length > 0 ||
    valuationSnapshots.length > 0;

  return (
    <AppShell user={user}>
      <AppPage>
        <header className="flex flex-col gap-6 border-b border-border pb-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-3xl space-y-4">
            <div className="space-y-3">
              <ActionLink
                href={APP_ROUTES.dashboardAccounts}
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
            <div className="flex flex-col items-start gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
              <RestorePortfolioAccountButton accountId={account.id} />
              <DeletePortfolioAccountButton
                accountId={account.id}
                accountName={account.name}
                hasLinkedData={accountHasLinkedData}
                redirectToArchivedAccounts
              />
            </div>
          ) : (
            <div className="flex flex-col items-start gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
              <EditPortfolioAccountDialog account={account} />
              <ArchivePortfolioAccountButton accountId={account.id} />
            </div>
          )}
        </header>

        {account.isArchived ? (
          <StatusAlert
            variant="notice"
            title="Compte archivé"
            description="Ce compte est conservé en lecture seule. Restaurez-le pour reprendre les ajouts, modifications et suppressions."
            className="rounded-xl"
          />
        ) : null}

        <AccountSummaryCards
          account={account}
          accountCashBalance={accountCashBalance}
          latestAccountValuation={latestAccountValuation}
        />

        <AccountDetailContent
          key={getAccountDetailContentVersion(
            positionShells,
            transactions,
            valuationSnapshots,
          )}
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

function getAccountDetailContentVersion(
  positions: Array<{ id: string; updatedAt: Date }>,
  transactions: Array<{ id: string; updatedAt: Date }>,
  valuationSnapshots: Array<{ id: string; updatedAt: Date }>,
) {
  return [
    getCollectionVersion(positions),
    getCollectionVersion(transactions),
    getCollectionVersion(valuationSnapshots),
  ].join('|');
}

function getCollectionVersion(items: Array<{ id: string; updatedAt: Date }>) {
  return items
    .map((item) => `${item.id}:${item.updatedAt.toISOString()}`)
    .join(',');
}
