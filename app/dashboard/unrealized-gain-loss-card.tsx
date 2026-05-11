/**
 * @fileoverview Unrealized gain/loss dashboard metric.
 */

import type { ReactNode } from 'react';

import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { ResponsiveHelp } from '@/components/ui/help';
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from '@/components/ui/popover';
import { StatusAlert } from '@/components/ui/status-alert';
import { APP_ROUTES, getAccountRoute } from '@/lib/constants/routes';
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
        </dl>
        {taxEstimateSummary ? (
          <AfterTaxLatentGainPanel
            currency={currency}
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
  taxEstimateSummary,
}: {
  currency: string;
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
    <div className="rounded-lg border border-border/70 bg-muted px-3 py-2.5">
      <dt className="inline-flex items-center gap-1.5 text-muted-foreground">
        <span>Après fiscalité estimée</span>
        <ResponsiveHelp
          description={TAX_ESTIMATE_HELP_TEXT}
          label="Après fiscalité estimée"
        />
      </dt>
      <dd className="mt-1.5 max-w-full text-xs leading-5 text-muted-foreground">
        <AfterTaxLatentGainPanelValue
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
  estimatedGain,
  mixedTotalGain,
  nonEstimableGain,
  taxEstimateSummary,
}: {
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
          <PartialLatentGainDetailsPopover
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
        <NonEstimableLatentGainDetailsPopover
          taxEstimateSummary={taxEstimateSummary}
        />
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

function PartialLatentGainDetailsPopover({
  taxEstimateSummary,
}: {
  taxEstimateSummary: PortfolioUnrealizedGainTaxEstimateSummary;
}) {
  const details = getPartialLatentGainDetails(taxEstimateSummary);

  if (details.length === 0) {
    return null;
  }

  return (
    <Popover>
      <PopoverTrigger
        render={
          <button
            type="button"
            className="font-medium text-white underline underline-offset-4 hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
          >
            Voir le détail
          </button>
        }
      />
      <PopoverContent
        align="start"
        side="bottom"
        className="w-[22rem] max-w-[calc(100vw-2rem)] p-4"
      >
        <PopoverHeader>
          <PopoverTitle>Estimations partielles</PopoverTitle>
          <PopoverDescription className="leading-5">
            Ces plus-values sont calculées avec des hypothèses simplifiées.
          </PopoverDescription>
        </PopoverHeader>
        <LatentGainDetailsList details={details} />
      </PopoverContent>
    </Popover>
  );
}

function NonEstimableLatentGainDetailsPopover({
  taxEstimateSummary,
}: {
  taxEstimateSummary: PortfolioUnrealizedGainTaxEstimateSummary;
}) {
  const details = getNonEstimableLatentGainDetails(taxEstimateSummary);

  if (details.length === 0) {
    return null;
  }

  return (
    <Popover>
      <PopoverTrigger
        render={
          <button
            type="button"
            className="font-medium text-white underline underline-offset-4 hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
          >
            Voir pourquoi
          </button>
        }
      />
      <PopoverContent
        align="start"
        side="bottom"
        className="w-[22rem] max-w-[calc(100vw-2rem)] p-4"
      >
        <PopoverHeader>
          <PopoverTitle>Gains non estimables</PopoverTitle>
          <PopoverDescription className="leading-5">
            Ces gains restent affichés en brut dans l’estimation fiscale.
          </PopoverDescription>
        </PopoverHeader>
        <LatentGainDetailsList details={details} />
      </PopoverContent>
    </Popover>
  );
}

type LatentGainDetail = {
  href: string | null;
  label: string;
  reason: string;
};

function LatentGainDetailsList({ details }: { details: LatentGainDetail[] }) {
  return (
    <ul className="space-y-2 text-xs leading-5 text-muted-foreground">
      {details.map((detail) => (
        <li key={detail.label}>
          <span className="font-medium text-white">{detail.label}</span>
          <span className="ml-1">{detail.reason}</span>
          {detail.href ? (
            <a
              href={detail.href}
              className="ml-2 font-medium text-white underline underline-offset-4 hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
            >
              Modifier
            </a>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

function getPartialLatentGainDetails(
  taxEstimateSummary: PortfolioUnrealizedGainTaxEstimateSummary,
): LatentGainDetail[] {
  return taxEstimateSummary.accountEstimates
    .filter(
      (estimate) =>
        estimate.status === 'partial' && estimate.afterTaxGainCents !== null,
    )
    .map((estimate) => ({
      href: getTaxAssumptionsHref(estimate),
      label: estimate.accountName ?? estimate.taxExplanation.title,
      reason:
        estimate.warnings[0] ??
        'Estimation calculée avec des hypothèses simplifiées.',
    }));
}

function getNonEstimableLatentGainDetails(
  taxEstimateSummary: PortfolioUnrealizedGainTaxEstimateSummary,
): LatentGainDetail[] {
  return taxEstimateSummary.accountEstimates
    .filter((estimate) => estimate.afterTaxGainCents === null)
    .map((estimate) => ({
      href: getTaxAssumptionsHref(estimate),
      label: estimate.accountName ?? estimate.taxExplanation.title,
      reason:
        getMissingInputText(estimate.missingInputs[0]) ??
        estimate.warnings[0] ??
        'Fiscalité non estimable pour l’instant.',
    }));
}

function getTaxAssumptionsHref(
  estimate: PortfolioUnrealizedGainTaxEstimateSummary['accountEstimates'][number],
) {
  if (!estimate.accountId || estimate.missingInputs.length === 0) {
    return null;
  }

  if (estimate.missingInputs.includes('missing_marginal_income_tax_rate')) {
    return APP_ROUTES.settings;
  }

  if (
    estimate.missingInputs.includes('missing_exit_mode') ||
    estimate.missingInputs.includes('missing_per_annuity_start_age') ||
    estimate.missingInputs.includes('missing_per_annuity_type') ||
    estimate.missingInputs.includes('missing_per_contribution_split') ||
    estimate.missingInputs.includes('missing_tax_profile')
  ) {
    return `${getAccountRoute(estimate.accountId)}#tax-assumptions`;
  }

  return null;
}

function getMissingInputText(
  missingInput:
    | PortfolioUnrealizedGainTaxEstimateSummary['accountEstimates'][number]['missingInputs'][number]
    | undefined,
) {
  if (missingInput === 'missing_cost_basis') {
    return 'prix de revient incomplet.';
  }

  if (missingInput === 'missing_crypto_disposal_history') {
    return 'historique des cessions crypto incomplet.';
  }

  if (missingInput === 'missing_exit_mode') {
    return 'mode de sortie inconnu.';
  }

  if (missingInput === 'missing_life_insurance_premium_history') {
    return 'historique fiscal du contrat incomplet.';
  }

  if (missingInput === 'missing_marginal_income_tax_rate') {
    return 'taux marginal d’imposition non renseigné.';
  }

  if (missingInput === 'missing_per_annuity_start_age') {
    return 'âge au premier versement de la rente PER non renseigné.';
  }

  if (missingInput === 'missing_per_annuity_type') {
    return 'type de rente PER non renseigné.';
  }

  if (missingInput === 'missing_per_contribution_split') {
    return 'répartition des versements PER inconnue.';
  }

  if (missingInput === 'missing_tax_profile') {
    return 'foyer fiscal non renseigné.';
  }

  return null;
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
