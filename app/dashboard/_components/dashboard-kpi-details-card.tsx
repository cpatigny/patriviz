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
import type { DashboardAccountMetricBreakdownRow } from './account-metric-breakdown';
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

type DashboardKpiDetailsCardProps = {
  cashBalanceBreakdown: readonly DashboardAccountMetricBreakdownRow[];
  currency: string;
  currentWealth: PortfolioCurrentWealthValueSummary | null;
  estimatedAt?: Date | undefined;
  showHeader?: boolean | undefined;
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
  currency,
  currentWealth,
  estimatedAt,
  showHeader = true,
  taxEstimateSummary,
  unrealizedGainLoss,
  unrealizedGainLossBreakdown,
  unrealizedGainTaxEstimateSummary,
}: DashboardKpiDetailsCardProps) {
  return (
    <div className="space-y-4">
      {showHeader ? (
        <div className="space-y-1 px-1">
          <CardLabel>Détails des indicateurs</CardLabel>
          <CardDescription>
            Les montants du bandeau restent synthétiques, les calculs et
            répartitions clés sont regroupés ici.
          </CardDescription>
        </div>
      ) : null}
      <div className="grid gap-4 lg:grid-cols-3">
        <DashboardCompositionDetailPanel
          currency={currency}
          currentWealth={currentWealth}
        />
        <DashboardTaxDetailPanel
          currency={currency}
          estimatedAt={estimatedAt}
          taxEstimateSummary={taxEstimateSummary}
        />
        <DashboardUnrealizedGainDetailPanel
          currency={currency}
          unrealizedGainLoss={unrealizedGainLoss}
          unrealizedGainLossBreakdown={unrealizedGainLossBreakdown}
          unrealizedGainTaxEstimateSummary={unrealizedGainTaxEstimateSummary}
        />
      </div>
    </div>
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

function DashboardCompositionDetailPanel({
  currency,
  currentWealth,
}: {
  currency: string;
  currentWealth: PortfolioCurrentWealthValueSummary | null;
}) {
  return (
    <DashboardKpiDetailPanel
      action={
        currentWealth ? (
          <CurrentWealthBreakdownDialog
            currency={currency}
            currentWealth={currentWealth}
            triggerLabel="Voir la composition"
          />
        ) : null
      }
      description="Placements valorisés, soldes bancaires et liquidités d’investissement."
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
  );
}

function DashboardTaxDetailPanel({
  currency,
  estimatedAt,
  taxEstimateSummary,
}: {
  currency: string;
  estimatedAt?: Date | undefined;
  taxEstimateSummary: PortfolioTaxEstimateSummary | null;
}) {
  const taxDisplay = taxEstimateSummary
    ? getCurrentWealthTaxDisplay(taxEstimateSummary, currency)
    : null;

  return (
    <DashboardKpiDetailPanel
      action={
        taxEstimateSummary ? (
          <CurrentWealthTaxDetailsTrigger
            currency={currency}
            estimatedAt={estimatedAt}
            taxEstimateSummary={taxEstimateSummary}
            triggerLabel="Voir le détail fiscal"
          />
        ) : null
      }
      description={
        taxDisplay
          ? `${taxDisplay.status}. ${taxDisplay.description}`
          : 'Ajoutez des valorisations pour estimer la fiscalité.'
      }
      title="Fiscalité estimée"
      valueIsAmount={taxEstimateSummary !== null}
      value={taxDisplay ? taxDisplay.amount : <DashboardEmptyValue />}
    />
  );
}

function DashboardUnrealizedGainDetailPanel({
  currency,
  unrealizedGainLoss,
  unrealizedGainLossBreakdown,
  unrealizedGainTaxEstimateSummary,
}: {
  currency: string;
  unrealizedGainLoss: PortfolioUnrealizedGainLossSummary | null;
  unrealizedGainLossBreakdown: readonly DashboardUnrealizedGainLossBreakdownRow[];
  unrealizedGainTaxEstimateSummary:
    | PortfolioUnrealizedGainTaxEstimateSummary
    | null
    | undefined;
}) {
  const unrealizedGainTaxDisplay = getUnrealizedGainTaxDisplay(
    unrealizedGainTaxEstimateSummary,
    currency,
  );

  return (
    <Card className="flex min-w-0 flex-col px-5 py-5">
      <div className="min-w-0 flex-1 space-y-4">
        <div className="space-y-1">
          <CardTitle size="lg">Plus-value latente</CardTitle>
          <CardDescription>
            Écart entre prix de revient et valeur actuelle des placements.
          </CardDescription>
        </div>
        <dl className="grid gap-3">
          <div className="flex items-baseline justify-between gap-4">
            <dt className="text-sm text-muted-foreground">Brut</dt>
            <dd className="flex min-w-0 flex-wrap items-baseline justify-end gap-x-2 gap-y-1 text-right">
              {unrealizedGainLoss?.amount == null ? (
                <DashboardEmptyValue />
              ) : (
                <>
                  <span className="font-mono text-xl font-semibold text-white tabular-nums">
                    {formatMoneyCurrency(unrealizedGainLoss.amount, currency)}
                  </span>
                  {unrealizedGainLoss.rate === null ? null : (
                    <span className="font-mono text-xs font-medium tabular-nums text-muted-foreground">
                      {formatUnrealizedGainLossRate(unrealizedGainLoss.rate)}
                    </span>
                  )}
                </>
              )}
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-4 rounded-lg bg-muted px-3 py-2">
            <dt className="text-sm text-muted-foreground">Net estimé</dt>
            <dd className="font-mono text-sm font-semibold text-white tabular-nums">
              {unrealizedGainTaxDisplay ? (
                unrealizedGainTaxDisplay.amount
              ) : (
                <DashboardEmptyValue />
              )}
            </dd>
          </div>
        </dl>
      </div>
      {unrealizedGainLossBreakdown.length > 0 ? (
        <div className="mt-4 border-t border-border/70 pt-3">
          <UnrealizedGainLossAccountBreakdown
            currency={currency}
            rows={unrealizedGainLossBreakdown}
            showDivider={false}
            triggerLabel="Voir par compte"
          />
        </div>
      ) : null}
    </Card>
  );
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
    <Card className="flex min-w-0 flex-col px-5 py-5">
      <div className="min-w-0 flex-1 space-y-3">
        <div className="space-y-1">
          <CardTitle size="lg">{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
        <p
          className={cn(
            'text-xl font-semibold text-white',
            valueIsAmount ? 'font-mono tabular-nums' : null,
          )}
        >
          {value}
        </p>
      </div>
      {action ? (
        <div className="mt-4 border-t border-border/70 pt-3">{action}</div>
      ) : null}
    </Card>
  );
}

function getUnrealizedGainTaxDisplay(
  taxEstimateSummary:
    | PortfolioUnrealizedGainTaxEstimateSummary
    | null
    | undefined,
  currency: string,
) {
  if (!taxEstimateSummary) {
    return null;
  }

  const displayedGainCents =
    taxEstimateSummary.afterTaxGainForEstimableAccountsCents +
    taxEstimateSummary.grossGainForNotEstimableAccountsCents;

  return {
    amount: formatMoneyCurrency(
      centsToMoneyAmount(displayedGainCents),
      currency,
    ),
    status: taxEstimateSummary.hasPartialOrNonEstimableAccounts
      ? 'Estimation partielle'
      : 'Estimation complète',
  };
}
