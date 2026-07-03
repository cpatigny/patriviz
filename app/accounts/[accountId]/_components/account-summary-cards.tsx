'use client';

import { X } from 'lucide-react';
import { useState, type ReactNode } from 'react';

import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from '@/components/ui/drawer';
import { ResponsiveHelp } from '@/components/ui/help';
import { ReliabilitySummaryCard } from '@/components/app/reliability-summary-card';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { StatusAlert } from '@/components/ui/status-alert';
import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_TAX_LOT_KINDS,
  PORTFOLIO_TAX_LOT_PRODUCT_TYPES,
} from '@/lib/constants/portfolio';
import { cn } from '@/lib/utils';
import {
  getPortfolioAccountBehavior,
  isSingleBalancePortfolioAccountKind,
  type PortfolioAccountPresentationFamily,
} from '@/lib/portfolio/portfolio-account-behavior';
import { moneyAmountToCents } from '@/lib/portfolio/tax/shared/portfolio-tax-money';
import type { PortfolioUnrealizedGainLossSummary } from '@/lib/portfolio/portfolio-performance';
import {
  formatPortfolioTaxMissingInputRequirement,
  getPortfolioTaxMissingInputActions,
  getPortfolioTaxNotEstimableReasonText,
} from '@/lib/portfolio/tax/estimates/portfolio-tax-diagnostics';
import {
  formatTaxDataCompleteness,
  formatTaxEstimateConfidence,
  formatTaxEstimateScenario,
  formatTaxEstimateStatus,
} from '@/lib/portfolio/tax/estimates/portfolio-tax-display';
import {
  centsToMoneyAmount,
  createPortfolioUnrealizedGainTaxCalculationMethod,
  summarizeCryptoFiscalHistory,
  type PortfolioTaxCalculationMethod,
  type PortfolioUnrealizedGainTaxEstimate,
} from '@/lib/portfolio/tax/estimates/portfolio-tax-estimates';
import { LIFE_INSURANCE_PREMIUM_REGIME_CUTOFF_DISPLAY } from '@/lib/portfolio/tax/rules/portfolio-tax-rules';
import type {
  PortfolioAccountDetail,
  PortfolioAccountValuationTimelinePoint,
  PortfolioTaxLotSummary,
} from '@/lib/types/portfolio';

import { formatCurrency, formatDate } from './account-detail-formatters';
import { getAccountDetailSubjectCopy } from './account-detail-copy';

const ACCOUNT_GAIN_LOSS_RATE_FORMATTER = new Intl.NumberFormat('fr-FR', {
  maximumFractionDigits: 1,
  minimumFractionDigits: 0,
  signDisplay: 'exceptZero',
  style: 'percent',
});
const ACCOUNT_RULE_DATE_FORMATTER = new Intl.DateTimeFormat('fr-FR');
const EMPTY_TAX_LOTS: readonly PortfolioTaxLotSummary[] = [];
const EMPTY_WARNINGS: readonly string[] = [];

type AccountSummaryCardsProps = {
  account: PortfolioAccountDetail;
  accountCashBalance: string;
  accountUnrealizedGainLoss: PortfolioUnrealizedGainLossSummary | null;
  accountUnrealizedGainTaxEstimate: PortfolioUnrealizedGainTaxEstimate | null;
  estimatedAt: Date;
  latestAccountValuation: PortfolioAccountValuationTimelinePoint | null;
  taxHistoryDeferred?: boolean;
  taxLots?: readonly PortfolioTaxLotSummary[];
};

/**
 * Top account summary cards for cash, latest valuation, and latent gain.
 *
 * @param account Account being viewed.
 * @param accountCashBalance Calculated cash balance for the account.
 * @param accountUnrealizedGainLoss Calculated latent gain/loss for positions.
 * @param accountUnrealizedGainTaxEstimate Tax estimate for the displayed
 * latent gain/loss.
 * @param estimatedAt Date used for fiscal thresholds and availability checks.
 * @param latestAccountValuation Latest valuation timeline point, when present.
 * @param taxHistoryDeferred Whether detailed fiscal history loads in the
 * fiscal section instead of this initial summary payload.
 * @returns Equal-height metric card grid.
 */
export function AccountSummaryCards({
  account,
  accountCashBalance,
  accountUnrealizedGainLoss,
  accountUnrealizedGainTaxEstimate,
  estimatedAt,
  latestAccountValuation,
  taxHistoryDeferred = false,
  taxLots = EMPTY_TAX_LOTS,
}: AccountSummaryCardsProps) {
  const hasNegativeCashBalance = Number(accountCashBalance) < 0;
  const singleBalance = isSingleBalancePortfolioAccountKind(account.kind);
  const showCashSummaryCard =
    getPortfolioAccountBehavior(account.kind).presentationFamily === 'position';
  const balanceOperationsDifference =
    singleBalance && latestAccountValuation
      ? getBalanceOperationsDifference({
          accountCashBalance,
          latestAccountValuation,
        })
      : null;

  if (singleBalance) {
    return (
      <section className="space-y-4">
        <AccountValuationSummaryCard
          account={account}
          balanceOperationsDifference={balanceOperationsDifference}
          currency={account.currency}
          latestAccountValuation={latestAccountValuation}
        />
      </section>
    );
  }

  return (
    <section
      className={cn(
        'grid items-stretch gap-4',
        showCashSummaryCard ? 'lg:grid-cols-3' : 'lg:grid-cols-2',
      )}
    >
      <AccountValuationSummaryCard
        account={account}
        balanceOperationsDifference={null}
        currency={account.currency}
        latestAccountValuation={latestAccountValuation}
      />

      <AccountGainLossSummaryCard
        accountUnrealizedGainTaxEstimate={accountUnrealizedGainTaxEstimate}
        currency={account.currency}
        estimatedAt={estimatedAt}
        taxHistoryDeferred={taxHistoryDeferred}
        taxLots={taxLots}
        unrealizedGainLoss={accountUnrealizedGainLoss}
      />

      {showCashSummaryCard ? (
        <Card className="h-full px-6 py-6">
          <CardLabel>Liquidités</CardLabel>
          <CardTitle size="xl" className="mt-3 font-mono tabular-nums">
            {formatCurrency(accountCashBalance, account.currency)}
          </CardTitle>
          <CardDescription className="mt-3">
            Solde déduit des opérations déjà enregistrées sur ce compte.
          </CardDescription>
          {hasNegativeCashBalance ? (
            <StatusAlert
              variant="warning"
              title="Liquidités négatives"
              description="Certaines opérations ont probablement été saisies avant les versements correspondants."
              className="mt-4 rounded-xl"
            />
          ) : null}
        </Card>
      ) : null}
    </section>
  );
}

function AccountValuationSummaryCard({
  account,
  balanceOperationsDifference,
  currency,
  latestAccountValuation,
}: {
  account: PortfolioAccountDetail;
  balanceOperationsDifference: number | null;
  currency: string;
  latestAccountValuation: PortfolioAccountValuationTimelinePoint | null;
}) {
  const singleBalance = isSingleBalancePortfolioAccountKind(account.kind);
  const termDeposit = account.kind === PORTFOLIO_ACCOUNT_KINDS.termDeposit;
  const subjectCopy = getAccountDetailSubjectCopy(account.kind);
  const presentationFamily = getPortfolioAccountBehavior(
    account.kind,
  ).presentationFamily;

  return (
    <Card className="h-full px-6 py-6">
      <CardLabel>
        {termDeposit
          ? 'Valeur actuelle suivie'
          : singleBalance
            ? 'Dernier solde relevé'
            : 'Dernière valorisation'}
      </CardLabel>
      {latestAccountValuation ? (
        <>
          <CardTitle size="xl" className="mt-3 font-mono tabular-nums">
            {formatCurrency(latestAccountValuation.totalValue, currency)}
          </CardTitle>
          <CardDescription className="mt-3">
            {getLatestValuationDescription({
              currency,
              latestAccountValuation,
              presentationFamily,
              singleBalance,
              subjectPlural: subjectCopy.plural,
            })}
          </CardDescription>
          {singleBalance ? (
            <BalanceReconciliationStatus
              balanceOperationsDifference={balanceOperationsDifference}
            />
          ) : null}
        </>
      ) : (
        <>
          <CardTitle size="lg" className="mt-3">
            {termDeposit
              ? 'Valeur actuelle à renseigner'
              : singleBalance
                ? 'Aucun solde relevé'
                : 'Aucune valorisation'}
          </CardTitle>
          <CardDescription className="mt-3">
            {termDeposit
              ? 'Le capital placé décrit le contrat. Ajoutez la valeur actuelle pour intégrer ce compte au patrimoine total.'
              : singleBalance
                ? 'Ajoutez un premier solde relevé pour afficher ce compte avec sa valeur actuelle.'
                : 'Ajoutez une première valorisation pour suivre l’évolution de ce compte dans le temps.'}
          </CardDescription>
        </>
      )}
    </Card>
  );
}

function BalanceReconciliationStatus({
  balanceOperationsDifference,
}: {
  balanceOperationsDifference: number | null;
}) {
  if (!balanceOperationsDifference) {
    return (
      <p className="mt-4 rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm leading-6 text-muted-foreground">
        Les mouvements servent à expliquer l’évolution du solde relevé.
      </p>
    );
  }

  return (
    <p className="mt-4 rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm leading-6 text-muted-foreground">
      Le solde du compte est celui du dernier relevé. Les mouvements saisis
      aident à suivre les versements, retraits et intérêts.
    </p>
  );
}

function TaxDetailsDrawer({
  amountLabel,
  calculationMethod,
  currency,
  description,
  estimatedAt,
  taxHistoryDeferred,
  taxLots,
  title,
  warnings = EMPTY_WARNINGS,
}: {
  amountLabel: string;
  calculationMethod: PortfolioTaxCalculationMethod;
  currency: string;
  description: string;
  estimatedAt: Date;
  taxHistoryDeferred: boolean;
  taxLots: readonly PortfolioTaxLotSummary[];
  title: string;
  warnings?: readonly string[];
}) {
  const [open, setOpen] = useState(false);
  const sectionTitleClassName =
    'block text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-zinc-100';

  return (
    <Drawer direction="right" open={open} onOpenChange={setOpen}>
      <DrawerTrigger className="shrink-0 text-xs font-medium text-white underline underline-offset-4 hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60">
        Voir le détail fiscal
      </DrawerTrigger>
      <DrawerContent className="w-full max-w-[min(100vw,42rem)] overflow-hidden border-border bg-card text-card-foreground sm:max-w-[42rem]">
        <DrawerHeader className="border-b border-border/70 px-5 py-5 text-left">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-3">
              <p className="text-accent text-xs font-medium uppercase tracking-[0.14em]">
                {formatAccountTaxDrawerEyebrow(calculationMethod.status)}
              </p>
              <DrawerTitle className="text-2xl font-semibold tracking-tight text-zinc-100">
                {title}
              </DrawerTitle>
              <DrawerDescription className="leading-6 text-muted-foreground">
                Détail de l’estimation fiscale affichée sur ce compte.
              </DrawerDescription>
            </div>
            <DrawerClose
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-app-fill text-muted-foreground transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
              aria-label="Fermer le détail fiscal"
            >
              <X aria-hidden="true" className="h-4 w-4" />
            </DrawerClose>
          </div>
        </DrawerHeader>
        <ScrollArea
          className="min-h-0 flex-1 after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:h-8 after:bg-gradient-to-t after:from-card after:to-transparent after:opacity-0 data-[overflow-y-end]:after:opacity-100"
          contentClassName="min-w-0 space-y-5 px-5 py-5 text-sm leading-6 text-muted-foreground"
          viewportClassName="pr-5"
        >
          <AccountTaxSummaryPanel
            amountLabel={amountLabel}
            calculationMethod={calculationMethod}
            currency={currency}
            description={description}
          />
          <TaxCalculationMethodSection
            afterTaxAmountLabel={amountLabel}
            calculationMethod={calculationMethod}
            currency={currency}
            estimatedAt={estimatedAt}
            taxHistoryDeferred={taxHistoryDeferred}
            taxLots={taxLots}
          />
          {warnings.length > 0 ? (
            <section className="rounded-lg border border-amber-300/30 bg-amber-300/5 px-4 py-3">
              <span className={sectionTitleClassName}>Points d’attention</span>
              <p className="mt-2">{warnings.join(' ')}</p>
            </section>
          ) : null}
          {calculationMethod.ruleSourceNotes.length > 0 ? (
            <section className="rounded-lg border border-border/80 bg-app-surface-raised/80 px-4 py-3">
              <span className="text-sm font-semibold text-zinc-100">
                Sources consultées
              </span>
              <div className="space-y-2">
                {calculationMethod.ruleSourceNotes.map((sourceNote) => (
                  <div
                    key={`${sourceNote.label}-${sourceNote.url}`}
                    className="flex items-center justify-between gap-3 border-t border-border/60 py-2 first:mt-2 first:border-t-0"
                  >
                    <a
                      className="block text-white underline underline-offset-4 hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
                      href={sourceNote.url}
                      rel="noreferrer"
                      target="_blank"
                    >
                      {sourceNote.label}
                    </a>
                    <span className="shrink-0 text-xs text-app-text-subtle">
                      {formatSourceAccessDate(sourceNote)}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          ) : null}
          <ScrollBar />
        </ScrollArea>
      </DrawerContent>
    </Drawer>
  );
}

function AccountTaxSummaryPanel({
  amountLabel,
  calculationMethod,
  currency,
  description,
}: {
  amountLabel: string;
  calculationMethod: PortfolioTaxCalculationMethod;
  currency: string;
  description: string;
}) {
  return (
    <ReliabilitySummaryCard
      amountLabel={amountLabel}
      amountValue={formatNullableMethodAmount(
        calculationMethod.afterTaxAmountCents,
        currency,
      )}
      reliability={calculationMethod.confidence}
      reliabilityLabel={`Fiabilité ${formatTaxEstimateConfidence(
        calculationMethod.confidence,
      )}`}
    >
      {description}
    </ReliabilitySummaryCard>
  );
}

function formatSourceAccessDate(
  sourceNote: PortfolioTaxCalculationMethod['ruleSourceNotes'][number],
) {
  return formatDate(new Date(`${sourceNote.accessedAt}T00:00:00.000Z`));
}

const taxMethodRowClassName =
  'flex items-start justify-between gap-3 border-t border-border/50 py-1.5';
const taxMethodValueClassName =
  'text-right font-mono text-[0.6875rem] font-medium tabular-nums text-zinc-100';
const COST_BASIS_HELP =
  'Coût d’acquisition retenu pour calculer la plus-value : achats encore détenus, frais inclus si connus, ajusté après les ventes partielles.';

function TaxMethodMetric({
  label,
  tone = 'default',
  value,
}: {
  label: string;
  tone?: 'danger' | 'default';
  value: string;
}) {
  return (
    <div className="rounded-lg border border-border/80 bg-app-surface-raised/80 px-3 py-2">
      <span className="flex items-center gap-1.5 text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-app-text-subtle">
        <span>{formatTaxMethodMetricLabel(label)}</span>
        {isCostBasisMetric(label) ? (
          <ResponsiveHelp
            description={COST_BASIS_HELP}
            label={formatTaxMethodMetricLabel(label)}
            contentClassName="normal-case tracking-normal"
          />
        ) : null}
      </span>
      <span
        className={
          tone === 'danger'
            ? 'mt-2 font-mono text-sm font-semibold tabular-nums text-red-300'
            : 'mt-2 font-mono text-sm font-semibold tabular-nums text-zinc-100'
        }
      >
        {value}
      </span>
    </div>
  );
}

function TaxMethodAssumptionList({
  calculationMethod,
  estimatedAt,
}: {
  calculationMethod: PortfolioTaxCalculationMethod;
  estimatedAt: Date;
}) {
  const items = [
    `Scénario : ${formatTaxEstimateScenario(calculationMethod.scenario)}.`,
    `Statut : ${formatTaxEstimateStatus(calculationMethod.status)}.`,
    `Fiabilité : ${formatTaxEstimateConfidence(calculationMethod.confidence)}.`,
    `Date d’estimation : ${formatDate(estimatedAt)}.`,
    `Complétude des données fiscales : ${formatTaxDataCompleteness(
      calculationMethod.taxDataCompleteness,
    )}.`,
  ];

  return (
    <div className="mt-4 rounded-lg border border-border/80 bg-app-surface-raised/80 px-4 py-3">
      <span className="text-sm font-semibold text-zinc-100">
        Hypothèses appliquées
      </span>
      <ol className="mt-3 space-y-3 text-xs leading-5">
        {items.map((item, index) => (
          <li className="flex gap-3" key={item}>
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-app-divider-accent-soft bg-card/80 font-mono text-[0.68rem] font-semibold text-accent">
              {String(index + 1).padStart(2, '0')}
            </span>
            <span>{item}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function formatAccountTaxDrawerEyebrow(
  status: PortfolioTaxCalculationMethod['status'],
) {
  if (status === 'not_estimable') {
    return 'Non estimable';
  }

  if (status === 'partial') {
    return 'Estimation partielle';
  }

  return 'Estimation fiscale';
}

function formatTaxMethodMetricLabel(label: string) {
  if (label === 'Valeur retenue des supports') {
    return 'Valeur retenue';
  }

  if (label === 'Prix de revient retenu') {
    return 'Prix de revient';
  }

  return label;
}

function isCostBasisMetric(label: string) {
  return label === 'Prix de revient retenu' || label === 'Prix de revient';
}

function TaxCalculationMethodSection({
  afterTaxAmountLabel,
  calculationMethod,
  currency,
  estimatedAt,
  taxHistoryDeferred,
  taxLots,
}: {
  afterTaxAmountLabel: string;
  calculationMethod: PortfolioTaxCalculationMethod;
  currency: string;
  estimatedAt: Date;
  taxHistoryDeferred: boolean;
  taxLots: readonly PortfolioTaxLotSummary[];
}) {
  const methodEstimatedAt = calculationMethod.estimatedAt ?? estimatedAt;
  const completionActions = getPortfolioTaxMissingInputActions({
    accountTaxAssumptionsHref: '#tax-assumptions',
    accountTaxHistoryHref: '#tax-history',
    missingInputs: calculationMethod.missingInputs,
  });

  return (
    <section className="rounded-lg border border-border/80 bg-card/60 px-4 py-4">
      <h3 className="text-lg font-semibold tracking-tight text-zinc-100">
        Méthode de calcul
      </h3>
      <div className="mt-3 grid grid-cols-1 gap-2 min-[28rem]:grid-cols-2">
        <TaxMethodMetric
          label="Montant brut retenu"
          value={formatMethodAmount(
            calculationMethod.grossAmountCents,
            currency,
          )}
        />
        <TaxMethodMetric
          label="Gain taxable estimé"
          value={formatNullableMethodAmount(
            calculationMethod.taxableGainCents,
            currency,
          )}
        />
        <TaxMethodMetric
          label="Fiscalité estimée"
          tone="danger"
          value={formatNullableMethodAmount(
            calculationMethod.estimatedTaxCents,
            currency,
          )}
        />
        <TaxMethodMetric
          label={afterTaxAmountLabel}
          value={formatNullableMethodAmount(
            calculationMethod.afterTaxAmountCents,
            currency,
          )}
        />
      </div>
      <TaxMethodAssumptionList
        calculationMethod={calculationMethod}
        estimatedAt={methodEstimatedAt}
      />
      {calculationMethod.calculationInputs.length > 0 ? (
        <div className="mt-4">
          <span className="block pb-1.5 text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-zinc-100">
            Données utilisées
          </span>
          <div className="grid grid-cols-1 gap-2">
            {calculationMethod.calculationInputs.map((input) => (
              <TaxMethodMetric
                key={input.label}
                label={input.label}
                value={formatNullableMethodAmount(input.amountCents, currency)}
              />
            ))}
          </div>
        </div>
      ) : null}
      {calculationMethod.ruleId ? (
        <span className="mt-1 block text-xs leading-5">
          Règle fiscale : {calculationMethod.ruleDisplayLabel}
          {calculationMethod.ruleEffectiveFrom
            ? ` depuis le ${formatRuleDate(calculationMethod.ruleEffectiveFrom)}`
            : ''}
          {calculationMethod.ruleEffectiveTo
            ? ` jusqu’au ${formatRuleDate(calculationMethod.ruleEffectiveTo)}`
            : ''}
        </span>
      ) : null}
      {calculationMethod.ruleIsEffectiveOnEstimateDate === false ? (
        <span className="mt-1 block text-xs leading-5 text-amber-200">
          Attention : cette règle n’est pas effective à la date d’estimation.
        </span>
      ) : null}
      {calculationMethod.ruleInputs.length > 0 ? (
        <div className="mt-4">
          <span className="block pb-1.5 text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-zinc-100">
            Paramètres fiscaux
          </span>
          <div className="grid grid-cols-1 gap-2">
            {calculationMethod.ruleInputs.map((input) => (
              <TaxMethodMetric
                key={input.label}
                label={input.label}
                value={input.value}
              />
            ))}
          </div>
        </div>
      ) : null}
      {calculationMethod.missingInputs.length > 0 ? (
        <div className="mt-3 border-l-2 border-amber-300/70 bg-amber-300/5 px-3 py-2 text-xs leading-5">
          <span className="block font-semibold uppercase tracking-[0.14em] text-amber-50">
            Données à compléter
          </span>
          <ul className="mt-1 list-disc space-y-1 pl-4">
            {calculationMethod.missingInputs.map((missingInput) => (
              <li key={missingInput}>
                {formatPortfolioTaxMissingInputRequirement(missingInput)}
              </li>
            ))}
          </ul>
          <div className="mt-2">
            <TaxCompletionLinks actions={completionActions} />
          </div>
        </div>
      ) : null}
      <TaxHistoryMethodDetails
        currency={currency}
        estimatedAt={methodEstimatedAt}
        taxHistoryDeferred={taxHistoryDeferred}
        taxLots={taxLots}
      />
    </section>
  );
}

function TaxHistoryMethodDetails({
  currency,
  estimatedAt,
  taxHistoryDeferred,
  taxLots,
}: {
  currency: string;
  estimatedAt: Date;
  taxHistoryDeferred: boolean;
  taxLots: readonly PortfolioTaxLotSummary[];
}) {
  if (taxHistoryDeferred) {
    return (
      <span className="mt-3 block text-xs leading-5">
        Données fiscales utilisées pour l’estimation : historique fiscal
        consultable dans la section Fiscalité du compte.
      </span>
    );
  }

  return (
    <>
      <span className="mt-3 block text-xs leading-5">
        Données fiscales utilisées pour l’estimation :{' '}
        {formatTaxHistoryAvailability(taxLots, estimatedAt)}
      </span>
      {taxLots.length > 0 ? (
        <div className="mt-4">
          <span className="block pb-1.5 text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-zinc-100">
            Données fiscales utilisées
          </span>
          <div className="grid grid-cols-1 gap-2">
            {taxLots.map((taxLot) => (
              <TaxMethodMetric
                key={taxLot.id}
                label={formatTaxHistoryMethodLabel(taxLot)}
                value={formatTaxHistoryMethodValue(taxLot, currency)}
              />
            ))}
          </div>
        </div>
      ) : null}
      <CryptoFiscalHistoryMethodSummary currency={currency} taxLots={taxLots} />
    </>
  );
}
function CryptoFiscalHistoryMethodSummary({
  currency,
  taxLots,
}: {
  currency: string;
  taxLots: readonly PortfolioTaxLotSummary[];
}) {
  const summary = summarizeCryptoFiscalHistory(taxLots);

  if (!summary.hasTaxableEvents) {
    return null;
  }

  return (
    <span className="mt-3 block divide-y divide-border/50 border-t border-border/60 pt-2">
      <span className="block pb-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-zinc-100">
        Cessions crypto
      </span>
      <span className={taxMethodRowClassName}>
        <span>Cessions avec données complètes</span>
        <span className={taxMethodValueClassName}>
          {summary.completeDisposalCount}
        </span>
      </span>
      <span className={taxMethodRowClassName}>
        <span>Gain imposable calculable</span>
        <span className={taxMethodValueClassName}>
          {formatMethodAmount(summary.disposalTaxableGainCents, currency)}
        </span>
      </span>
      {summary.incompleteDisposalCount > 0 ? (
        <span className={taxMethodRowClassName}>
          <span>Cessions avec historique incomplet</span>
          <span className={taxMethodValueClassName}>
            {summary.incompleteDisposalCount}
          </span>
        </span>
      ) : null}
    </span>
  );
}

function AccountGainLossSummaryCard({
  accountUnrealizedGainTaxEstimate,
  currency,
  estimatedAt,
  taxHistoryDeferred,
  taxLots,
  unrealizedGainLoss,
}: {
  accountUnrealizedGainTaxEstimate: PortfolioUnrealizedGainTaxEstimate | null;
  currency: string;
  estimatedAt: Date;
  taxHistoryDeferred: boolean;
  taxLots: readonly PortfolioTaxLotSummary[];
  unrealizedGainLoss: PortfolioUnrealizedGainLossSummary | null;
}) {
  const afterTaxGainLabel = formatAccountAfterTaxGain(
    accountUnrealizedGainTaxEstimate,
    currency,
  );
  const notEstimableReason = getNotEstimableSummary(
    accountUnrealizedGainTaxEstimate,
  );

  return (
    <Card className="h-full px-6 py-6">
      <CardLabel>Plus-value latente</CardLabel>
      {unrealizedGainLoss?.amount ? (
        <>
          <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <CardTitle
              size="xl"
              className={cn(
                'font-mono tabular-nums',
                getUnrealizedGainLossToneClassName(unrealizedGainLoss.amount),
              )}
            >
              {formatCurrency(unrealizedGainLoss.amount, currency)}
            </CardTitle>
            {unrealizedGainLoss.rate === null ? null : (
              <span className="font-mono text-xs font-medium tabular-nums text-muted-foreground">
                {formatGainLossRate(unrealizedGainLoss.rate)}
              </span>
            )}
          </div>
          <div className="mt-4 space-y-2 border-t border-border/70 pt-3">
            <div className="flex items-start justify-between gap-4 text-sm">
              <span className="text-muted-foreground">
                Plus-value nette estimée
              </span>
              <span className="text-right font-mono text-xs font-medium tabular-nums text-white">
                {afterTaxGainLabel}
              </span>
            </div>
            {notEstimableReason && accountUnrealizedGainTaxEstimate ? (
              <NotEstimableReason
                reason={notEstimableReason}
                taxEstimate={accountUnrealizedGainTaxEstimate}
              />
            ) : null}
            {accountUnrealizedGainTaxEstimate ? (
              <div className="flex items-start justify-start text-xs">
                <TaxDetailsDrawer
                  calculationMethod={createPortfolioUnrealizedGainTaxCalculationMethod(
                    accountUnrealizedGainTaxEstimate,
                    { estimatedAt },
                  )}
                  amountLabel="Plus-value nette estimée"
                  currency={currency}
                  description={
                    accountUnrealizedGainTaxEstimate.taxExplanation.description
                  }
                  estimatedAt={estimatedAt}
                  taxHistoryDeferred={taxHistoryDeferred}
                  taxLots={taxLots}
                  title={`Fiscalité ${accountUnrealizedGainTaxEstimate.taxExplanation.title}`}
                  warnings={accountUnrealizedGainTaxEstimate.warnings}
                />
              </div>
            ) : null}
          </div>
        </>
      ) : (
        <>
          <CardTitle size="lg" className="mt-3">
            Non disponible
          </CardTitle>
          <CardDescription className="mt-3">
            Ajoutez un prix de revient exploitable et une valorisation pour
            calculer la plus-value latente.
          </CardDescription>
        </>
      )}
    </Card>
  );
}

function getUnrealizedGainLossToneClassName(amount: string) {
  const numericAmount = Number(amount);

  if (numericAmount > 0) {
    return 'text-emerald-300';
  }

  if (numericAmount < 0) {
    return 'text-red-300';
  }

  return 'text-white';
}

function NotEstimableReason({
  reason,
  taxEstimate,
}: {
  reason: string;
  taxEstimate: PortfolioUnrealizedGainTaxEstimate;
}) {
  const completionActions = getPortfolioTaxMissingInputActions({
    accountTaxAssumptionsHref: '#tax-assumptions',
    accountTaxHistoryHref: '#tax-history',
    missingInputs: taxEstimate.missingInputs,
  });

  return (
    <p className="text-xs leading-5 text-muted-foreground">
      {reason}
      <TaxCompletionLinks actions={completionActions} />
    </p>
  );
}

function TaxCompletionLinks({
  actions,
}: {
  actions: ReturnType<typeof getPortfolioTaxMissingInputActions>;
}) {
  if (actions.length === 0) {
    return null;
  }

  if (actions.length === 1) {
    return (
      <>
        {' '}
        <TaxCompletionLink href={actions[0]!.href}>Modifier</TaxCompletionLink>
      </>
    );
  }

  return (
    <>
      {' '}
      {actions.map((action) => (
        <TaxCompletionLink href={action.href} key={action.href}>
          {action.label}
        </TaxCompletionLink>
      ))}
    </>
  );
}

function TaxCompletionLink({
  children,
  href,
}: {
  children: ReactNode;
  href: string;
}) {
  return (
    <a
      href={href}
      className="ml-2 font-medium text-white underline underline-offset-4 hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
    >
      {children}
    </a>
  );
}

function getNotEstimableSummary(
  taxEstimate: PortfolioUnrealizedGainTaxEstimate | null,
) {
  if (!taxEstimate || taxEstimate.status !== 'not_estimable') {
    return null;
  }

  return (
    taxEstimate.warnings[0] ??
    getPortfolioTaxNotEstimableReasonText(taxEstimate.notEstimableReason)
  );
}

function formatAccountAfterTaxGain(
  accountUnrealizedGainTaxEstimate: PortfolioUnrealizedGainTaxEstimate | null,
  currency: string,
) {
  if (
    !accountUnrealizedGainTaxEstimate ||
    accountUnrealizedGainTaxEstimate.afterTaxGainCents === null
  ) {
    return 'Non estimable';
  }

  return formatCurrency(
    centsToMoneyAmount(accountUnrealizedGainTaxEstimate.afterTaxGainCents),
    currency,
  );
}

function formatGainLossRate(rate: number) {
  return ACCOUNT_GAIN_LOSS_RATE_FORMATTER.format(rate);
}

function getLatestValuationDescription({
  currency,
  latestAccountValuation,
  presentationFamily,
  singleBalance,
  subjectPlural,
}: {
  currency: string;
  latestAccountValuation: PortfolioAccountValuationTimelinePoint;
  presentationFamily: PortfolioAccountPresentationFamily;
  singleBalance: boolean;
  subjectPlural: string;
}) {
  if (singleBalance) {
    return `Solde relevé au ${formatDate(latestAccountValuation.valuedAt)}.`;
  }

  if (presentationFamily === 'support') {
    return `Au ${formatDate(latestAccountValuation.valuedAt)} · ${formatCurrency(
      latestAccountValuation.positionValueTotal,
      currency,
    )} en ${subjectPlural}.`;
  }

  return `Au ${formatDate(latestAccountValuation.valuedAt)} · ${formatCurrency(
    latestAccountValuation.positionValueTotal,
    currency,
  )} en ${subjectPlural} et ${formatCurrency(
    latestAccountValuation.cashBalance,
    currency,
  )} en liquidités.`;
}

function getBalanceOperationsDifference({
  accountCashBalance,
  latestAccountValuation,
}: {
  accountCashBalance: string;
  latestAccountValuation: PortfolioAccountValuationTimelinePoint;
}) {
  const operationsBalanceInCents = moneyAmountToCents(accountCashBalance);
  const statedBalanceInCents = moneyAmountToCents(
    latestAccountValuation.totalValue,
  );

  if (operationsBalanceInCents === 0) {
    return null;
  }

  return operationsBalanceInCents === statedBalanceInCents
    ? null
    : operationsBalanceInCents - statedBalanceInCents;
}

function formatMethodAmount(cents: number, currency: string) {
  return formatCurrency(centsToMoneyAmount(cents), currency);
}

function formatNullableMethodAmount(cents: number | null, currency: string) {
  return cents === null ? 'Non estimable' : formatMethodAmount(cents, currency);
}

function formatTaxHistoryAvailability(
  taxLots: readonly PortfolioTaxLotSummary[],
  estimatedAt: Date,
) {
  if (taxLots.length === 0) {
    return 'aucun historique fiscal détaillé n’est encore disponible pour ce compte.';
  }

  const availableLots = taxLots.filter(
    (taxLot) => taxLot.availableAt && taxLot.availableAt <= estimatedAt,
  ).length;
  const withCostBasis = taxLots.filter(
    (taxLot) => taxLot.costBasisAmount !== null,
  ).length;
  const withTaxableProducts = taxLots.filter(
    (taxLot) => taxLot.taxableProductAmount !== null,
  ).length;

  return [
    `${taxLots.length} élément${taxLots.length > 1 ? 's' : ''} d’historique fiscal disponible${taxLots.length > 1 ? 's' : ''}`,
    withCostBasis > 0 ? `${withCostBasis} avec prix de revient` : null,
    withTaxableProducts > 0
      ? `${withTaxableProducts} avec produits taxables`
      : null,
    availableLots > 0
      ? `${availableLots} disponible${availableLots > 1 ? 's' : ''}`
      : null,
  ]
    .filter(Boolean)
    .join(', ')
    .concat('.');
}

function formatTaxHistoryMethodLabel(taxLot: PortfolioTaxLotSummary) {
  const parts = [
    formatTaxHistoryKindLabel(taxLot),
    taxLot.productType ? formatTaxLotProductType(taxLot.productType) : null,
    formatDate(taxLot.acquiredAt),
  ];

  return parts.filter(Boolean).join(' · ');
}

function formatTaxHistoryMethodValue(
  taxLot: PortfolioTaxLotSummary,
  currency: string,
) {
  const cents = getTaxHistoryMethodCents(taxLot);

  return cents === null ? 'Non renseigné' : formatMethodAmount(cents, currency);
}

function getTaxHistoryMethodCents(taxLot: PortfolioTaxLotSummary) {
  const amount =
    taxLot.taxableProductAmount ??
    taxLot.socialContributionsPaidAmount ??
    taxLot.costBasisAmount ??
    taxLot.amount;

  return amount ? moneyAmountToCents(amount) : null;
}

function formatTaxHistoryKindLabel(taxLot: PortfolioTaxLotSummary) {
  return TAX_HISTORY_KIND_LABELS[taxLot.kind] ?? 'Donnée fiscale';
}

function formatTaxLotProductType(
  productType: PortfolioTaxLotSummary['productType'],
) {
  switch (productType) {
    case PORTFOLIO_TAX_LOT_PRODUCT_TYPES.euroFund:
      return 'fonds euros';
    case PORTFOLIO_TAX_LOT_PRODUCT_TYPES.unitLinked:
      return 'unités de compte';
    case PORTFOLIO_TAX_LOT_PRODUCT_TYPES.security:
      return 'titres';
    case PORTFOLIO_TAX_LOT_PRODUCT_TYPES.cryptoAsset:
      return 'crypto';
    case PORTFOLIO_TAX_LOT_PRODUCT_TYPES.other:
      return 'autre / non précisé';
    case PORTFOLIO_TAX_LOT_PRODUCT_TYPES.cash:
    case PORTFOLIO_TAX_LOT_PRODUCT_TYPES.fund:
    case PORTFOLIO_TAX_LOT_PRODUCT_TYPES.employeeSavingsUnit:
    case PORTFOLIO_TAX_LOT_PRODUCT_TYPES.retirementCompartment:
    case null:
      return null;
  }
}

const TAX_HISTORY_KIND_LABELS: Partial<
  Record<PortfolioTaxLotSummary['kind'], string>
> = {
  [PORTFOLIO_TAX_LOT_KINDS.cryptoAcquisition]: 'Prix de revient crypto',
  [PORTFOLIO_TAX_LOT_KINDS.cryptoConversion]: 'Conversion crypto',
  [PORTFOLIO_TAX_LOT_KINDS.cryptoDisposal]: 'Cession crypto',
  [PORTFOLIO_TAX_LOT_KINDS.employeeSavingsPayment]:
    'Versement épargne salariale',
  [PORTFOLIO_TAX_LOT_KINDS.employeeSavingsProduct]: 'Produits du plan',
  [PORTFOLIO_TAX_LOT_KINDS.lifeInsurancePost2017Premium]: `Prime depuis ${LIFE_INSURANCE_PREMIUM_REGIME_CUTOFF_DISPLAY}`,
  [PORTFOLIO_TAX_LOT_KINDS.lifeInsurancePre2017Premium]: `Prime avant ${LIFE_INSURANCE_PREMIUM_REGIME_CUTOFF_DISPLAY}`,
  [PORTFOLIO_TAX_LOT_KINDS.lifeInsuranceProduct]: 'Produits taxables',
  [PORTFOLIO_TAX_LOT_KINDS.lifeInsuranceSocialContributionsPaid]:
    'Prélèvements sociaux déjà payés',
  [PORTFOLIO_TAX_LOT_KINDS.perDeductedPayment]: 'Versement PER déduit',
  [PORTFOLIO_TAX_LOT_KINDS.perEmployerPayment]: 'Versement employeur',
  [PORTFOLIO_TAX_LOT_KINDS.perNonDeductedPayment]: 'Versement PER non déduit',
  [PORTFOLIO_TAX_LOT_KINDS.securityAcquisition]: 'Prix de revient de titres',
  [PORTFOLIO_TAX_LOT_KINDS.transferIn]: 'Transfert entrant',
};

function formatRuleDate(value: string) {
  return ACCOUNT_RULE_DATE_FORMATTER.format(new Date(`${value}T00:00:00`));
}
