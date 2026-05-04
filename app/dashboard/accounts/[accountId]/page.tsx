import { ArrowLeft } from 'lucide-react';
import { notFound, redirect } from 'next/navigation';

import { AppPage } from '@/components/app/app-page';
import { AppShell } from '@/components/app/app-shell';
import { ActionLink } from '@/components/ui/action';
import { CardLabel } from '@/components/ui/card-label';
import { getAuthenticatedAppUser } from '@/lib/auth/app-shell-runtime';
import { getCurrentProfile } from '@/lib/auth/profile-runtime';
import { PORTFOLIO_ACCOUNT_KIND_LABELS } from '@/lib/constants/portfolio';
import { APP_ROUTES } from '@/lib/constants/routes';
import { findPrismaPortfolioAccountByIdForProfile } from '@/lib/portfolio/portfolio-account-repository';
import { listPrismaPortfolioPositionsByAccountId } from '@/lib/portfolio/portfolio-position-repository';
import { listPrismaPortfolioTransactionsByAccountId } from '@/lib/portfolio/portfolio-transaction-repository';
import {
  calculatePortfolioAccountCashBalance,
  calculatePortfolioPositionHoldings,
} from '@/lib/portfolio/portfolio-transactions';
import { listPrismaPortfolioValuationSnapshotsByAccountId } from '@/lib/portfolio/portfolio-valuation-repository';
import {
  calculateLatestPortfolioPositionValuations,
  calculatePortfolioAccountValuationTimeline,
} from '@/lib/portfolio/portfolio-valuations';

import { ArchivePortfolioAccountButton } from '../archive-portfolio-account-button';
import { EditPortfolioAccountDialog } from '../edit-portfolio-account-dialog';
import { getAccountDetailDescription } from './account-detail-formatters';
import { AccountDetailTabs } from './account-detail-tabs';
import { AccountSummaryCards } from './account-summary-cards';
import { PositionsSection } from './positions-section';
import { TransactionsSection } from './transactions-section';
import { ValuationHistorySection } from './valuations-section';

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

  const account = await findPrismaPortfolioAccountByIdForProfile(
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
  const positions = calculatePortfolioPositionHoldings(
    account.kind,
    positionShells,
    transactions,
  );
  const latestPositionValuations = calculateLatestPortfolioPositionValuations(
    positionShells,
    valuationSnapshots,
  );
  const accountValuationTimeline = calculatePortfolioAccountValuationTimeline(
    transactions,
    valuationSnapshots,
  );
  const latestAccountValuation = accountValuationTimeline[0] ?? null;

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

          <div className="flex flex-col items-start gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
            <EditPortfolioAccountDialog account={account} />
            <ArchivePortfolioAccountButton accountId={account.id} />
          </div>
        </header>

        <AccountSummaryCards
          account={account}
          accountCashBalance={accountCashBalance}
          latestAccountValuation={latestAccountValuation}
        />

        <AccountDetailTabs
          positions={
            <PositionsSection
              accountId={account.id}
              accountKind={account.kind}
              currency={account.currency}
              latestPositionValuations={latestPositionValuations}
              positions={positions}
              positionShells={positionShells}
            />
          }
          transactions={
            <TransactionsSection
              accountId={account.id}
              accountKind={account.kind}
              positionShells={positionShells}
              transactions={transactions}
            />
          }
          valuations={
            <ValuationHistorySection
              accountId={account.id}
              currency={account.currency}
              positions={positionShells}
              valuationSnapshots={valuationSnapshots}
            />
          }
        />
      </AppPage>
    </AppShell>
  );
}
