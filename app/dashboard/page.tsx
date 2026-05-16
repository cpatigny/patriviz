import { redirect } from 'next/navigation';

import { AppPage } from '@/components/app/app-page';
import { AppShell } from '@/components/app/app-shell';
import { AnnualPerformanceSection } from '@/components/portfolio/annual-performance-section';
import { ActionArrowLink } from '@/components/ui/action';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { getAuthenticatedAppUser } from '@/lib/auth/app-shell-runtime';
import { getCurrentProfile } from '@/lib/auth/profile-runtime';
import { DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY } from '@/lib/constants/portfolio';
import { APP_ROUTES } from '@/lib/constants/routes';

import { AccountAllocationCard } from './_components/account-allocation-card';
import { AccountTypeAllocationCard } from './_components/account-type-allocation-card';
import { AssetTypeAllocationCard } from './_components/asset-type-allocation-card';
import {
  AfterTaxWealthCard,
  CashBalanceCard,
  CurrentWealthCard,
} from './_components/current-wealth-card';
import { DashboardKpiDetailsCard } from './_components/dashboard-kpi-details-card';
import { IncomeAndFeesCard } from './_components/income-and-fees-card';
import { InvestmentValueChart } from './_components/investment-value-chart';
import { NetCashContributionsCard } from './_components/net-cash-contributions-card';
import { UnrealizedGainLossCard } from './_components/unrealized-gain-loss-card';
import { WealthEvolutionChart } from './_components/wealth-evolution-chart';
import { loadDashboardServerData } from './_services/dashboard-server-data';

export default async function DashboardPage() {
  const [user, currentProfile] = await Promise.all([
    getAuthenticatedAppUser(),
    getCurrentProfile(),
  ]);

  if (!currentProfile) {
    redirect(APP_ROUTES.home);
  }

  const dashboardData = await loadDashboardServerData(currentProfile.profile);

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
              Ajoutez vos comptes, puis renseignez positions, supports,
              liquidités et soldes pour suivre leur évolution au même endroit.
            </p>
          </div>
        </header>

        <section className="grid overflow-hidden rounded-[1.5rem] border border-border bg-card md:grid-cols-2 xl:grid-cols-4 [&>*]:border-border/70 [&>*:nth-child(n+2)]:border-t md:[&>*:nth-child(2)]:border-t-0 md:[&>*:nth-child(2n)]:border-l xl:[&>*:nth-child(n+2)]:border-t-0 xl:[&>*:nth-child(n+2)]:border-l">
          <CurrentWealthCard
            currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
            currentWealth={dashboardData.currentWealth}
            presentation="strip"
          />
          <AfterTaxWealthCard
            currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
            currentWealth={dashboardData.currentWealth}
            estimatedAt={dashboardData.estimatedAt}
            presentation="strip"
            taxEstimateSummary={dashboardData.taxEstimateSummary}
          />
          <UnrealizedGainLossCard
            breakdownRows={dashboardData.unrealizedGainLossBreakdown}
            currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
            estimatedAt={dashboardData.estimatedAt}
            presentation="strip"
            taxEstimateSummary={dashboardData.unrealizedGainTaxEstimateSummary}
            unrealizedGainLoss={dashboardData.unrealizedGainLoss}
          />
          <CashBalanceCard
            currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
            currentWealth={dashboardData.currentWealth}
            presentation="strip"
          />
        </section>

        <DashboardKpiDetailsCard
          cashBalanceBreakdown={dashboardData.cashBalanceBreakdown}
          currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
          currentWealth={dashboardData.currentWealth}
          estimatedAt={dashboardData.estimatedAt}
          taxEstimateSummary={dashboardData.taxEstimateSummary}
          unrealizedGainLoss={dashboardData.unrealizedGainLoss}
          unrealizedGainLossBreakdown={
            dashboardData.unrealizedGainLossBreakdown
          }
          unrealizedGainTaxEstimateSummary={
            dashboardData.unrealizedGainTaxEstimateSummary
          }
        />

        <section className="grid items-stretch gap-4 lg:grid-cols-2">
          <IncomeAndFeesCard
            breakdownRows={dashboardData.incomeBreakdown}
            currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
            incomeAndFees={dashboardData.incomeAndFees}
          />
          <NetCashContributionsCard
            breakdownRows={dashboardData.netCashContributionBreakdown}
            currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
            netCashContributions={dashboardData.netCashContributions}
          />
        </section>

        <WealthEvolutionChart
          currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
          timeline={dashboardData.wealthTimeline}
        />
        <InvestmentValueChart
          currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
          timeline={dashboardData.investmentValueTimeline}
        />
        <AnnualPerformanceSection
          currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
          rows={dashboardData.annualPerformanceRows}
          scope="portfolio"
        />

        <section className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <AccountAllocationCard
            currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
            timeline={dashboardData.wealthTimeline}
          />
          <AccountTypeAllocationCard
            currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
            timeline={dashboardData.wealthTimeline}
          />
          <AssetTypeAllocationCard
            currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
            positions={dashboardData.positions}
            valuationSnapshots={dashboardData.valuationSnapshots}
          />
          <Card className="px-6 py-6">
            <div className="space-y-4">
              <div className="space-y-2">
                <CardLabel>Comptes</CardLabel>
                <CardTitle size="lg">Comptes suivis</CardTitle>
                <CardDescription>
                  Consultez vos comptes actifs et archivés, puis gérez les
                  opérations, valorisations et soldes qui alimentent les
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
