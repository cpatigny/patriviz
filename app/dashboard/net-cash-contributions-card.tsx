/**
 * @fileoverview Net cash contribution metric for the dashboard.
 */

import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { formatMoneyCurrency } from '@/lib/formatters/money';
import {
  AccountMetricBreakdown,
  type DashboardAccountMetricBreakdownRow,
} from './account-metric-breakdown';

type NetCashContributionsCardProps = {
  breakdownRows: readonly DashboardAccountMetricBreakdownRow[];
  currency: string;
  netCashContributions: string;
};

/**
 * Shows deposits minus withdrawals across the user's active accounts.
 *
 * @param breakdownRows Account-level rows explaining the metric total.
 * @param currency Currency used by portfolio transactions.
 * @param netCashContributions Deposits minus withdrawals as a money string.
 * @returns A dashboard metric card for net cash contributions.
 */
export function NetCashContributionsCard({
  breakdownRows,
  currency,
  netCashContributions,
}: NetCashContributionsCardProps) {
  return (
    <Card className="h-full px-6 py-6">
      <div className="space-y-3">
        <div className="space-y-2">
          <CardLabel>Apports nets</CardLabel>
          <CardTitle size="xl" className="font-mono tabular-nums">
            {formatMoneyCurrency(netCashContributions, currency)}
          </CardTitle>
        </div>
        <CardDescription>
          Versements moins retraits saisis sur vos comptes actifs, épargne
          bancaire incluse. Les revenus et frais restent affichés séparément.
        </CardDescription>
        <AccountMetricBreakdown
          currency={currency}
          rows={breakdownRows}
          title="Détail par compte"
        />
      </div>
    </Card>
  );
}
