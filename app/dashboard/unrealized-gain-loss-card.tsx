/**
 * @fileoverview Unrealized gain/loss dashboard metric.
 */

import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { ResponsiveHelp } from '@/components/ui/help';
import { StatusAlert } from '@/components/ui/status-alert';
import { formatMoneyCurrency } from '@/lib/formatters/money';
import type { PortfolioUnrealizedGainLossSummary } from '@/lib/portfolio/portfolio-performance';
import {
  centsToMoneyAmount,
  TAX_ESTIMATE_HELP_TEXT,
  type PortfolioUnrealizedGainTaxEstimateSummary,
} from '@/lib/portfolio/portfolio-tax-estimates';
import {
  AccountMetricBreakdown,
  type DashboardAccountMetricBreakdownRow,
} from './account-metric-breakdown';

type UnrealizedGainLossCardProps = {
  breakdownRows: readonly DashboardAccountMetricBreakdownRow[];
  currency: string;
  taxEstimateSummary?: PortfolioUnrealizedGainTaxEstimateSummary | null;
  unrealizedGainLoss: PortfolioUnrealizedGainLossSummary | null;
};

const MAX_EXCLUDED_POSITION_DETAILS = 3;
const CURRENT_VALUE_HELP =
  'Somme des dernières valorisations retenues pour les positions et supports dont le prix de revient est exploitable. Les liquidités et soldes d’épargne bancaire sont exclus.';
const COST_BASIS_HELP =
  'Montant investi restant sur ces mêmes positions et supports, calculé depuis les achats, soldes initiaux et ventes. Il sert de base à la plus-value latente.';

/**
 * Shows unrealized gain/loss for currently held valued positions.
 *
 * @param breakdownRows Account-level gain/loss rows explaining the metric total.
 * @param currency Currency used by position valuations.
 * @param unrealizedGainLoss Current value minus cost basis summary.
 * @returns A dashboard metric card for unrealized gain/loss.
 */
export function UnrealizedGainLossCard({
  breakdownRows,
  currency,
  taxEstimateSummary,
  unrealizedGainLoss,
}: UnrealizedGainLossCardProps) {
  if (!unrealizedGainLoss) {
    return (
      <Card className="h-full px-6 py-6">
        <div className="space-y-3">
          <div className="space-y-2">
            <CardLabel>Plus-value latente</CardLabel>
            <CardTitle size="xl">Non disponible</CardTitle>
          </div>
          <CardDescription>
            Ajoutez des opérations et valorisations sur vos positions ou
            supports d’investissement pour calculer leur plus-value latente.
          </CardDescription>
        </div>
      </Card>
    );
  }

  const exclusionWarning = formatExclusionWarning(unrealizedGainLoss, currency);

  return (
    <Card className="h-full px-6 py-6">
      <div className="space-y-3">
        <div className="space-y-2">
          <CardLabel>Plus-value latente</CardLabel>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <CardTitle size="xl">
              {unrealizedGainLoss.amount == null
                ? 'Non disponible'
                : formatMoneyCurrency(unrealizedGainLoss.amount, currency)}
            </CardTitle>
            {unrealizedGainLoss.rate == null ? null : (
              <span className="font-mono text-sm font-medium tabular-nums text-muted-foreground">
                {formatUnrealizedGainLossRate(unrealizedGainLoss.rate)}
              </span>
            )}
          </div>
        </div>
        <dl className="grid gap-2 text-sm">
          <UnrealizedGainLossRow
            helpDescription={CURRENT_VALUE_HELP}
            label="Valeur retenue des positions et supports"
            value={formatMoneyCurrency(
              unrealizedGainLoss.currentValueTotal,
              currency,
            )}
          />
          <UnrealizedGainLossRow
            helpDescription={COST_BASIS_HELP}
            label="Prix de revient retenu"
            value={formatMoneyCurrency(
              unrealizedGainLoss.costBasisTotal,
              currency,
            )}
          />
          {taxEstimateSummary ? (
            <UnrealizedGainLossRow
              helpDescription={TAX_ESTIMATE_HELP_TEXT}
              label="Après fiscalité estimée"
              value={formatAfterTaxLatentGain(taxEstimateSummary, currency)}
            />
          ) : null}
        </dl>
        <CardDescription>
          Hors liquidités et soldes d’épargne bancaire. Compare uniquement les
          positions et supports valorisés dont l’historique permet de retrouver
          un prix de revient fiable.
        </CardDescription>
        <AccountMetricBreakdown
          currency={currency}
          rows={breakdownRows}
          title="Plus-value par compte"
        />
        {exclusionWarning ? (
          <StatusAlert
            className="mt-4 rounded-xl"
            description={exclusionWarning}
            title="Calcul partiel"
            variant="warning"
          />
        ) : null}
      </div>
    </Card>
  );
}

function formatAfterTaxLatentGain(
  taxEstimateSummary: PortfolioUnrealizedGainTaxEstimateSummary,
  currency: string,
) {
  const formattedGain = formatMoneyCurrency(
    centsToMoneyAmount(
      taxEstimateSummary.afterTaxGainForEstimableAccountsCents,
    ),
    currency,
  );

  return formattedGain;
}

function UnrealizedGainLossRow({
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
        <ResponsiveHelp
          description={helpDescription}
          label={label}
          contentClassName="normal-case tracking-normal"
        />
      </dt>
      <dd className="font-mono text-xs font-medium tabular-nums text-white">
        {value}
      </dd>
    </div>
  );
}

function formatExclusionWarning(
  unrealizedGainLoss: PortfolioUnrealizedGainLossSummary,
  currency: string,
) {
  if (unrealizedGainLoss.excludedUnmeasurablePositionsCount === 0) {
    return null;
  }

  const excludedValue = formatMoneyCurrency(
    unrealizedGainLoss.excludedUnmeasurableValueTotal,
    currency,
  );
  const excludedPositions = unrealizedGainLoss.excludedUnmeasurablePositions;
  const positionCount = unrealizedGainLoss.excludedUnmeasurablePositionsCount;

  return (
    <div className="space-y-2">
      <p>
        {positionCount} {formatPositionLabel(positionCount)} valorisée
        {positionCount > 1 ? 's' : ''} ({excludedValue}){' '}
        {positionCount > 1 ? 'ne sont pas incluses' : 'n’est pas incluse'} dans
        la plus-value latente, car leur prix de revient ne peut pas être
        retrouvé depuis les opérations.
      </p>
      <ExcludedPositionLocations positions={excludedPositions} />
      <p>
        Ajoutez ou corrigez les achats, soldes initiaux et ventes pour les
        intégrer au calcul.
      </p>
    </div>
  );
}

function formatPositionLabel(count: number) {
  return count > 1 ? 'positions' : 'position';
}

function ExcludedPositionLocations({
  positions,
}: {
  positions: PortfolioUnrealizedGainLossSummary['excludedUnmeasurablePositions'];
}) {
  if (positions.length === 0) {
    return null;
  }

  if (positions.length <= MAX_EXCLUDED_POSITION_DETAILS) {
    return (
      <ul className="list-disc space-y-1 pl-4">
        {positions.map((position) => (
          <li key={`${position.accountName}-${position.positionLabel}`}>
            {position.positionLabel} dans {position.accountName}
          </li>
        ))}
      </ul>
    );
  }

  return (
    <p>Comptes concernés : {formatList(getUniqueAccountNames(positions))}.</p>
  );
}

function getUniqueAccountNames(
  positions: PortfolioUnrealizedGainLossSummary['excludedUnmeasurablePositions'],
) {
  return [...new Set(positions.map((position) => position.accountName))];
}

function formatList(parts: string[]) {
  if (parts.length <= 1) {
    return parts[0] ?? '';
  }

  return `${parts.slice(0, -1).join(', ')} et ${parts.at(-1)}`;
}

function formatUnrealizedGainLossRate(rate: number) {
  return new Intl.NumberFormat('fr-FR', {
    maximumFractionDigits: 1,
    minimumFractionDigits: 0,
    signDisplay: 'exceptZero',
    style: 'percent',
  }).format(rate);
}
