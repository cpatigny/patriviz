/**
 * @fileoverview Unrealized gain/loss dashboard metric.
 */

import type { ReactNode } from 'react';

import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { ResponsiveHelp } from '@/components/ui/help';
import { StatusAlert } from '@/components/ui/status-alert';
import { formatMoneyCurrency } from '@/lib/formatters/money';
import type { PortfolioUnrealizedGainLossSummary } from '@/lib/portfolio/portfolio-performance';
import {
  formatPortfolioTaxMissingInputRequirement,
  getPortfolioTaxMissingInputActions,
  getPortfolioTaxMissingInputHref,
  getPortfolioTaxMissingInputReasonSummary,
  getPortfolioTaxNotEstimableReasonText,
} from '@/lib/portfolio/portfolio-tax-diagnostics';
import {
  centsToMoneyAmount,
  TAX_ESTIMATE_HELP_TEXT,
  type PortfolioUnrealizedGainTaxEstimateSummary,
} from '@/lib/portfolio/portfolio-tax-estimates';
import {
  AccountMetricBreakdown,
  type DashboardAccountMetricBreakdownRow,
} from './account-metric-breakdown';
import {
  DashboardTaxDetailsDrawer,
  getDashboardTaxDetailAuditFields,
} from './dashboard-tax-details-drawer';

type UnrealizedGainLossCardProps = {
  breakdownRows: readonly DashboardAccountMetricBreakdownRow[];
  currency: string;
  estimatedAt?: Date | undefined;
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
  estimatedAt,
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
        </dl>
        {taxEstimateSummary ? (
          <AfterTaxLatentGainPanel
            currency={currency}
            estimatedAt={estimatedAt}
            taxEstimateSummary={taxEstimateSummary}
          />
        ) : null}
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

function AfterTaxLatentGainPanel({
  currency,
  estimatedAt,
  taxEstimateSummary,
}: {
  currency: string;
  estimatedAt?: Date | undefined;
  taxEstimateSummary: PortfolioUnrealizedGainTaxEstimateSummary;
}) {
  const estimatedGain = formatMoneyCurrency(
    centsToMoneyAmount(
      taxEstimateSummary.afterTaxGainForEstimableAccountsCents,
    ),
    currency,
  );

  const nonEstimableGain = formatMoneyCurrency(
    centsToMoneyAmount(
      taxEstimateSummary.grossGainForNotEstimableAccountsCents,
    ),
    currency,
  );
  const mixedTotalGain = formatMoneyCurrency(
    centsToMoneyAmount(
      taxEstimateSummary.afterTaxGainForEstimableAccountsCents +
        taxEstimateSummary.grossGainForNotEstimableAccountsCents,
    ),
    currency,
  );

  return (
    <div className="rounded-lg border border-border/70 bg-muted px-3 py-2.5 text-sm">
      <dt className="inline-flex items-center gap-1.5 text-muted-foreground">
        <span>Après fiscalité estimée</span>
        <ResponsiveHelp
          description={TAX_ESTIMATE_HELP_TEXT}
          label="Après fiscalité estimée"
        />
      </dt>
      <dd className="mt-1.5 max-w-full text-xs leading-5 text-muted-foreground">
        <AfterTaxLatentGainPanelValue
          currency={currency}
          estimatedAt={estimatedAt}
          estimatedGain={estimatedGain}
          mixedTotalGain={mixedTotalGain}
          nonEstimableGain={nonEstimableGain}
          taxEstimateSummary={taxEstimateSummary}
        />
      </dd>
    </div>
  );
}

function AfterTaxLatentGainPanelValue({
  currency,
  estimatedAt,
  estimatedGain,
  mixedTotalGain,
  nonEstimableGain,
  taxEstimateSummary,
}: {
  currency: string;
  estimatedAt?: Date | undefined;
  estimatedGain: string;
  mixedTotalGain: string;
  nonEstimableGain: string;
  taxEstimateSummary: PortfolioUnrealizedGainTaxEstimateSummary;
}) {
  if (!taxEstimateSummary.hasPartialOrNonEstimableAccounts) {
    return <MoneyValue>{estimatedGain}</MoneyValue>;
  }

  if (taxEstimateSummary.grossGainForNotEstimableAccountsCents === 0) {
    return (
      <div className="space-y-1">
        <p>Estimation partielle</p>
        <p>
          <MoneyValue>{estimatedGain}</MoneyValue>{' '}
          <span className="ml-1">
            après fiscalité estimée sur les gains estimables.
          </span>
        </p>
        <p className="mt-1">
          <PartialLatentGainDetailsDrawer
            currency={currency}
            estimatedAt={estimatedAt}
            taxEstimateSummary={taxEstimateSummary}
          />
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-1">
      <p>Estimation partielle</p>
      <p>
        <MoneyValue>{mixedTotalGain}</MoneyValue>{' '}
        <span className="ml-1">
          au total, dont fiscalité estimée seulement sur les gains estimables.
        </span>
      </p>
      <p>
        Détail : <MoneyValue>{estimatedGain}</MoneyValue>{' '}
        <span className="ml-1">après fiscalité estimée</span> +{' '}
        <MoneyValue>{nonEstimableGain}</MoneyValue>{' '}
        <span className="ml-1">bruts non estimables.</span>
      </p>
      <p className="mt-1">
        {hasPartialEstimableLatentGain(taxEstimateSummary) ? (
          <MixedLatentGainDetailsDrawer
            currency={currency}
            estimatedAt={estimatedAt}
            taxEstimateSummary={taxEstimateSummary}
          />
        ) : (
          <NonEstimableLatentGainDetailsDrawer
            currency={currency}
            estimatedAt={estimatedAt}
            taxEstimateSummary={taxEstimateSummary}
          />
        )}
      </p>
    </div>
  );
}

function MoneyValue({ children }: { children: string }) {
  return (
    <span className="font-mono font-medium text-white tabular-nums">
      {children}
    </span>
  );
}

function PartialLatentGainDetailsDrawer({
  currency,
  estimatedAt,
  taxEstimateSummary,
}: {
  currency: string;
  estimatedAt?: Date | undefined;
  taxEstimateSummary: PortfolioUnrealizedGainTaxEstimateSummary;
}) {
  const details = getPartialLatentGainDetails(
    taxEstimateSummary,
    currency,
    estimatedAt,
  );

  if (details.length === 0) {
    return null;
  }

  return (
    <LatentGainDetailsDrawer
      description="Ces plus-values sont calculées avec des hypothèses simplifiées."
      details={details}
      summary={{
        amount: formatMoneyCurrency(
          centsToMoneyAmount(
            taxEstimateSummary.afterTaxGainForEstimableAccountsCents,
          ),
          currency,
        ),
        amountLabel: 'Plus-value nette estimée',
      }}
      title="Estimations partielles"
      triggerLabel="Voir le détail"
    />
  );
}

function NonEstimableLatentGainDetailsDrawer({
  currency,
  estimatedAt,
  taxEstimateSummary,
}: {
  currency: string;
  estimatedAt?: Date | undefined;
  taxEstimateSummary: PortfolioUnrealizedGainTaxEstimateSummary;
}) {
  const details = getNonEstimableLatentGainDetails(
    taxEstimateSummary,
    currency,
    estimatedAt,
  );

  if (details.length === 0) {
    return null;
  }

  return (
    <LatentGainDetailsDrawer
      description="Ces gains restent affichés en brut dans l’estimation fiscale."
      details={details}
      summary={{
        amount: formatMoneyCurrency(
          centsToMoneyAmount(
            taxEstimateSummary.grossGainForNotEstimableAccountsCents,
          ),
          currency,
        ),
        amountLabel: 'Plus-value brute non estimable',
      }}
      title="Gains non estimables"
      triggerLabel="Voir pourquoi"
    />
  );
}

function MixedLatentGainDetailsDrawer({
  currency,
  estimatedAt,
  taxEstimateSummary,
}: {
  currency: string;
  estimatedAt?: Date | undefined;
  taxEstimateSummary: PortfolioUnrealizedGainTaxEstimateSummary;
}) {
  const details = [
    ...getPartialLatentGainDetails(taxEstimateSummary, currency, estimatedAt),
    ...getNonEstimableLatentGainDetails(
      taxEstimateSummary,
      currency,
      estimatedAt,
    ),
  ];

  if (details.length === 0) {
    return null;
  }

  return (
    <LatentGainDetailsDrawer
      description="Ce détail regroupe les gains estimés avec des hypothèses simplifiées et les gains conservés en brut car non estimables."
      details={details}
      summary={{
        amount: formatMoneyCurrency(
          centsToMoneyAmount(
            taxEstimateSummary.afterTaxGainForEstimableAccountsCents,
          ),
          currency,
        ),
        amountLabel: 'Plus-value nette estimée',
      }}
      title="Détail de l’estimation"
      triggerLabel="Voir le détail"
    />
  );
}

function hasPartialEstimableLatentGain(
  taxEstimateSummary: PortfolioUnrealizedGainTaxEstimateSummary,
) {
  return taxEstimateSummary.accountEstimates.some(
    (estimate) =>
      estimate.status === 'partial' && estimate.afterTaxGainCents !== null,
  );
}

type LatentGainDetail = {
  actions?: readonly {
    href: string;
    label: string;
  }[];
  amount?: string | undefined;
  amountLabel?: string | undefined;
  href: string | null;
  label: string;
  reason: string;
};

function LatentGainDetailsDrawer({
  description,
  details,
  summary,
  title,
  triggerLabel,
}: {
  description: string;
  details: readonly LatentGainDetail[];
  summary?: {
    amount: string;
    amountLabel: string;
  };
  title: string;
  triggerLabel: string;
}) {
  return (
    <DashboardTaxDetailsDrawer
      description={description}
      details={details}
      summary={summary}
      title={title}
      triggerLabel={triggerLabel}
    />
  );
}

function getPartialLatentGainDetails(
  taxEstimateSummary: PortfolioUnrealizedGainTaxEstimateSummary,
  currency: string,
  estimatedAt?: Date | undefined,
): LatentGainDetail[] {
  return taxEstimateSummary.accountEstimates
    .filter(
      (estimate) =>
        estimate.status === 'partial' && estimate.afterTaxGainCents !== null,
    )
    .map((estimate) => ({
      href: getPortfolioTaxMissingInputHref({
        accountId: estimate.accountId,
        missingInputs: estimate.missingInputs,
      }),
      actions: getPortfolioTaxMissingInputActions({
        accountId: estimate.accountId,
        missingInputs: estimate.missingInputs,
      }),
      amount: formatMoneyCurrency(
        centsToMoneyAmount(estimate.afterTaxGainCents ?? 0),
        currency,
      ),
      amountLabel: 'Plus-value après fiscalité estimée',
      inputs: formatLatentGainTaxCalculationInputs(
        estimate.calculationInputs,
        currency,
      ),
      label: estimate.accountName ?? estimate.taxExplanation.title,
      reason:
        getPortfolioTaxMissingInputReasonSummary(estimate.missingInputs) ??
        estimate.warnings[0] ??
        'Estimation calculée avec des hypothèses simplifiées.',
      requirements: estimate.missingInputs.map(
        formatPortfolioTaxMissingInputRequirement,
      ),
      ...getDashboardTaxDetailAuditFields({
        afterTaxAmountCents: estimate.afterTaxGainCents,
        confidence: estimate.confidence,
        estimatedAt,
        missingInputs: estimate.missingInputs,
        ruleId: estimate.ruleId,
        scenario: estimate.scenario,
        status: estimate.status,
      }),
    }));
}

function getNonEstimableLatentGainDetails(
  taxEstimateSummary: PortfolioUnrealizedGainTaxEstimateSummary,
  currency: string,
  estimatedAt?: Date | undefined,
): LatentGainDetail[] {
  return taxEstimateSummary.accountEstimates
    .filter((estimate) => estimate.afterTaxGainCents === null)
    .map((estimate) => ({
      href: getPortfolioTaxMissingInputHref({
        accountId: estimate.accountId,
        missingInputs: estimate.missingInputs,
      }),
      actions: getPortfolioTaxMissingInputActions({
        accountId: estimate.accountId,
        missingInputs: estimate.missingInputs,
      }),
      amount: formatMoneyCurrency(
        centsToMoneyAmount(estimate.grossGainCents),
        currency,
      ),
      amountLabel: 'Plus-value brute conservée',
      inputs: formatLatentGainTaxCalculationInputs(
        estimate.calculationInputs,
        currency,
      ),
      label: estimate.accountName ?? estimate.taxExplanation.title,
      reason:
        getPortfolioTaxMissingInputReasonSummary(estimate.missingInputs) ??
        estimate.warnings[0] ??
        getPortfolioTaxNotEstimableReasonText(estimate.notEstimableReason),
      requirements: estimate.missingInputs.map(
        formatPortfolioTaxMissingInputRequirement,
      ),
      ...getDashboardTaxDetailAuditFields({
        afterTaxAmountCents: estimate.afterTaxGainCents,
        confidence: estimate.confidence,
        estimatedAt,
        missingInputs: estimate.missingInputs,
        ruleId: estimate.ruleId,
        scenario: estimate.scenario,
        status: estimate.status,
      }),
    }));
}

function formatLatentGainTaxCalculationInputs(
  inputs: PortfolioUnrealizedGainTaxEstimateSummary['accountEstimates'][number]['calculationInputs'],
  currency: string,
) {
  return (inputs ?? []).map((input) => ({
    label: input.label,
    value:
      input.amountCents === null
        ? 'Non disponible'
        : formatMoneyCurrency(centsToMoneyAmount(input.amountCents), currency),
  }));
}

function UnrealizedGainLossRow({
  helpDescription,
  label,
  value,
}: {
  helpDescription: string;
  label: string;
  value: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="inline-flex items-center gap-1.5 text-muted-foreground">
        <span>{label}</span>
        <ResponsiveHelp
          description={helpDescription}
          label={label}
          contentClassName="normal-case tracking-normal"
        />
      </dt>
      <dd className="max-w-[60%] text-right text-xs leading-5">{value}</dd>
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
