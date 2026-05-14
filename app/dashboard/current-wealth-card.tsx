/**
 * @fileoverview Current consolidated wealth metric for the dashboard.
 */

import { ActionArrowLink } from '@/components/ui/action';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { ResponsiveHelp } from '@/components/ui/help';
import { APP_ROUTES } from '@/lib/constants/routes';
import { formatFullUtcDate, formatMoneyCurrency } from '@/lib/formatters/money';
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
  type PortfolioTaxEstimateSummary,
} from '@/lib/portfolio/portfolio-tax-estimates';
import type { PortfolioCurrentWealthValueSummary } from '@/lib/portfolio/portfolio-valuations';
import {
  DashboardTaxDetailsDrawer,
  getDashboardTaxDetailAuditFields,
} from './dashboard-tax-details-drawer';

type CurrentWealthCardProps = {
  currency: string;
  currentWealth: PortfolioCurrentWealthValueSummary | null;
  estimatedAt?: Date | undefined;
  taxEstimateSummary?: PortfolioTaxEstimateSummary | null;
};

const CURRENT_WEALTH_BREAKDOWN_HELP = {
  balance:
    'Soldes saisis sur les comptes d’épargne bancaire comme Livret A, LDDS, LEP, PEL, CEL ou compte à terme.',
  cash: 'Liquidités disponibles dans les comptes d’investissement, hors positions valorisées et hors soldes d’épargne bancaire.',
  position:
    'Valeur des titres suivis en quantité, comme actions, ETF, obligations ou crypto-actifs.',
  support:
    'Valeur des supports suivis en montant, comme assurance-vie, PER, PEE, PERCO, fonds euros ou SCPI.',
} as const;

/**
 * Shows the latest consolidated wealth value as a standalone dashboard metric.
 *
 * @param currency Currency used by portfolio valuations.
 * @param currentWealth Latest known consolidated wealth summary.
 * @returns A current wealth card or a valuation empty state.
 */
export function CurrentWealthCard({
  currency,
  currentWealth,
  estimatedAt,
  taxEstimateSummary,
}: CurrentWealthCardProps) {
  if (!currentWealth) {
    return (
      <Card className="h-full px-6 py-6">
        <div className="space-y-4">
          <div className="space-y-2">
            <CardLabel>Valeur du patrimoine</CardLabel>
            <CardTitle size="xl">Aucune valorisation</CardTitle>
            <CardDescription>
              Ajoutez une première valorisation pour afficher la valeur totale
              actuelle de votre patrimoine.
            </CardDescription>
          </div>
          <ActionArrowLink href={APP_ROUTES.accounts}>
            Valoriser un compte
          </ActionArrowLink>
        </div>
      </Card>
    );
  }

  return (
    <Card className="h-full px-6 py-6">
      <div className="space-y-3">
        <div className="space-y-3">
          <div className="space-y-2">
            <CardLabel>Valeur du patrimoine</CardLabel>
            <CardTitle size="xl">
              {formatMoneyCurrency(currentWealth.totalValue, currency)}
            </CardTitle>
            <CardDescription>Montant brut, avant fiscalité.</CardDescription>
          </div>
          <dl className="grid gap-2 text-sm">
            {taxEstimateSummary ? (
              <CurrentWealthTaxRow
                currency={currency}
                estimatedAt={estimatedAt}
                taxEstimateSummary={taxEstimateSummary}
              />
            ) : null}
            {getCurrentWealthBreakdownRows(currentWealth).map((row) => (
              <CurrentWealthRow
                key={row.label}
                helpDescription={row.helpDescription}
                label={row.label}
                value={formatMoneyCurrency(row.value, currency)}
              />
            ))}
          </dl>
          <CardDescription>
            Dernière valeur totale connue au{' '}
            {formatFullUtcDate(currentWealth.valuedAt)}, calculée à partir des
            dernières valorisations et soldes saisis sur vos comptes.
          </CardDescription>
        </div>
      </div>
    </Card>
  );
}

function CurrentWealthTaxRow({
  currency,
  estimatedAt,
  taxEstimateSummary,
}: {
  currency: string;
  estimatedAt?: Date | undefined;
  taxEstimateSummary: PortfolioTaxEstimateSummary;
}) {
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
        <CurrentWealthTaxValue
          currency={currency}
          estimatedAt={estimatedAt}
          taxEstimateSummary={taxEstimateSummary}
        />
      </dd>
    </div>
  );
}

function CurrentWealthTaxValue({
  currency,
  estimatedAt,
  taxEstimateSummary,
}: {
  currency: string;
  estimatedAt?: Date | undefined;
  taxEstimateSummary: PortfolioTaxEstimateSummary;
}) {
  const estimatedValue = formatMoneyCurrency(
    centsToMoneyAmount(
      taxEstimateSummary.estimatedAfterTaxValueForEstimableAccountsCents,
    ),
    currency,
  );

  if (!taxEstimateSummary.hasPartialOrNonEstimableAccounts) {
    return <MoneyValue>{estimatedValue}</MoneyValue>;
  }

  if (taxEstimateSummary.grossValueForNotEstimableAccountsCents === 0) {
    return (
      <div className="space-y-1">
        <p>Estimation partielle</p>
        <p>
          <MoneyValue>{estimatedValue}</MoneyValue>{' '}
          <span className="ml-1">
            en tenant compte des estimations partielles disponibles.
          </span>
        </p>
        <p className="mt-1">
          <PartialEstimateDetailsDrawer
            currency={currency}
            estimatedAt={estimatedAt}
            taxEstimateSummary={taxEstimateSummary}
          />
        </p>
      </div>
    );
  }

  const nonEstimableValue = formatMoneyCurrency(
    centsToMoneyAmount(
      taxEstimateSummary.grossValueForNotEstimableAccountsCents,
    ),
    currency,
  );
  const mixedTotalValue = formatMoneyCurrency(
    centsToMoneyAmount(
      taxEstimateSummary.estimatedAfterTaxValueForEstimableAccountsCents +
        taxEstimateSummary.grossValueForNotEstimableAccountsCents,
    ),
    currency,
  );

  return (
    <div className="space-y-1">
      <p>Estimation partielle</p>
      <p>
        <MoneyValue>{mixedTotalValue}</MoneyValue>{' '}
        <span className="ml-1">
          au total, dont fiscalité estimée seulement sur les comptes estimables.
        </span>
      </p>
      <p>
        Détail : <MoneyValue>{estimatedValue}</MoneyValue>{' '}
        <span className="ml-1">après fiscalité estimée</span> +{' '}
        <MoneyValue>{nonEstimableValue}</MoneyValue>{' '}
        <span className="ml-1">bruts non estimables.</span>
      </p>
      <p className="mt-1">
        {hasPartialEstimableAccount(taxEstimateSummary) ? (
          <MixedEstimateDetailsDrawer
            currency={currency}
            estimatedAt={estimatedAt}
            taxEstimateSummary={taxEstimateSummary}
          />
        ) : (
          <NonEstimableDetailsDrawer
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

function NonEstimableDetailsDrawer({
  currency,
  estimatedAt,
  taxEstimateSummary,
}: {
  currency: string;
  estimatedAt?: Date | undefined;
  taxEstimateSummary: PortfolioTaxEstimateSummary;
}) {
  const details = getNonEstimableAccountDetails(
    taxEstimateSummary,
    currency,
    estimatedAt,
  );

  if (details.length === 0) {
    return null;
  }

  return (
    <DashboardTaxDetailsDrawer
      description="Ces comptes restent affichés en brut dans l’estimation fiscale."
      details={details}
      summary={{
        amount: formatMoneyCurrency(
          centsToMoneyAmount(
            taxEstimateSummary.grossValueForNotEstimableAccountsCents,
          ),
          currency,
        ),
        amountLabel: 'Valeur brute non estimable',
      }}
      title="Comptes non estimables"
      triggerLabel="Voir pourquoi"
    />
  );
}

function PartialEstimateDetailsDrawer({
  currency,
  estimatedAt,
  taxEstimateSummary,
}: {
  currency: string;
  estimatedAt?: Date | undefined;
  taxEstimateSummary: PortfolioTaxEstimateSummary;
}) {
  const details = getPartialAccountDetails(
    taxEstimateSummary,
    currency,
    estimatedAt,
  );

  if (details.length === 0) {
    return null;
  }

  return (
    <DashboardTaxDetailsDrawer
      description="Ces comptes sont calculés avec des hypothèses simplifiées."
      details={details}
      summary={{
        amount: formatMoneyCurrency(
          centsToMoneyAmount(
            taxEstimateSummary.estimatedAfterTaxValueForEstimableAccountsCents,
          ),
          currency,
        ),
        amountLabel: 'Valeur après fiscalité estimée',
      }}
      title="Estimations partielles"
      triggerLabel="Voir le détail"
    />
  );
}

function MixedEstimateDetailsDrawer({
  currency,
  estimatedAt,
  taxEstimateSummary,
}: {
  currency: string;
  estimatedAt?: Date | undefined;
  taxEstimateSummary: PortfolioTaxEstimateSummary;
}) {
  const details = [
    ...getPartialAccountDetails(taxEstimateSummary, currency, estimatedAt),
    ...getNonEstimableAccountDetails(taxEstimateSummary, currency, estimatedAt),
  ];

  if (details.length === 0) {
    return null;
  }

  return (
    <DashboardTaxDetailsDrawer
      description="Ce détail regroupe les comptes estimés avec des hypothèses simplifiées et les comptes conservés en brut car non estimables."
      details={details}
      summary={{
        amount: formatMoneyCurrency(
          centsToMoneyAmount(
            taxEstimateSummary.estimatedAfterTaxValueForEstimableAccountsCents +
              taxEstimateSummary.grossValueForNotEstimableAccountsCents,
          ),
          currency,
        ),
        amountLabel: 'Valeur affichée après fiscalité estimée',
      }}
      title="Détail de l’estimation"
      triggerLabel="Voir le détail"
    />
  );
}

function hasPartialEstimableAccount(
  taxEstimateSummary: PortfolioTaxEstimateSummary,
) {
  return taxEstimateSummary.accountEstimates.some(
    (estimate) =>
      estimate.status === 'partial' && estimate.afterTaxValueCents !== null,
  );
}

function getNonEstimableAccountDetails(
  taxEstimateSummary: PortfolioTaxEstimateSummary,
  currency: string,
  estimatedAt?: Date | undefined,
) {
  return taxEstimateSummary.accountEstimates
    .filter((estimate) => estimate.afterTaxValueCents === null)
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
        centsToMoneyAmount(estimate.grossValueCents),
        currency,
      ),
      amountLabel: 'Montant brut conservé',
      inputs: formatTaxCalculationInputs(estimate.calculationInputs, currency),
      label: estimate.accountName ?? estimate.taxExplanation.title,
      reason:
        getPortfolioTaxMissingInputReasonSummary(estimate.missingInputs) ??
        estimate.warnings[0] ??
        getPortfolioTaxNotEstimableReasonText(estimate.notEstimableReason),
      requirements: estimate.missingInputs.map(
        formatPortfolioTaxMissingInputRequirement,
      ),
      ...getDashboardTaxDetailAuditFields({
        afterTaxAmountCents: estimate.afterTaxValueCents,
        confidence: estimate.confidence,
        estimatedAt,
        missingInputs: estimate.missingInputs,
        ruleId: estimate.ruleId,
        scenario: estimate.scenario,
        status: estimate.status,
      }),
    }));
}

function getPartialAccountDetails(
  taxEstimateSummary: PortfolioTaxEstimateSummary,
  currency: string,
  estimatedAt?: Date | undefined,
) {
  return taxEstimateSummary.accountEstimates
    .filter(
      (estimate) =>
        estimate.status === 'partial' && estimate.afterTaxValueCents !== null,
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
        centsToMoneyAmount(estimate.afterTaxValueCents ?? 0),
        currency,
      ),
      amountLabel: 'Après fiscalité estimée',
      inputs: formatTaxCalculationInputs(estimate.calculationInputs, currency),
      label: estimate.accountName ?? estimate.taxExplanation.title,
      reason:
        getPortfolioTaxMissingInputReasonSummary(estimate.missingInputs) ??
        estimate.warnings[0] ??
        'Estimation calculée avec des hypothèses simplifiées.',
      requirements: estimate.missingInputs.map(
        formatPortfolioTaxMissingInputRequirement,
      ),
      ...getDashboardTaxDetailAuditFields({
        afterTaxAmountCents: estimate.afterTaxValueCents,
        confidence: estimate.confidence,
        estimatedAt,
        missingInputs: estimate.missingInputs,
        ruleId: estimate.ruleId,
        scenario: estimate.scenario,
        status: estimate.status,
      }),
    }));
}

function formatTaxCalculationInputs(
  inputs: PortfolioTaxEstimateSummary['accountEstimates'][number]['calculationInputs'],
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

function getCurrentWealthBreakdownRows(
  currentWealth: PortfolioCurrentWealthValueSummary,
) {
  return [
    {
      helpDescription: CURRENT_WEALTH_BREAKDOWN_HELP.position,
      label: 'Titres et positions',
      value: currentWealth.positionValueTotal,
    },
    {
      helpDescription: CURRENT_WEALTH_BREAKDOWN_HELP.support,
      label: 'Supports valorisés',
      value: currentWealth.supportValueTotal,
    },
    {
      helpDescription: CURRENT_WEALTH_BREAKDOWN_HELP.balance,
      label: 'Soldes bancaires',
      value: currentWealth.balanceValueTotal,
    },
    {
      helpDescription: CURRENT_WEALTH_BREAKDOWN_HELP.cash,
      label: 'Liquidités',
      value: currentWealth.cashBalance,
    },
  ].filter((row) => Number(row.value) !== 0);
}

function CurrentWealthRow({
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
