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
  formatPortfolioTaxMissingInputRequirement,
  getPortfolioTaxMissingInputActions,
  getPortfolioTaxMissingInputHref,
  getPortfolioTaxMissingInputReasonSummary,
  getPortfolioTaxNotEstimableReasonText,
} from '@/lib/portfolio/tax/estimates/portfolio-tax-diagnostics';
import {
  centsToMoneyAmount,
  TAX_ESTIMATE_HELP_TEXT,
  type PortfolioUnrealizedGainTaxEstimateSummary,
} from '@/lib/portfolio/tax/estimates/portfolio-tax-estimates';
import { cn } from '@/lib/utils';
import {
  DashboardTaxDetailsDrawer,
  getDashboardTaxDetailAuditFields,
} from './dashboard-tax-details-drawer';
import {
  getAccountFiscalSectionActions,
  getAccountFiscalSectionHref,
} from './account-fiscal-section-link';
import { DashboardEmptyValue } from './dashboard-empty-value';
import {
  UnrealizedGainLossAccountBreakdown,
  type DashboardUnrealizedGainLossBreakdownRow,
} from './unrealized-gain-loss-account-breakdown';
import { TaxEstimateDisclaimer } from './tax-estimate-disclaimer';

type UnrealizedGainLossCardProps = {
  breakdownRows: readonly DashboardUnrealizedGainLossBreakdownRow[];
  currency: string;
  estimatedAt?: Date | undefined;
  presentation?: 'card' | 'strip';
  taxEstimateSummary?:
    | PortfolioUnrealizedGainTaxEstimateSummary
    | null
    | undefined;
  unrealizedGainLoss: PortfolioUnrealizedGainLossSummary | null;
};

const MAX_EXCLUDED_POSITION_DETAILS = 3;
const UNREALIZED_GAIN_LOSS_RATE_FORMATTER = new Intl.NumberFormat('fr-FR', {
  maximumFractionDigits: 1,
  minimumFractionDigits: 0,
  signDisplay: 'exceptZero',
  style: 'percent',
});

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
  presentation = 'card',
  taxEstimateSummary,
  unrealizedGainLoss,
}: UnrealizedGainLossCardProps) {
  if (presentation === 'strip') {
    return (
      <UnrealizedGainLossStripCell
        currency={currency}
        unrealizedGainLoss={unrealizedGainLoss}
      />
    );
  }

  if (!unrealizedGainLoss) {
    return (
      <Card className="h-full px-6 py-6">
        <div className="space-y-3">
          <div className="space-y-2">
            <CardLabel>Plus-value latente</CardLabel>
            <CardTitle size="xl">
              <DashboardEmptyValue />
            </CardTitle>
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
      <div className="flex h-full flex-col gap-4">
        <div className="space-y-2">
          <CardLabel>Plus-value latente</CardLabel>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <CardTitle
              size="xl"
              className={
                unrealizedGainLoss.amount == null
                  ? undefined
                  : 'font-mono tabular-nums'
              }
            >
              {unrealizedGainLoss.amount == null ? (
                <DashboardEmptyValue />
              ) : (
                formatMoneyCurrency(unrealizedGainLoss.amount, currency)
              )}
            </CardTitle>
            {unrealizedGainLoss.rate == null ? null : (
              <span className="font-mono text-sm font-medium tabular-nums text-muted-foreground">
                {formatUnrealizedGainLossRate(unrealizedGainLoss.rate)}
              </span>
            )}
          </div>
          <CardDescription>
            Hors liquidités et soldes d’épargne bancaire.
          </CardDescription>
        </div>
        <UnrealizedGainLossTaxSummary
          currency={currency}
          estimatedAt={estimatedAt}
          taxEstimateSummary={taxEstimateSummary}
        />
        <div className="mt-auto">
          <UnrealizedGainLossAccountBreakdown
            currency={currency}
            rows={breakdownRows}
          />
        </div>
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

function UnrealizedGainLossStripCell({
  currency,
  unrealizedGainLoss,
}: {
  currency: string;
  unrealizedGainLoss: PortfolioUnrealizedGainLossSummary | null;
}) {
  const amount = unrealizedGainLoss?.amount ?? null;
  const numericAmount = amount == null ? null : Number(amount);
  const amountToneClassName =
    numericAmount == null
      ? 'text-foreground'
      : numericAmount > 0
        ? 'text-emerald-300'
        : numericAmount < 0
          ? 'text-red-300'
          : 'text-foreground';

  return (
    <div className="flex min-h-[5.5rem] min-w-0 flex-col justify-center gap-2 px-5 py-4">
      <div className="flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
        <span className="min-w-0 truncate">Plus-value latente</span>
      </div>
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1">
        <p
          className={cn(
            'truncate font-mono text-2xl font-semibold tabular-nums',
            amountToneClassName,
          )}
        >
          {amount == null ? (
            <DashboardEmptyValue />
          ) : (
            formatMoneyCurrency(amount, currency)
          )}
        </p>
        {unrealizedGainLoss?.rate == null ? null : (
          <span className="font-mono text-sm font-medium tabular-nums text-muted-foreground">
            {formatUnrealizedGainLossRate(unrealizedGainLoss.rate)}
          </span>
        )}
      </div>
    </div>
  );
}

/**
 * Shows a compact after-tax latent gain estimate inside the KPI card.
 *
 * @param currency Currency used by portfolio valuations.
 * @param estimatedAt Date used to audit fiscal estimate assumptions.
 * @param taxEstimateSummary Aggregated unrealized gain tax estimate.
 * @returns A compact fiscal estimate summary or nothing when unavailable.
 */
export function UnrealizedGainLossTaxSummary({
  currency,
  estimatedAt,
  taxEstimateSummary,
}: {
  currency: string;
  estimatedAt?: Date | undefined;
  taxEstimateSummary?:
    | PortfolioUnrealizedGainTaxEstimateSummary
    | null
    | undefined;
}) {
  if (!taxEstimateSummary) {
    return null;
  }

  const display = getAfterTaxLatentGainDisplay(taxEstimateSummary, currency);

  return (
    <div className="rounded-lg border border-border/70 bg-muted px-3 py-2.5 text-xs">
      <dl className="flex items-start justify-between gap-3">
        <dt className="inline-flex items-center gap-1.5 text-muted-foreground">
          <span>Plus-value nette estimée</span>
          <ResponsiveHelp
            description={TAX_ESTIMATE_HELP_TEXT}
            label="Plus-value nette estimée"
          />
        </dt>
        <dd className="text-right">
          <span className="block font-mono text-sm font-medium text-white tabular-nums">
            {display.amount}
          </span>
        </dd>
      </dl>
      <div className="mt-1 text-muted-foreground">
        <span>{display.status}</span>
        <AfterTaxLatentGainDetailsTrigger
          currency={currency}
          estimatedAt={estimatedAt}
          taxEstimateSummary={taxEstimateSummary}
        />
      </div>
      <TaxEstimateDisclaimer className="mt-2" />
    </div>
  );
}

function getAfterTaxLatentGainDisplay(
  taxEstimateSummary: PortfolioUnrealizedGainTaxEstimateSummary,
  currency: string,
) {
  const estimatedGain = formatMoneyCurrency(
    centsToMoneyAmount(
      taxEstimateSummary.afterTaxGainForEstimableAccountsCents,
    ),
    currency,
  );

  if (!taxEstimateSummary.hasPartialOrNonEstimableAccounts) {
    return {
      amount: estimatedGain,
      status: 'Estimation complète',
      description: 'Sur les gains retenus.',
    };
  }

  if (taxEstimateSummary.grossGainForNotEstimableAccountsCents > 0) {
    return {
      amount: formatMoneyCurrency(
        centsToMoneyAmount(
          taxEstimateSummary.afterTaxGainForEstimableAccountsCents +
            taxEstimateSummary.grossGainForNotEstimableAccountsCents,
        ),
        currency,
      ),
      status: 'Estimation partielle',
      description: 'Avec gains non estimables en brut.',
    };
  }

  return {
    amount: estimatedGain,
    status: 'Estimation partielle',
    description: 'Sur les gains estimables.',
  };
}

function AfterTaxLatentGainDetailsTrigger({
  currency,
  estimatedAt,
  taxEstimateSummary,
}: {
  currency: string;
  estimatedAt?: Date | undefined;
  taxEstimateSummary: PortfolioUnrealizedGainTaxEstimateSummary;
}) {
  if (!taxEstimateSummary.hasPartialOrNonEstimableAccounts) {
    return null;
  }

  if (taxEstimateSummary.grossGainForNotEstimableAccountsCents === 0) {
    return (
      <>
        <span> · </span>
        <PartialLatentGainDetailsDrawer
          currency={currency}
          estimatedAt={estimatedAt}
          taxEstimateSummary={taxEstimateSummary}
        />
      </>
    );
  }

  return hasPartialEstimableLatentGain(taxEstimateSummary) ? (
    <>
      <span> · </span>
      <MixedLatentGainDetailsDrawer
        currency={currency}
        estimatedAt={estimatedAt}
        taxEstimateSummary={taxEstimateSummary}
      />
    </>
  ) : (
    <>
      <span> · </span>
      <NonEstimableLatentGainDetailsDrawer
        currency={currency}
        estimatedAt={estimatedAt}
        taxEstimateSummary={taxEstimateSummary}
      />
    </>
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
      triggerVariant="inline"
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
      triggerVariant="inline"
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
      triggerVariant="inline"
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
  triggerVariant = 'action',
}: {
  description: string;
  details: readonly LatentGainDetail[];
  summary?: {
    amount: string;
    amountLabel: string;
  };
  title: string;
  triggerLabel: string;
  triggerVariant?: 'action' | 'inline';
}) {
  return (
    <DashboardTaxDetailsDrawer
      description={description}
      details={details}
      summary={summary}
      title={title}
      triggerLabel={triggerLabel}
      triggerVariant={triggerVariant}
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
      href: getAccountFiscalSectionHref(
        getPortfolioTaxMissingInputHref({
          accountId: estimate.accountId,
          missingInputs: estimate.missingInputs,
        }),
      ),
      actions: getAccountFiscalSectionActions(
        getPortfolioTaxMissingInputActions({
          accountId: estimate.accountId,
          missingInputs: estimate.missingInputs,
        }),
      ),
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
      href: getAccountFiscalSectionHref(
        getPortfolioTaxMissingInputHref({
          accountId: estimate.accountId,
          missingInputs: estimate.missingInputs,
        }),
      ),
      actions: getAccountFiscalSectionActions(
        getPortfolioTaxMissingInputActions({
          accountId: estimate.accountId,
          missingInputs: estimate.missingInputs,
        }),
      ),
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
      input.amountCents === null ? (
        <DashboardEmptyValue className="justify-end" />
      ) : (
        formatMoneyCurrency(centsToMoneyAmount(input.amountCents), currency)
      ),
  }));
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
  const missingCostBasisSubject = positionCount > 1 ? 'leur' : 'son';

  return (
    <div className="space-y-2">
      <p>
        {positionCount} {formatPositionLabel(positionCount)} valorisé
        {positionCount > 1 ? 's' : ''} ({excludedValue}){' '}
        {positionCount > 1 ? 'ne sont pas inclus' : 'n’est pas inclus'} dans la
        plus-value latente, car {missingCostBasisSubject} prix de revient ne
        peut pas être retrouvé depuis les opérations.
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
  return count > 1 ? 'supports' : 'support';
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
  return UNREALIZED_GAIN_LOSS_RATE_FORMATTER.format(rate);
}
