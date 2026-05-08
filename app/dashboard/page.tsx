import { redirect } from 'next/navigation';

import { AppPage } from '@/components/app/app-page';
import { AppShell } from '@/components/app/app-shell';
import { ActionArrowLink } from '@/components/ui/action';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { getAuthenticatedAppUser } from '@/lib/auth/app-shell-runtime';
import { getCurrentProfile } from '@/lib/auth/profile-runtime';
import { DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY } from '@/lib/constants/portfolio';
import { APP_ROUTES } from '@/lib/constants/routes';
import { listPrismaActivePortfolioAccountsByProfileId } from '@/lib/portfolio/portfolio-account-repository';
import { calculatePortfolioUnrealizedGainLoss } from '@/lib/portfolio/portfolio-performance';
import {
  listPrismaPortfolioPositionsByProfileId,
  type PortfolioPositionSummaryWithAccountId,
} from '@/lib/portfolio/portfolio-position-repository';
import {
  listPrismaPortfolioTransactionsByProfileId,
  type PortfolioTransactionSummaryWithAccountId,
} from '@/lib/portfolio/portfolio-transaction-repository';
import {
  listPrismaPortfolioValuationSnapshotsByProfileId,
  type PortfolioValuationSnapshotSummaryWithAccountId,
} from '@/lib/portfolio/portfolio-valuation-repository';
import {
  calculatePortfolioIncomeAndFees,
  calculatePortfolioNetCashContributions,
} from '@/lib/portfolio/portfolio-transactions';
import {
  calculateCurrentPortfolioWealthValue,
  calculatePortfolioAccountValuationTimeline,
  calculatePortfolioWealthValuationTimeline,
} from '@/lib/portfolio/portfolio-valuations';

import { AccountAllocationCard } from './account-allocation-card';
import { CurrentWealthCard } from './current-wealth-card';
import { IncomeAndFeesCard } from './income-and-fees-card';
import { NetCashContributionsCard } from './net-cash-contributions-card';
import { UnrealizedGainLossCard } from './unrealized-gain-loss-card';
import { WealthEvolutionChart } from './wealth-evolution-chart';

export default async function DashboardPage() {
  const [user, currentProfile] = await Promise.all([
    getAuthenticatedAppUser(),
    getCurrentProfile(),
  ]);

  if (!currentProfile) {
    redirect(APP_ROUTES.home);
  }

  const [accounts, allPositions, allTransactions, allValuationSnapshots] =
    await Promise.all([
      listPrismaActivePortfolioAccountsByProfileId(currentProfile.profile.id),
      listPrismaPortfolioPositionsByProfileId(currentProfile.profile.id),
      listPrismaPortfolioTransactionsByProfileId(currentProfile.profile.id),
      listPrismaPortfolioValuationSnapshotsByProfileId(
        currentProfile.profile.id,
      ),
    ]);
  const positionsByAccountId = groupByAccountId(allPositions);
  const transactionsByAccountId = groupByAccountId(allTransactions);
  const valuationSnapshotsByAccountId = groupByAccountId(allValuationSnapshots);
  const accountAnalytics = accounts.map((account) => {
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
      positions,
      timeline: calculatePortfolioAccountValuationTimeline(
        transactions,
        valuationSnapshots,
        positions,
      ),
      transactions,
      valuationSnapshots,
    };
  });
  const wealthTimeline = calculatePortfolioWealthValuationTimeline(
    accountAnalytics.map((account) => ({
      accountId: account.accountId,
      accountKind: account.accountKind,
      accountName: account.accountName,
      timeline: account.timeline,
    })),
  );
  const transactions = accountAnalytics.flatMap(
    (account) => account.transactions,
  );
  const netCashContributions =
    calculatePortfolioNetCashContributions(transactions);
  const incomeAndFees = calculatePortfolioIncomeAndFees(transactions);
  const currentWealth = calculateCurrentPortfolioWealthValue(wealthTimeline);
  const unrealizedGainLoss = calculatePortfolioUnrealizedGainLoss(
    accountAnalytics.map((account) => ({
      accountName: account.accountName,
      accountKind: account.accountKind,
      positions: account.positions,
      transactions: account.transactions,
      valuationSnapshots: account.valuationSnapshots,
    })),
  );

  return (
    <AppShell user={user}>
      <AppPage className="gap-4 lg:gap-4">
        <header className="border-b border-border pb-6">
          <div className="max-w-3xl space-y-4">
            <div className="space-y-2">
              <p className="text-accent text-xs font-semibold uppercase tracking-[0.18em]">
                Vue d’ensemble
              </p>
              <h1 className="text-balance text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                Votre patrimoine
              </h1>
            </div>
            <p className="max-w-2xl text-sm leading-7 text-zinc-400 sm:text-base">
              Ajoutez vos comptes d’investissement, puis renseignez vos
              positions et valorisations pour suivre leur évolution au même
              endroit.
            </p>
          </div>
        </header>

        <section className="grid items-stretch gap-4 md:grid-cols-2">
          <CurrentWealthCard
            currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
            currentWealth={currentWealth}
          />
          <NetCashContributionsCard
            currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
            netCashContributions={netCashContributions}
          />
          <IncomeAndFeesCard
            currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
            incomeAndFees={incomeAndFees}
          />
          <UnrealizedGainLossCard
            currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
            unrealizedGainLoss={unrealizedGainLoss}
          />
        </section>

        <WealthEvolutionChart
          currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
          timeline={wealthTimeline}
        />

        <section className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <AccountAllocationCard
            currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
            timeline={wealthTimeline}
          />
          <Card className="px-6 py-6">
            <div className="space-y-4">
              <div className="space-y-2">
                <CardLabel>Comptes</CardLabel>
                <CardTitle size="lg">Comptes d’investissement</CardTitle>
                <CardDescription>
                  Consultez vos comptes actifs et archivés, puis gérez les
                  positions, opérations et valorisations qui alimentent les
                  graphiques.
                </CardDescription>
              </div>
              <ActionArrowLink href={APP_ROUTES.accounts}>
                Voir les comptes
              </ActionArrowLink>
            </div>
          </Card>
        </section>
      </AppPage>
    </AppShell>
  );
}

type AccountScopedDashboardRow =
  | PortfolioPositionSummaryWithAccountId
  | PortfolioTransactionSummaryWithAccountId
  | PortfolioValuationSnapshotSummaryWithAccountId;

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
  snapshots: readonly PortfolioValuationSnapshotSummaryWithAccountId[],
  activePositionIds: ReadonlySet<string>,
) {
  return snapshots.filter((snapshot) =>
    activePositionIds.has(snapshot.portfolioPositionId),
  );
}
