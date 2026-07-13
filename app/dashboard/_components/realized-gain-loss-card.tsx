/**
 * @fileoverview Realized gain/loss metric for the dashboard activity section.
 */

import { RealizedGainLossCard as PortfolioRealizedGainLossCard } from '@/components/portfolio/realized-gain-loss-card';
import { AccountMetricBreakdown } from './account-metric-breakdown';
import type { DashboardActivityServerData } from '../_services/dashboard-server-data';

type RealizedGainLossCardProps = {
  currency: string;
  realizedGainLoss: DashboardActivityServerData['realizedGainLoss'];
  realizedGainLossBreakdown: DashboardActivityServerData['realizedGainLossBreakdown'];
};

/**
 * Renders realized gains and losses from sell-like portfolio activity.
 *
 * @param props Realized gain/loss summary and account breakdown rows.
 * @returns Dashboard card, or null when no realized activity exists.
 */
export function RealizedGainLossCard({
  currency,
  realizedGainLoss,
  realizedGainLossBreakdown,
}: RealizedGainLossCardProps) {
  return (
    <PortfolioRealizedGainLossCard
      breakdown={
        <AccountMetricBreakdown
          currency={currency}
          rows={realizedGainLossBreakdown}
          title="Détail par compte"
        />
      }
      currency={currency}
      summary={realizedGainLoss}
      title="Plus-values réalisées"
    />
  );
}
