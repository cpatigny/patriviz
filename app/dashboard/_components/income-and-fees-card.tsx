/**
 * @fileoverview Position income and paid fee metric for the dashboard.
 */

import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { ResponsiveHelp } from '@/components/ui/help';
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

const INCOME_AND_FEES_HELP = {
  coupons:
    'Revenus d’obligations saisis dans l’historique. Ils correspondent aux intérêts versés par l’émetteur.',
  distributions:
    'Revenus de SCPI, fonds ou supports qui ne sont pas des dividendes d’actions.',
  dividends:
    'Revenus d’actions, ETF ou fonds saisis comme dividendes dans l’historique.',
  fees: 'Frais saisis sur les opérations. Les frais internes aux fonds ou supports ne sont inclus que s’ils sont renseignés dans l’historique.',
  otherIncome:
    'Intérêts et autres revenus saisis dans l’historique quand ils ne relèvent pas d’un dividende, coupon ou distribution.',
} as const;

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
          <CardTitle size="xl" className="font-mono tabular-nums">
            {formatMoneyCurrency(incomeAndFees.incomeTotal, currency)}
          </CardTitle>
        </div>
        <dl className="grid gap-2 text-sm">
          <IncomeAndFeesRow
            helpDescription={INCOME_AND_FEES_HELP.dividends}
            label="Dividendes"
            value={formatMoneyCurrency(incomeAndFees.dividendsTotal, currency)}
          />
          <IncomeAndFeesRow
            helpDescription={INCOME_AND_FEES_HELP.coupons}
            label="Coupons"
            value={formatMoneyCurrency(incomeAndFees.couponsTotal, currency)}
          />
          <IncomeAndFeesRow
            helpDescription={INCOME_AND_FEES_HELP.distributions}
            label="Distributions"
            value={formatMoneyCurrency(
              incomeAndFees.distributionsTotal,
              currency,
            )}
          />
          <IncomeAndFeesRow
            helpDescription={INCOME_AND_FEES_HELP.otherIncome}
            label="Intérêts et autres revenus"
            value={formatMoneyCurrency(
              incomeAndFees.otherIncomeTotal,
              currency,
            )}
          />
          <IncomeAndFeesRow
            helpDescription={INCOME_AND_FEES_HELP.fees}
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

function IncomeAndFeesRow({
  helpDescription,
  label,
  value,
}: {
  helpDescription: string;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className="inline-flex items-center gap-1.5 text-muted-foreground">
        <span>{label}</span>
        <ResponsiveHelp description={helpDescription} label={label} />
      </dt>
      <dd className="font-mono text-xs font-medium tabular-nums text-white">
        {value}
      </dd>
    </div>
  );
}
