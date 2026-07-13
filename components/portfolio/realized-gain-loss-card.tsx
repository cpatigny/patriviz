/**
 * @fileoverview Realized gain/loss metric cards for portfolio scopes.
 */

import { Badge } from '@/components/ui/badge';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { formatMoneyCurrency } from '@/lib/formatters/money';
import type { PortfolioRealizedGainLossSummary } from '@/lib/portfolio/portfolio-realized-gain-loss';
import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';

type RealizedGainLossCardProps = {
  breakdown?: ReactNode;
  currency: string;
  summary: PortfolioRealizedGainLossSummary | null;
  title: string;
};

/**
 * Shows realized gains and losses from sell-like portfolio activity.
 *
 * @param props Realized summary, currency, optional breakdown, and title.
 * @returns A compact financial metric card, or null when no activity exists.
 */
export function RealizedGainLossCard({
  breakdown,
  currency,
  summary,
  title,
}: RealizedGainLossCardProps) {
  if (!summary) {
    return null;
  }

  const nonComputable = summary.status === 'not_computable';

  return (
    <Card className="h-full px-6 py-6">
      <div className="space-y-3">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <CardLabel>{title}</CardLabel>
            {summary.status === 'partial' ? (
              <Badge variant="surface">Estimation partielle</Badge>
            ) : null}
          </div>
          {nonComputable ? (
            <CardTitle size="lg">
              Plus-values réalisées non calculables
            </CardTitle>
          ) : (
            <CardTitle
              size="xl"
              className={cn(
                'font-mono tabular-nums',
                getRealizedGainLossToneClassName(summary.amount),
              )}
            >
              {formatMoneyCurrency(summary.amount ?? '0.00', currency)}
            </CardTitle>
          )}
        </div>
        <CardDescription>
          Gains et pertes générés par les ventes et arbitrages sortants depuis
          le début du suivi.
          {summary.amount && Number(summary.amount) < 0
            ? ' Le montant affiché correspond à une moins-value réalisée nette.'
            : ''}
        </CardDescription>
        {summary.status === 'not_computable' ? (
          <p className="rounded-lg border border-amber-300/30 bg-amber-300/5 px-3 py-2 text-sm leading-6 text-amber-50">
            {summary.excludedCount} vente
            {summary.excludedCount > 1 ? 's' : ''} exclue
            {summary.excludedCount > 1 ? 's' : ''} faute d’historique fiable.
          </p>
        ) : (
          <RealizedGainLossAudit currency={currency} summary={summary} />
        )}
        {breakdown}
      </div>
    </Card>
  );
}

function RealizedGainLossAudit({
  currency,
  summary,
}: {
  currency: string;
  summary: PortfolioRealizedGainLossSummary;
}) {
  return (
    <dl className="grid gap-2 border-t border-border/70 pt-3 text-sm">
      <AuditRow
        currency={currency}
        label="Produits de cession"
        value={summary.salesProceedsTotal}
      />
      <AuditRow
        currency={currency}
        label="Prix de revient sorti"
        value={summary.removedCostBasisTotal}
      />
      <AuditRow
        currency={currency}
        label="Frais directs"
        value={summary.directFeesTotal}
      />
      {summary.excludedCount > 0 ? (
        <div className="flex items-start justify-between gap-4 text-muted-foreground">
          <dt>Ventes exclues</dt>
          <dd className="font-mono text-xs font-medium tabular-nums text-white">
            {summary.excludedCount}
          </dd>
        </div>
      ) : null}
    </dl>
  );
}

function AuditRow({
  currency,
  label,
  value,
}: {
  currency: string;
  label: string;
  value: string | null;
}) {
  return (
    <div className="flex items-start justify-between gap-4 text-muted-foreground">
      <dt>{label}</dt>
      <dd className="text-right font-mono text-xs font-medium tabular-nums text-white">
        {value === null
          ? 'Non calculable'
          : formatMoneyCurrency(value, currency)}
      </dd>
    </div>
  );
}

function getRealizedGainLossToneClassName(amount: string | null) {
  const numericAmount = Number(amount ?? 0);

  if (numericAmount > 0) {
    return 'text-emerald-300';
  }

  if (numericAmount < 0) {
    return 'text-red-300';
  }

  return 'text-white';
}
