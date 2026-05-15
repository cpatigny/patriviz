/**
 * @fileoverview Estimated contribution-adjusted gain/loss dashboard metric.
 */

import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { formatMoneyCurrency } from '@/lib/formatters/money';
import type { PortfolioEstimatedGainLossSummary } from '@/lib/portfolio/portfolio-performance';
import { cn } from '@/lib/utils';
import { DashboardEmptyValue } from './dashboard-empty-value';

type EstimatedGainLossCardProps = {
  currency: string;
  estimatedGainLoss: PortfolioEstimatedGainLossSummary | null;
};

const ESTIMATED_GAIN_LOSS_RATE_FORMATTER = new Intl.NumberFormat('fr-FR', {
  maximumFractionDigits: 1,
  minimumFractionDigits: 0,
  signDisplay: 'exceptZero',
  style: 'percent',
});

/**
 * Shows the difference between current value and net cash contributions.
 *
 * @param currency Currency used by portfolio valuations.
 * @param estimatedGainLoss Estimated result derived from current value and
 * contributions.
 * @returns A dashboard metric card for estimated gain/loss.
 */
export function EstimatedGainLossCard({
  currency,
  estimatedGainLoss,
}: EstimatedGainLossCardProps) {
  if (!estimatedGainLoss) {
    return (
      <Card className="h-full px-6 py-6">
        <div className="space-y-3">
          <div className="space-y-2">
            <CardLabel>Résultat estimé</CardLabel>
            <CardTitle size="xl">
              <DashboardEmptyValue />
            </CardTitle>
          </div>
          <CardDescription>
            Ajoutez une valeur actuelle pour comparer votre patrimoine aux
            apports nets.
          </CardDescription>
        </div>
      </Card>
    );
  }

  const amount = Number(estimatedGainLoss.amount);
  const resultToneClassName =
    amount > 0
      ? 'text-emerald-300'
      : amount < 0
        ? 'text-red-300'
        : 'text-white';

  return (
    <Card className="h-full px-6 py-6">
      <div className="space-y-3">
        <div className="space-y-2">
          <CardLabel>Résultat estimé</CardLabel>
          <CardTitle
            size="xl"
            className={cn('font-mono tabular-nums', resultToneClassName)}
          >
            {formatMoneyCurrency(estimatedGainLoss.amount, currency)}
          </CardTitle>
        </div>
        <CardDescription>
          Écart entre la valeur actuelle et les apports nets.
          {estimatedGainLoss.rate == null
            ? null
            : ` ${formatEstimatedGainLossRate(estimatedGainLoss.rate)} des apports nets.`}
        </CardDescription>
      </div>
    </Card>
  );
}

function formatEstimatedGainLossRate(rate: number) {
  return ESTIMATED_GAIN_LOSS_RATE_FORMATTER.format(rate);
}
