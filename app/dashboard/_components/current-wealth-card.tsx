/**
 * @fileoverview Current consolidated wealth metric for the dashboard.
 */

import { ArrowRight, CircleQuestionMark } from 'lucide-react';
import type { ReactNode } from 'react';
import { ActionArrowLink } from '@/components/ui/action';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { ResponsiveHelp } from '@/components/ui/help';
import { APP_ROUTES } from '@/lib/constants/routes';
import { formatFullUtcDate, formatMoneyCurrency } from '@/lib/formatters/money';
import { sumMoneyAmounts } from '@/lib/portfolio/money';
import { cn } from '@/lib/utils';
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
  type PortfolioTaxEstimateSummary,
} from '@/lib/portfolio/tax/estimates/portfolio-tax-estimates';
import type { PortfolioCurrentWealthValueSummary } from '@/lib/portfolio/portfolio-valuations';
import {
  DashboardTaxDetailsDrawer,
  getDashboardTaxDetailAuditFields,
} from './dashboard-tax-details-drawer';
import {
  getAccountFiscalSectionActions,
  getAccountFiscalSectionHref,
} from './account-fiscal-section-link';
import { DashboardEmptyValue } from './dashboard-empty-value';
import { TaxEstimateDisclaimer } from './tax-estimate-disclaimer';

type DashboardKpiPresentation = 'card' | 'strip';

type CurrentWealthCardProps = {
  currency: string;
  currentWealth: PortfolioCurrentWealthValueSummary | null;
  estimatedAt?: Date | undefined;
  presentation?: DashboardKpiPresentation;
  taxEstimateSummary?: PortfolioTaxEstimateSummary | null;
};

const CURRENT_WEALTH_BREAKDOWN_HELP = {
  balance:
    'Soldes saisis sur les comptes d’épargne bancaire comme Livret A, LDDS, LEP, PEL, CEL ou compte à terme.',
  cash: 'Liquidités disponibles dans les comptes d’investissement, hors supports valorisés et hors soldes d’épargne bancaire.',
  investments:
    'Valeur des placements suivis, qu’ils soient détenus en quantité ou valorisés en montant.',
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
  presentation = 'card',
}: CurrentWealthCardProps) {
  if (presentation === 'strip') {
    return (
      <DashboardKpiStripCell
        label="Patrimoine brut"
        primary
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

  if (!currentWealth) {
    return (
      <Card className="h-full px-6 py-6">
        <div className="space-y-4">
          <div className="space-y-2">
            <CardLabel>Patrimoine brut</CardLabel>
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
      <div className="flex h-full flex-col gap-4">
        <div className="space-y-2">
          <CardLabel>Patrimoine brut</CardLabel>
          <CardTitle size="xl" className="font-mono tabular-nums">
            {formatMoneyCurrency(currentWealth.totalValue, currency)}
          </CardTitle>
          <CardDescription>Montant brut, avant fiscalité.</CardDescription>
        </div>
        <div className="mt-auto border-t border-border/70 pt-3">
          <CurrentWealthBreakdownDialog
            currency={currency}
            currentWealth={currentWealth}
          />
        </div>
      </div>
    </Card>
  );
}

export function AfterTaxWealthCard({
  currency,
  currentWealth,
  estimatedAt,
  presentation = 'card',
  showSupportingStatus = false,
  taxEstimateSummary,
}: {
  currency: string;
  currentWealth: PortfolioCurrentWealthValueSummary | null;
  estimatedAt?: Date | undefined;
  presentation?: DashboardKpiPresentation;
  showSupportingStatus?: boolean;
  taxEstimateSummary?: PortfolioTaxEstimateSummary | null;
}) {
  if (presentation === 'strip') {
    const display =
      currentWealth && taxEstimateSummary
        ? getCurrentWealthTaxDisplay(taxEstimateSummary, currency)
        : null;

    return (
      <DashboardKpiStripCell
        label="Après fiscalité estimée"
        supportingStatus={
          showSupportingStatus && display ? display.status : undefined
        }
        value={display ? display.amount : <DashboardEmptyValue />}
      />
    );
  }

  if (!currentWealth || !taxEstimateSummary) {
    return (
      <Card className="h-full px-6 py-6">
        <div className="space-y-2">
          <CardLabel>Après fiscalité estimée</CardLabel>
          <CardTitle size="xl">
            <DashboardEmptyValue />
          </CardTitle>
          <CardDescription>
            Ajoutez des valorisations pour estimer la fiscalité.
          </CardDescription>
          <TaxEstimateDisclaimer />
        </div>
      </Card>
    );
  }

  const display = getCurrentWealthTaxDisplay(taxEstimateSummary, currency);

  return (
    <Card className="h-full px-6 py-6">
      <div className="flex h-full flex-col gap-4">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5">
            <CardLabel>Après fiscalité estimée</CardLabel>
            <ResponsiveHelp
              description={TAX_ESTIMATE_HELP_TEXT}
              label="Après fiscalité estimée"
            />
          </div>
          <CardTitle size="xl" className="font-mono tabular-nums">
            {display.amount}
          </CardTitle>
          <CardDescription>
            <span className="block">{display.status}</span>
            <span>{display.description}</span>
          </CardDescription>
          <TaxEstimateDisclaimer />
        </div>
        <div className="mt-auto border-t border-border/70 pt-3">
          <CurrentWealthTaxDetailsTrigger
            currency={currency}
            estimatedAt={estimatedAt}
            taxEstimateSummary={taxEstimateSummary}
          />
        </div>
      </div>
    </Card>
  );
}

export function CashBalanceCard({
  currency,
  currentWealth,
  presentation = 'card',
}: {
  currency: string;
  currentWealth: PortfolioCurrentWealthValueSummary | null;
  presentation?: DashboardKpiPresentation;
}) {
  if (presentation === 'strip') {
    return (
      <DashboardKpiStripCell
        label="Liquidités d’investissement"
        value={
          currentWealth ? (
            formatMoneyCurrency(currentWealth.cashBalance, currency)
          ) : (
            <DashboardEmptyValue />
          )
        }
      />
    );
  }

  return (
    <Card className="h-full px-6 py-6">
      <div className="space-y-2">
        <CardLabel>Liquidités d’investissement</CardLabel>
        <CardTitle
          size="xl"
          className={currentWealth ? 'font-mono tabular-nums' : undefined}
        >
          {currentWealth ? (
            formatMoneyCurrency(currentWealth.cashBalance, currency)
          ) : (
            <DashboardEmptyValue />
          )}
        </CardTitle>
        <CardDescription>
          Cash disponible dans les comptes d’investissement, hors soldes
          bancaires.
        </CardDescription>
      </div>
    </Card>
  );
}

function DashboardKpiStripCell({
  label,
  primary = false,
  supportingStatus,
  value,
}: {
  label: string;
  primary?: boolean;
  supportingStatus?: ReactNode;
  value: ReactNode;
}) {
  return (
    <div className="flex min-h-[5.5rem] min-w-0 flex-col justify-center gap-2 px-5 py-4">
      <div className="flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
        <span className="min-w-0 truncate">{label}</span>
      </div>
      <p
        className={cn(
          'truncate font-mono font-semibold tabular-nums text-foreground',
          primary ? 'text-3xl' : 'text-2xl',
        )}
      >
        {value}
      </p>
      {supportingStatus ? (
        <p className="text-xs text-muted-foreground">{supportingStatus}</p>
      ) : null}
    </div>
  );
}

/**
 * Formats the dashboard-level after-tax wealth estimate for display.
 *
 * @param taxEstimateSummary Aggregated account tax estimate summary.
 * @param currency Currency used to format the estimated amount.
 * @returns Display amount and short estimate status copy.
 */
export function getCurrentWealthTaxDisplay(
  taxEstimateSummary: PortfolioTaxEstimateSummary,
  currency: string,
) {
  const estimatedValue = formatMoneyCurrency(
    centsToMoneyAmount(
      taxEstimateSummary.estimatedAfterTaxValueForEstimableAccountsCents,
    ),
    currency,
  );

  if (
    taxEstimateSummary.hasPartialOrNonEstimableAccounts &&
    taxEstimateSummary.grossValueForNotEstimableAccountsCents > 0
  ) {
    return {
      amount: formatMoneyCurrency(
        centsToMoneyAmount(
          taxEstimateSummary.estimatedAfterTaxValueForEstimableAccountsCents +
            taxEstimateSummary.grossValueForNotEstimableAccountsCents,
        ),
        currency,
      ),
      status: 'Estimation partielle',
      description: 'Comptes non calculables conservés en brut.',
    };
  }

  if (taxEstimateSummary.hasPartialOrNonEstimableAccounts) {
    return {
      amount: estimatedValue,
      status: 'Estimation partielle',
      description: 'Fiscalité estimée sur les comptes calculables.',
    };
  }

  return {
    amount: estimatedValue,
    status: 'Estimation complète',
    description: 'Estimation complète sur les comptes valorisés.',
  };
}

/**
 * Opens the dashboard-level tax estimate details from a compact trigger.
 *
 * @param props Tax estimate summary, currency, estimate date, and trigger style.
 * @returns A drawer trigger for the relevant fiscal detail.
 */
export function CurrentWealthTaxDetailsTrigger({
  currency,
  estimatedAt,
  taxEstimateSummary,
  triggerLabel,
  triggerVariant = 'action',
}: {
  currency: string;
  estimatedAt?: Date | undefined;
  taxEstimateSummary: PortfolioTaxEstimateSummary;
  triggerLabel?: string | undefined;
  triggerVariant?: 'action' | 'icon';
}) {
  if (!taxEstimateSummary.hasPartialOrNonEstimableAccounts) {
    return (
      <PartialEstimateDetailsDrawer
        currency={currency}
        estimatedAt={estimatedAt}
        taxEstimateSummary={taxEstimateSummary}
        title="Méthode de calcul fiscal"
        triggerLabel={triggerLabel ?? 'Méthode fiscale'}
        triggerVariant={triggerVariant}
      />
    );
  }

  if (taxEstimateSummary.grossValueForNotEstimableAccountsCents === 0) {
    return (
      <PartialEstimateDetailsDrawer
        currency={currency}
        estimatedAt={estimatedAt}
        taxEstimateSummary={taxEstimateSummary}
        triggerLabel={triggerLabel}
        triggerVariant={triggerVariant}
      />
    );
  }

  return hasPartialEstimableAccount(taxEstimateSummary) ? (
    <MixedEstimateDetailsDrawer
      currency={currency}
      estimatedAt={estimatedAt}
      taxEstimateSummary={taxEstimateSummary}
      triggerLabel={triggerLabel}
      triggerVariant={triggerVariant}
    />
  ) : (
    <NonEstimableDetailsDrawer
      currency={currency}
      estimatedAt={estimatedAt}
      taxEstimateSummary={taxEstimateSummary}
      triggerLabel={triggerLabel}
      triggerVariant={triggerVariant}
    />
  );
}

/**
 * Opens the consolidated wealth composition details.
 *
 * @param props Current wealth summary, currency, and trigger style.
 * @returns A dialog trigger showing the current wealth breakdown.
 */
export function CurrentWealthBreakdownDialog({
  currency,
  currentWealth,
  triggerLabel = 'Détail du patrimoine',
  triggerVariant = 'action',
}: {
  currency: string;
  currentWealth: PortfolioCurrentWealthValueSummary;
  triggerLabel?: string | undefined;
  triggerVariant?: 'action' | 'icon';
}) {
  const isIconTrigger = triggerVariant === 'icon';

  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button
            aria-label={isIconTrigger ? 'Détail du patrimoine' : undefined}
            size={isIconTrigger ? 'icon-xs' : 'default'}
            type="button"
            variant="ghost"
            className={
              isIconTrigger
                ? 'text-muted-foreground hover:text-foreground aria-expanded:text-foreground'
                : 'h-auto w-full justify-between rounded-xl px-0 py-2 text-sm text-muted-foreground hover:bg-transparent hover:text-white aria-expanded:bg-transparent aria-expanded:text-white'
            }
          />
        }
      >
        {isIconTrigger ? (
          <CircleQuestionMark aria-hidden="true" className="size-3.5" />
        ) : (
          <>
            <span>{triggerLabel}</span>
            <ArrowRight aria-hidden="true" className="size-4" />
          </>
        )}
      </DialogTrigger>
      <DialogContent className="w-[min(92vw,30rem)]">
        <DialogHeader className="mb-4">
          <DialogTitle className="text-lg font-semibold text-white">
            Détail du patrimoine
          </DialogTitle>
        </DialogHeader>
        <dl className="grid gap-3 text-sm">
          {getCurrentWealthBreakdownRows(currentWealth).map((row) => (
            <CurrentWealthRow
              key={row.label}
              helpDescription={row.helpDescription}
              label={row.label}
              value={formatMoneyCurrency(row.value, currency)}
            />
          ))}
        </dl>
        <CardDescription className="mt-5">
          Dernière valeur totale connue au{' '}
          {formatFullUtcDate(currentWealth.valuedAt)}, calculée à partir des
          dernières valorisations et soldes saisis sur vos comptes.
        </CardDescription>
      </DialogContent>
    </Dialog>
  );
}

function NonEstimableDetailsDrawer({
  currency,
  estimatedAt,
  taxEstimateSummary,
  triggerLabel = 'Voir pourquoi',
  triggerVariant = 'action',
}: {
  currency: string;
  estimatedAt?: Date | undefined;
  taxEstimateSummary: PortfolioTaxEstimateSummary;
  triggerLabel?: string | undefined;
  triggerVariant?: 'action' | 'icon';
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
      triggerLabel={triggerLabel}
      triggerVariant={triggerVariant}
    />
  );
}

function PartialEstimateDetailsDrawer({
  currency,
  estimatedAt,
  taxEstimateSummary,
  title = 'Estimations partielles',
  triggerLabel = 'Détail fiscal',
  triggerVariant = 'action',
}: {
  currency: string;
  estimatedAt?: Date | undefined;
  taxEstimateSummary: PortfolioTaxEstimateSummary;
  title?: string | undefined;
  triggerLabel?: string | undefined;
  triggerVariant?: 'action' | 'icon';
}) {
  const details = taxEstimateSummary.hasPartialOrNonEstimableAccounts
    ? getPartialAccountDetails(taxEstimateSummary, currency, estimatedAt)
    : getEstimatedAccountDetails(taxEstimateSummary, currency, estimatedAt);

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
      title={title}
      triggerLabel={triggerLabel}
      triggerVariant={triggerVariant}
    />
  );
}

function MixedEstimateDetailsDrawer({
  currency,
  estimatedAt,
  taxEstimateSummary,
  triggerLabel = 'Détail fiscal',
  triggerVariant = 'action',
}: {
  currency: string;
  estimatedAt?: Date | undefined;
  taxEstimateSummary: PortfolioTaxEstimateSummary;
  triggerLabel?: string | undefined;
  triggerVariant?: 'action' | 'icon';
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
      triggerLabel={triggerLabel}
      triggerVariant={triggerVariant}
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
        centsToMoneyAmount(estimate.afterTaxValueCents ?? 0),
        currency,
      ),
      amountLabel: 'Patrimoine après fiscalité estimée',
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

function getEstimatedAccountDetails(
  taxEstimateSummary: PortfolioTaxEstimateSummary,
  currency: string,
  estimatedAt?: Date | undefined,
) {
  return taxEstimateSummary.accountEstimates
    .filter((estimate) => estimate.afterTaxValueCents !== null)
    .map((estimate) => ({
      href: null,
      amount: formatMoneyCurrency(
        centsToMoneyAmount(estimate.afterTaxValueCents ?? 0),
        currency,
      ),
      amountLabel: 'Patrimoine après fiscalité estimée',
      inputs: formatTaxCalculationInputs(estimate.calculationInputs, currency),
      label: estimate.accountName ?? estimate.taxExplanation.title,
      reason:
        estimate.warnings[0] ??
        'Estimation calculée depuis les données disponibles.',
      requirements: [],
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
      input.amountCents === null ? (
        <DashboardEmptyValue className="justify-end" />
      ) : (
        formatMoneyCurrency(centsToMoneyAmount(input.amountCents), currency)
      ),
  }));
}

function getCurrentWealthBreakdownRows(
  currentWealth: PortfolioCurrentWealthValueSummary,
) {
  const investmentValueTotal = sumMoneyAmounts([
    currentWealth.positionValueTotal,
    currentWealth.supportValueTotal,
  ]);

  return [
    {
      helpDescription: CURRENT_WEALTH_BREAKDOWN_HELP.investments,
      label: 'Placements valorisés',
      value: investmentValueTotal,
    },
    {
      helpDescription: CURRENT_WEALTH_BREAKDOWN_HELP.balance,
      label: 'Soldes bancaires',
      value: currentWealth.balanceValueTotal,
    },
    {
      helpDescription: CURRENT_WEALTH_BREAKDOWN_HELP.cash,
      label: 'Liquidités d’investissement',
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
    <div className="flex items-center justify-between gap-4 rounded-lg border border-border/70 bg-app-surface-raised/70 px-3 py-2">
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
