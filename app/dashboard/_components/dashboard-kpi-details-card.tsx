'use client';

/**
 * @fileoverview Readable dashboard details for the compact top KPI block.
 */

import type { ReactNode } from 'react';

import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { formatMoneyCurrency } from '@/lib/formatters/money';
import type { PortfolioUnrealizedGainLossSummary } from '@/lib/portfolio/portfolio-performance';
import {
  centsToMoneyAmount,
  type PortfolioTaxEstimateSummary,
  type PortfolioUnrealizedGainTaxEstimateSummary,
} from '@/lib/portfolio/tax/estimates/portfolio-tax-estimates';
import type { PortfolioCurrentWealthValueSummary } from '@/lib/portfolio/portfolio-valuations';
import { cn } from '@/lib/utils';
import {
  AccountMetricBreakdown,
  type DashboardAccountMetricBreakdownRow,
} from './account-metric-breakdown';
import {
  CurrentWealthBreakdownDialog,
  CurrentWealthTaxDetailsTrigger,
  getCurrentWealthTaxDisplay,
} from './current-wealth-card';
import { DashboardEmptyValue } from './dashboard-empty-value';
import {
  UnrealizedGainLossAccountBreakdown,
  type DashboardUnrealizedGainLossBreakdownRow,
} from './unrealized-gain-loss-account-breakdown';
import { UnrealizedGainLossTaxSummary } from './unrealized-gain-loss-card';
import { TaxEstimateDisclaimer } from './tax-estimate-disclaimer';

type DashboardKpiDetailsCardProps = {
  cashBalanceBreakdown: readonly DashboardAccountMetricBreakdownRow[];
  currency: string;
  currentWealth: PortfolioCurrentWealthValueSummary | null;
  estimatedAt?: Date | undefined;
  taxEstimateSummary: PortfolioTaxEstimateSummary | null;
  unrealizedGainLoss: PortfolioUnrealizedGainLossSummary | null;
  unrealizedGainLossBreakdown: readonly DashboardUnrealizedGainLossBreakdownRow[];
  unrealizedGainTaxEstimateSummary:
    | PortfolioUnrealizedGainTaxEstimateSummary
    | null
    | undefined;
};

/**
 * Shows secondary details that support the compact top dashboard KPIs.
 *
 * @param props Dashboard values and estimate summaries used by the KPI block.
 * @returns A single detail card with visible secondary metrics and actions.
 */
export function DashboardKpiDetailsCard({
  cashBalanceBreakdown,
  currency,
  currentWealth,
  estimatedAt,
  taxEstimateSummary,
  unrealizedGainLoss,
  unrealizedGainLossBreakdown,
  unrealizedGainTaxEstimateSummary,
}: DashboardKpiDetailsCardProps) {
  return (
    <Card className="px-6 py-5">
      <div className="space-y-5">
        <div className="space-y-1">
          <CardLabel>Détails des indicateurs</CardLabel>
          <CardDescription>
            Les montants du bandeau restent synthétiques, les calculs et
            répartitions clés sont regroupés ici.
          </CardDescription>
        </div>
        <div className="grid gap-5 lg:grid-cols-3">
          <DashboardKpiDetailPanel
            action={
              currentWealth ? (
                <>
                  <div
                    className={cn(cashBalanceBreakdown.length > 0 && 'pb-3')}
                  >
                    <CurrentWealthBreakdownDialog
                      currency={currency}
                      currentWealth={currentWealth}
                    />
                  </div>
                  <AccountMetricBreakdown
                    currency={currency}
                    rows={cashBalanceBreakdown}
                    title="Liquidités d’investissement par compte"
                  />
                </>
              ) : null
            }
            description="Répartition entre placements valorisés, soldes bancaires et liquidités d’investissement."
            title="Composition"
            valueIsAmount={currentWealth !== null}
            value={
              currentWealth ? (
                formatMoneyCurrency(currentWealth.totalValue, currency)
              ) : (
                <DashboardEmptyValue />
              )
            }
          />
          <DashboardKpiDetailPanel
            action={
              taxEstimateSummary ? (
                <div className="space-y-3">
                  <TaxEstimateDisclaimer />
                  <CurrentWealthTaxDetailsTrigger
                    currency={currency}
                    estimatedAt={estimatedAt}
                    taxEstimateSummary={taxEstimateSummary}
                  />
                </div>
              ) : null
            }
            description={formatTaxEstimateDetailDescription(
              taxEstimateSummary,
              currency,
            )}
            title="Fiscalité du patrimoine"
            valueIsAmount={taxEstimateSummary !== null}
            value={
              taxEstimateSummary ? (
                getCurrentWealthTaxDisplay(taxEstimateSummary, currency).amount
              ) : (
                <DashboardEmptyValue />
              )
            }
          />
          <div className="min-w-0 space-y-3 border-t border-border/70 pt-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-5">
            <div className="space-y-1">
              <CardTitle size="lg">Plus-value latente</CardTitle>
              <CardDescription>
                Brut, net estimé et répartition par compte.
              </CardDescription>
            </div>
            <dl className="grid gap-2 text-sm">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-muted-foreground">Brut</dt>
                <dd className="flex flex-wrap items-baseline justify-end gap-x-2 gap-y-1 text-right">
                  {unrealizedGainLoss?.amount == null ? (
                    <DashboardEmptyValue />
                  ) : (
                    <>
                      <span className="font-mono font-medium text-white tabular-nums">
                        {formatMoneyCurrency(
                          unrealizedGainLoss.amount,
                          currency,
                        )}
                      </span>
                      {unrealizedGainLoss.rate === null ? null : (
                        <span className="font-mono text-xs font-medium tabular-nums text-muted-foreground">
                          {formatUnrealizedGainLossRate(
                            unrealizedGainLoss.rate,
                          )}
                        </span>
                      )}
                    </>
                  )}
                </dd>
              </div>
            </dl>
            <UnrealizedGainLossTaxSummary
              currency={currency}
              estimatedAt={estimatedAt}
              taxEstimateSummary={unrealizedGainTaxEstimateSummary}
            />
            <UnrealizedGainLossAccountBreakdown
              currency={currency}
              rows={unrealizedGainLossBreakdown}
            />
          </div>
        </div>
      </div>
    </Card>
  );
}

const UNREALIZED_GAIN_LOSS_RATE_FORMATTER = new Intl.NumberFormat('fr-FR', {
  maximumFractionDigits: 1,
  minimumFractionDigits: 0,
  signDisplay: 'exceptZero',
  style: 'percent',
});

function formatUnrealizedGainLossRate(rate: number) {
  return UNREALIZED_GAIN_LOSS_RATE_FORMATTER.format(rate);
}

function DashboardKpiDetailPanel({
  action,
  description,
  title,
  value,
  valueIsAmount,
}: {
  action: ReactNode;
  description: string;
  title: string;
  value: ReactNode;
  valueIsAmount: boolean;
}) {
  return (
    <div className="min-w-0 space-y-3 border-t border-border/70 pt-5 first:border-t-0 first:pt-0 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-5 lg:first:border-l-0 lg:first:pl-0">
      <div className="space-y-1">
        <CardTitle size="lg">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </div>
      <p
        className={cn(
          'truncate text-xl font-semibold text-white',
          valueIsAmount ? 'font-mono tabular-nums' : null,
        )}
      >
        {value}
      </p>
      {action ? (
        <div className="border-t border-border/70 pt-3">{action}</div>
      ) : null}
    </div>
  );
}

function formatTaxEstimateDetailDescription(
  taxEstimateSummary: PortfolioTaxEstimateSummary | null,
  currency: string,
) {
  if (!taxEstimateSummary) {
    return 'Ajoutez des valorisations pour estimer la fiscalité.';
  }

  const display = getCurrentWealthTaxDisplay(taxEstimateSummary, currency);
  const grossValue = formatMoneyCurrency(
    centsToMoneyAmount(taxEstimateSummary.grossTotalValueCents),
    currency,
  );

  return `${display.status}. ${display.description} Brut consolidé : ${grossValue}.`;
}
