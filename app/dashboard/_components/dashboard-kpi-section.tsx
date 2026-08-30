/**
 * @fileoverview First-viewport dashboard KPI section streamed independently
 * from lower-priority dashboard data.
 */

import { DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY } from '@/lib/constants/portfolio';
import type { ProfileSummary } from '@/lib/auth/profile';

import {
  AfterTaxWealthCard,
  CashBalanceCard,
  CurrentWealthCard,
} from './current-wealth-card';
import { DashboardKpiDetailsCard } from './dashboard-kpi-details-card';
import { UnrealizedGainLossCard } from './unrealized-gain-loss-card';
import {
  loadDashboardKpiServerData,
  type DashboardKpiServerData,
} from '../_services/dashboard-server-data';

type DashboardKpiSectionViewProps = {
  data: DashboardKpiServerData;
  showDetails?: boolean;
  showSupportingStatus?: boolean;
};

/**
 * Loads and renders the highest-priority dashboard KPI cards.
 *
 * @param props Authenticated profile used to scope dashboard data.
 * @returns KPI strip and KPI detail card.
 */
export async function DashboardKpiSection({
  profile,
  showDetails = true,
}: {
  profile: ProfileSummary;
  showDetails?: boolean;
}) {
  const dashboardData = await loadDashboardKpiServerData(profile);

  return (
    <DashboardKpiSectionView data={dashboardData} showDetails={showDetails} />
  );
}

/**
 * Renders the highest-priority dashboard KPI cards from loaded data.
 *
 * @param data Current wealth, tax, cash, and unrealized gain KPI props.
 * @returns KPI strip and KPI detail card.
 */
export function DashboardKpiSectionView({
  data: dashboardData,
  showDetails = true,
  showSupportingStatus = false,
}: DashboardKpiSectionViewProps) {
  return (
    <>
      <section className="grid grid-cols-1 overflow-hidden rounded-[1.5rem] border border-border bg-card shadow-[0_0.75rem_2.5rem_rgb(15_23_42/0.07)] sm:grid-cols-2 xl:grid-cols-4 dark:shadow-none [&>*]:border-border/70 [&>*:nth-child(n+2)]:border-t sm:[&>*:nth-child(2)]:border-t-0 sm:[&>*:nth-child(2n)]:border-l xl:[&>*:nth-child(n+2)]:border-t-0 xl:[&>*:nth-child(n+2)]:border-l">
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
          showSupportingStatus={showSupportingStatus}
          taxEstimateSummary={dashboardData.taxEstimateSummary}
        />
        <CashBalanceCard
          currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
          currentWealth={dashboardData.currentWealth}
          presentation="strip"
        />
        <UnrealizedGainLossCard
          breakdownRows={dashboardData.unrealizedGainLossBreakdown}
          currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
          estimatedAt={dashboardData.estimatedAt}
          presentation="strip"
          taxEstimateSummary={dashboardData.unrealizedGainTaxEstimateSummary}
          unrealizedGainLoss={dashboardData.unrealizedGainLoss}
        />
      </section>

      {showDetails ? (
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
      ) : null}
    </>
  );
}
