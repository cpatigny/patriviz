/**
 * @fileoverview Unrealized gain/loss dashboard metric.
 */

import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { StatusAlert } from '@/components/ui/status-alert';
import { formatMoneyCurrency } from '@/lib/formatters/money';
import type { PortfolioUnrealizedGainLossSummary } from '@/lib/portfolio/portfolio-performance';
import {
  AccountMetricBreakdown,
  type DashboardAccountMetricBreakdownRow,
} from './account-metric-breakdown';

type UnrealizedGainLossCardProps = {
  breakdownRows: readonly DashboardAccountMetricBreakdownRow[];
  currency: string;
  unrealizedGainLoss: PortfolioUnrealizedGainLossSummary | null;
};

const MAX_EXCLUDED_POSITION_DETAILS = 3;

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
            label="Valeur retenue des positions et supports"
            value={formatMoneyCurrency(
              unrealizedGainLoss.currentValueTotal,
              currency,
            )}
          />
          <UnrealizedGainLossRow
            label="Prix de revient retenu"
            value={formatMoneyCurrency(
              unrealizedGainLoss.costBasisTotal,
              currency,
            )}
          />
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

function UnrealizedGainLossRow({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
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
  const excludedCashValue = Number(unrealizedGainLoss.excludedCashValueTotal);

  if (
    excludedCashValue === 0 &&
    unrealizedGainLoss.excludedUnmeasurablePositionsCount === 0
  ) {
    return null;
  }

  const excludedParts = [];

  if (excludedCashValue !== 0) {
    const accountDetails = formatAccountDetails(
      unrealizedGainLoss.excludedCashAccountNames,
    );

    excludedParts.push(
      `les liquidités (${formatMoneyCurrency(
        unrealizedGainLoss.excludedCashValueTotal,
        currency,
      )})${accountDetails}`,
    );
  }

  if (unrealizedGainLoss.excludedUnmeasurablePositionsCount > 0) {
    const positionDetails = formatExcludedPositionDetails(
      unrealizedGainLoss.excludedUnmeasurablePositions,
    );

    excludedParts.push(
      `${unrealizedGainLoss.excludedUnmeasurablePositionsCount} ${formatPositionLabel(
        unrealizedGainLoss.excludedUnmeasurablePositionsCount,
      )} sans prix de revient exploitable (${formatMoneyCurrency(
        unrealizedGainLoss.excludedUnmeasurableValueTotal,
        currency,
      )})${positionDetails}`,
    );
  }

  const usesPluralAgreement =
    excludedCashValue !== 0 ||
    unrealizedGainLoss.excludedUnmeasurablePositionsCount > 1;

  return `${formatList(excludedParts)} ${
    usesPluralAgreement ? 'sont exclues' : 'est exclue'
  } du calcul.`;
}

function formatPositionLabel(count: number) {
  return count > 1 ? 'positions' : 'position';
}

function formatAccountDetails(accountNames: string[]) {
  if (accountNames.length === 0) {
    return '';
  }

  return ` dans ${formatList(accountNames)}`;
}

function formatExcludedPositionDetails(
  positions: PortfolioUnrealizedGainLossSummary['excludedUnmeasurablePositions'],
) {
  if (positions.length === 0) {
    return '';
  }

  if (positions.length <= MAX_EXCLUDED_POSITION_DETAILS) {
    return ` : ${formatList(
      positions.map(
        (position) => `${position.positionLabel} (${position.accountName})`,
      ),
    )}`;
  }

  return ` sur ${formatList(getUniqueAccountNames(positions))}`;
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
