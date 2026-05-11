/**
 * @fileoverview Current consolidated wealth metric for the dashboard.
 */

import { ActionArrowLink } from '@/components/ui/action';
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
import { APP_ROUTES, getAccountRoute } from '@/lib/constants/routes';
import { formatFullUtcDate, formatMoneyCurrency } from '@/lib/formatters/money';
import {
  centsToMoneyAmount,
  TAX_ESTIMATE_HELP_TEXT,
  type PortfolioTaxEstimateSummary,
} from '@/lib/portfolio/portfolio-tax-estimates';
import type { PortfolioCurrentWealthValueSummary } from '@/lib/portfolio/portfolio-valuations';

type CurrentWealthCardProps = {
  currency: string;
  currentWealth: PortfolioCurrentWealthValueSummary | null;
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
  taxEstimateSummary,
}: {
  currency: string;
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
          taxEstimateSummary={taxEstimateSummary}
        />
      </dd>
    </div>
  );
}

function CurrentWealthTaxValue({
  currency,
  taxEstimateSummary,
}: {
  currency: string;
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
          <PartialEstimateDetailsPopover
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
        <NonEstimableDetailsPopover taxEstimateSummary={taxEstimateSummary} />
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

function NonEstimableDetailsPopover({
  taxEstimateSummary,
}: {
  taxEstimateSummary: PortfolioTaxEstimateSummary;
}) {
  const details = getNonEstimableAccountDetails(taxEstimateSummary);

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
          <PopoverTitle>Comptes non estimables</PopoverTitle>
          <PopoverDescription className="leading-5">
            Ces comptes restent affichés en brut dans l’estimation fiscale.
          </PopoverDescription>
        </PopoverHeader>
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
      </PopoverContent>
    </Popover>
  );
}

function PartialEstimateDetailsPopover({
  taxEstimateSummary,
}: {
  taxEstimateSummary: PortfolioTaxEstimateSummary;
}) {
  const details = getPartialAccountDetails(taxEstimateSummary);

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
            Ces comptes sont calculés avec des hypothèses simplifiées.
          </PopoverDescription>
        </PopoverHeader>
        <ul className="space-y-2 text-xs leading-5 text-muted-foreground">
          {details.map((detail) => (
            <li key={detail.label}>
              <span className="font-medium text-white">{detail.label}</span>
              <span className="ml-1">{detail.reason}</span>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

function getNonEstimableAccountDetails(
  taxEstimateSummary: PortfolioTaxEstimateSummary,
) {
  return taxEstimateSummary.accountEstimates
    .filter((estimate) => estimate.afterTaxValueCents === null)
    .map((estimate) => ({
      href: getTaxAssumptionsHref(estimate),
      label: estimate.accountName ?? estimate.taxExplanation.title,
      reason:
        getMissingInputText(estimate.missingInputs[0]) ??
        estimate.warnings[0] ??
        getNonEstimableReasonText(estimate.notEstimableReason),
    }));
}

function getPartialAccountDetails(
  taxEstimateSummary: PortfolioTaxEstimateSummary,
) {
  return taxEstimateSummary.accountEstimates
    .filter(
      (estimate) =>
        estimate.status === 'partial' && estimate.afterTaxValueCents !== null,
    )
    .map((estimate) => ({
      label: estimate.accountName ?? estimate.taxExplanation.title,
      reason:
        estimate.warnings[0] ??
        'Estimation calculée avec des hypothèses simplifiées.',
    }));
}

function getTaxAssumptionsHref(
  estimate: PortfolioTaxEstimateSummary['accountEstimates'][number],
) {
  if (!estimate.accountId || estimate.missingInputs.length === 0) {
    return null;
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

  if (estimate.missingInputs.includes('missing_marginal_income_tax_rate')) {
    return APP_ROUTES.settings;
  }

  return null;
}

function getMissingInputText(
  missingInput:
    | PortfolioTaxEstimateSummary['accountEstimates'][number]['missingInputs'][number]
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

function getNonEstimableReasonText(
  reason: PortfolioTaxEstimateSummary['accountEstimates'][number]['notEstimableReason'],
) {
  if (reason === 'requires_tax_profile') {
    return 'Fiscalité dépendante du profil fiscal ou du mode de sortie.';
  }

  if (reason === 'unsupported_tax_case') {
    return 'Fiscalité non modélisée dans cette version.';
  }

  return 'Historique insuffisant pour estimer la fiscalité.';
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
