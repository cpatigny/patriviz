/**
 * @fileoverview Position income and paid fee metric for the dashboard.
 */

import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { formatMoneyCurrency } from '@/lib/formatters/money';
import type { PortfolioIncomeAndFeesSummary } from '@/lib/portfolio/portfolio-transactions';
import {
  AccountMetricBreakdown,
  type DashboardAccountMetricBreakdownRow,
} from './account-metric-breakdown';

type IncomeAndFeesCardProps = {
  breakdownRows: readonly DashboardAccountMetricBreakdownRow[];
  currency: string;
  incomeAndFees: PortfolioIncomeAndFeesSummary;
};

/**
 * Shows position income and fees paid across the user's active accounts.
 *
 * @param breakdownRows Account-level income rows explaining the metric total.
 * @param currency Currency used by portfolio transactions.
 * @param incomeAndFees Income and fee totals derived from transaction history.
 * @returns A dashboard metric card for income and fees.
 */
export function IncomeAndFeesCard({
  breakdownRows,
  currency,
  incomeAndFees,
}: IncomeAndFeesCardProps) {
  return (
    <Card className="h-full px-6 py-6">
      <div className="space-y-4">
        <div className="space-y-2">
          <CardLabel>Revenus et frais</CardLabel>
          <CardTitle size="xl">
            {formatMoneyCurrency(incomeAndFees.incomeTotal, currency)}
          </CardTitle>
        </div>
        <dl className="grid gap-2 text-sm">
          <IncomeAndFeesRow
            label="Dividendes"
            value={formatMoneyCurrency(incomeAndFees.dividendsTotal, currency)}
          />
          <IncomeAndFeesRow
            label="Coupons"
            value={formatMoneyCurrency(incomeAndFees.couponsTotal, currency)}
          />
          <IncomeAndFeesRow
            label="Distributions"
            value={formatMoneyCurrency(
              incomeAndFees.distributionsTotal,
              currency,
            )}
          />
          <IncomeAndFeesRow
            label="Intérêts et autres revenus"
            value={formatMoneyCurrency(
              incomeAndFees.otherIncomeTotal,
              currency,
            )}
          />
          <IncomeAndFeesRow
            label="Frais"
            value={formatMoneyCurrency(incomeAndFees.feesTotal, currency)}
          />
        </dl>
        <CardDescription>
          Revenus saisis dans l’historique (dividendes, coupons, distributions,
          intérêts) et frais payés.
        </CardDescription>
        <AccountMetricBreakdown
          currency={currency}
          rows={breakdownRows}
          title="Revenus par compte"
        />
      </div>
    </Card>
  );
}

function IncomeAndFeesRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-mono text-xs font-medium tabular-nums text-white">
        {value}
      </dd>
    </div>
  );
}
