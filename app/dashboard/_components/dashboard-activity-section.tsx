/**
 * @fileoverview Mid-priority dashboard activity section streamed after KPIs.
 */

import { DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY } from '@/lib/constants/portfolio';
import type { ProfileSummary } from '@/lib/auth/profile';
import { cn } from '@/lib/utils';

import { IncomeAndFeesCard } from './income-and-fees-card';
import { NetCashContributionsCard } from './net-cash-contributions-card';
import { RealizedGainLossCard } from './realized-gain-loss-card';
import { loadDashboardActivityServerData } from '../_services/dashboard-server-data';

/**
 * Loads and renders income/fees and net contribution cards.
 *
 * @param props Authenticated profile used to scope activity aggregates.
 * @returns Dashboard activity cards.
 */
export async function DashboardActivitySection({
  profile,
}: {
  profile: ProfileSummary;
}) {
  const dashboardData = await loadDashboardActivityServerData(profile);

  return <DashboardActivitySectionView data={dashboardData} />;
}

/**
 * Renders dashboard activity cards from loaded data.
 *
 * @param data Income, fees, realized gain/loss, and net contribution props.
 * @returns Dashboard activity cards.
 */
export function DashboardActivitySectionView({
  data: dashboardData,
}: {
  data: Awaited<ReturnType<typeof loadDashboardActivityServerData>>;
}) {
  const hasRealizedGainLoss =
    dashboardData.realizedGainLoss !== null &&
    (dashboardData.realizedGainLoss.transactionCount > 0 ||
      dashboardData.realizedGainLoss.excludedCount > 0);

  return (
    <section
      className={cn(
        'grid items-stretch gap-4',
        hasRealizedGainLoss ? 'lg:grid-cols-3' : 'lg:grid-cols-2',
      )}
    >
      <IncomeAndFeesCard
        breakdownRows={dashboardData.incomeBreakdown}
        currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
        incomeAndFees={dashboardData.incomeAndFees}
      />
      <RealizedGainLossCard
        currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
        realizedGainLoss={dashboardData.realizedGainLoss}
        realizedGainLossBreakdown={dashboardData.realizedGainLossBreakdown}
      />
      <NetCashContributionsCard
        breakdownRows={dashboardData.netCashContributionBreakdown}
        currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
        netCashContributions={dashboardData.netCashContributions}
      />
    </section>
  );
}
