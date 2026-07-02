/**
 * @fileoverview Shared dashboard drawer for portfolio tax estimate details.
 */

import type { ReactNode } from 'react';

import { ArrowRight, CircleQuestionMark, X } from 'lucide-react';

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
import {
  getPortfolioTaxRuleConfig,
  isPortfolioTaxRuleEffectiveOn,
  type PortfolioTaxRuleSourceNote,
} from '@/lib/portfolio/tax/rules/portfolio-tax-rules';
import {
  formatTaxDataCompleteness,
  formatTaxEstimateConfidence,
  formatTaxEstimateScenario,
  formatTaxEstimateStatus,
} from '@/lib/portfolio/tax/estimates/portfolio-tax-display';
import {
  getPortfolioTaxDataCompleteness,
  type TaxDataCompleteness,
  type TaxEstimateConfidence,
  type TaxEstimateMissingInput,
  type TaxEstimateScenario,
  type TaxEstimateStatus,
} from '@/lib/portfolio/tax/estimates/portfolio-tax-estimates';

const COST_BASIS_HELP =
  'Coût d’acquisition retenu pour calculer la plus-value : achats encore détenus, frais inclus si connus, ajusté après les ventes partielles.';

export type DashboardTaxDetail = {
  actions?: readonly {
    href: string;
    label: string;
  }[];
  amount?: string | undefined;
  amountLabel?: string | undefined;
  confidence?: TaxEstimateConfidence | undefined;
  href?: string | null;
  inputs?: readonly DashboardTaxDetailInput[] | undefined;
  label: string;
  reason: string;
  requirements?: readonly string[];
  rule?: DashboardTaxRuleDetail | undefined;
  scenario?: TaxEstimateScenario | undefined;
  status?: TaxEstimateStatus | undefined;
  taxDataCompleteness?: TaxDataCompleteness | undefined;
};

export type DashboardTaxDetailInput = {
  label: string;
  value: ReactNode;
};

export type DashboardTaxRuleDetail = {
  estimatedAtLabel: string | null;
  effectiveFrom: string | null;
  effectiveTo: string | null;
  isEffectiveOnEstimateDate: boolean | null;
  label: string;
  sourceNotes: readonly PortfolioTaxRuleSourceNote[];
};

export type DashboardTaxDetailAuditFields = Pick<
  DashboardTaxDetail,
  'confidence' | 'rule' | 'scenario' | 'status' | 'taxDataCompleteness'
>;

export type DashboardTaxDetailsSummary = {
  amount: string;
  amountLabel: string;
  description?: string | undefined;
};

/**
 * Opens a readable side drawer for dashboard tax estimate details.
 *
 * @param props Drawer title, summary, trigger label, and detail rows.
 * @returns Dashboard tax detail drawer.
 */
export function DashboardTaxDetailsDrawer({
  description,
  details,
  summary,
  title,
  triggerLabel,
  triggerVariant = 'action',
}: {
  description: string;
  details: readonly DashboardTaxDetail[];
  summary?: DashboardTaxDetailsSummary | undefined;
  title: string;
  triggerLabel: string;
  triggerVariant?: 'action' | 'icon' | 'inline';
}) {
  const isIconTrigger = triggerVariant === 'icon';

  return (
    <Drawer direction="right">
      <DrawerTrigger
        aria-label={isIconTrigger ? triggerLabel : undefined}
        className={
          isIconTrigger
            ? 'inline-flex size-6 items-center justify-center rounded-[min(var(--radius-md),0.625rem)] text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:border-ring focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 data-[popup-open]:bg-muted data-[popup-open]:text-foreground'
            : triggerVariant === 'inline'
              ? 'inline font-medium text-white underline underline-offset-4 hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60'
              : 'flex w-full items-center justify-between rounded-xl px-0 py-2 text-sm font-medium text-muted-foreground transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 data-[popup-open]:text-white'
        }
      >
        {isIconTrigger ? (
          <CircleQuestionMark aria-hidden="true" className="size-3.5" />
        ) : (
          <span>{triggerLabel}</span>
        )}
        {triggerVariant === 'action' ? (
          <ArrowRight aria-hidden="true" className="size-4" />
        ) : null}
      </DrawerTrigger>
      <DrawerContent className="w-full max-w-[min(100vw,42rem)] overflow-hidden border-border bg-card text-card-foreground sm:max-w-[42rem]">
        <DrawerHeader className="border-b border-border/70 px-5 py-5 text-left">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-3">
              <p className="text-accent text-xs font-medium uppercase tracking-[0.14em]">
                {formatDrawerEyebrow(details)}
              </p>
              <DrawerTitle className="text-2xl font-semibold tracking-tight text-zinc-100">
                {title}
              </DrawerTitle>
              <DrawerDescription className="leading-6 text-muted-foreground">
                {description}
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
          contentClassName="min-w-0 px-5 py-5"
          viewportClassName="pr-5"
        >
          <DashboardReliabilitySummaryPanel
            details={details}
            summary={summary}
          />
          <ul className="space-y-5 text-sm leading-6 text-muted-foreground">
            {details.map((detail) => (
              <li key={detail.label}>
                <TaxDetailPanel detail={detail} />
              </li>
            ))}
          </ul>
          <ScrollBar />
        </ScrollArea>
      </DrawerContent>
    </Drawer>
  );
}

function DashboardReliabilitySummaryPanel({
  details,
  summary,
}: {
  details: readonly DashboardTaxDetail[];
  summary?: DashboardTaxDetailsSummary | undefined;
}) {
  const confidence = getDrawerConfidence(details);

  if (!confidence) {
    return null;
  }

  return (
    <ReliabilitySummaryCard
      amountLabel={summary?.amountLabel}
      amountValue={summary?.amount}
      className="mb-5"
      reliability={confidence}
      reliabilityLabel={`Fiabilité ${formatTaxEstimateConfidence(confidence)}`}
    >
      {summary?.description ?? formatDashboardReliabilitySummary()}
    </ReliabilitySummaryCard>
  );
}

function TaxDetailPanel({ detail }: { detail: DashboardTaxDetail }) {
  return (
    <article className="rounded-lg border border-border/80 bg-card/60 px-4 py-4">
      <div className="space-y-4">
        <div className="space-y-2">
          <h3 className="text-lg font-semibold tracking-tight text-zinc-100">
            {detail.label}
          </h3>
          <p className="text-sm leading-6 text-muted-foreground">
            {detail.reason}
          </p>
        </div>

        <TaxDetailReliabilitySummary detail={detail} />

        {detail.requirements && detail.requirements.length > 0 ? (
          <TaxDetailRequirements requirements={detail.requirements} />
        ) : null}
        {detail.inputs && detail.inputs.length > 0 ? (
          <TaxDetailInputs inputs={detail.inputs} />
        ) : null}
        <TaxDetailAssumptions detail={detail} />
        {detail.rule ? <TaxRuleSources rule={detail.rule} /> : null}
        {getDashboardTaxDetailActions(detail).length > 0 ? (
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
            {getDashboardTaxDetailActions(detail).map((action) => (
              <a
                href={action.href}
                key={action.href}
                className="font-medium text-white underline underline-offset-4 hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
              >
                {action.label}
              </a>
            ))}
          </div>
        ) : null}
      </div>
    </article>
  );
}

function TaxDetailReliabilitySummary({
  detail,
}: {
  detail: DashboardTaxDetail;
}) {
  if (!detail.confidence && !detail.amount) {
    return null;
  }

  if (!detail.confidence) {
    return null;
  }

  return (
    <ReliabilitySummaryCard
      amountLabel={detail.amountLabel}
      amountValue={detail.amount}
      className="py-3"
      reliability={detail.confidence}
      reliabilityLabel={`Fiabilité ${formatTaxEstimateConfidence(
        detail.confidence,
      )}`}
    />
  );
}

function TaxDetailRequirements({
  requirements,
}: {
  requirements: readonly string[];
}) {
  return (
    <div className="rounded-lg border border-amber-300/60 bg-amber-50 px-4 py-3 text-xs leading-5 dark:border-amber-300/30 dark:bg-amber-300/5">
      <span className="font-semibold uppercase tracking-[0.16em] text-amber-900 dark:text-amber-50">
        Données à compléter
      </span>
      <ul className="mt-2 list-disc space-y-1 pl-4">
        {requirements.map((requirement) => (
          <li key={requirement}>{requirement}</li>
        ))}
      </ul>
    </div>
  );
}

function TaxDetailInputs({
  inputs,
}: {
  inputs: readonly DashboardTaxDetailInput[];
}) {
  return (
    <div>
      <span className="text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-zinc-100">
        Données utilisées
      </span>
      <dl className="mt-2 grid grid-cols-1 gap-2">
        {inputs.map((input) => (
          <div
            className="rounded-lg border border-border/80 bg-app-surface-raised/80 px-3 py-2"
            key={input.label}
          >
            <dt className="flex items-center gap-1.5 text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-app-text-subtle">
              <span>{formatTaxDetailInputLabel(input.label)}</span>
              {isCostBasisInput(input.label) ? (
                <ResponsiveHelp
                  description={COST_BASIS_HELP}
                  label={formatTaxDetailInputLabel(input.label)}
                  contentClassName="normal-case tracking-normal"
                />
              ) : null}
            </dt>
            <dd className="mt-2 font-mono text-sm font-semibold tabular-nums text-zinc-100">
              {input.value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function TaxDetailAssumptions({ detail }: { detail: DashboardTaxDetail }) {
  const items = getTaxDetailAssumptionItems(detail);

  if (items.length === 0) {
    return null;
  }

  return (
    <div className="rounded-lg border border-border/80 bg-app-surface-raised/80 px-4 py-3">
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

/**
 * Converts an internal tax-rule id into display-safe dashboard metadata.
 *
 * @param ruleId Rule id returned by a tax estimate.
 * @returns Rule metadata for drawer display, or undefined when no rule applies.
 */
export function getDashboardTaxRuleDetail(
  ruleId: string | null,
  estimatedAt?: Date | undefined,
): DashboardTaxRuleDetail | undefined {
  const rule = getPortfolioTaxRuleConfig(ruleId);

  if (!rule) {
    return undefined;
  }

  return {
    estimatedAtLabel: estimatedAt ? formatUtcDate(estimatedAt) : null,
    effectiveFrom: rule.effectiveFrom,
    effectiveTo: rule.effectiveTo ?? null,
    isEffectiveOnEstimateDate: estimatedAt
      ? isPortfolioTaxRuleEffectiveOn(rule, estimatedAt)
      : null,
    label: rule.label,
    sourceNotes: rule.sourceNotes,
  };
}

/**
 * Builds the shared audit fields shown in dashboard fiscal detail drawers.
 *
 * @param input Tax estimate metadata and amount used to determine completeness.
 * @returns Dashboard detail fields for rule, scenario, status, confidence, and completeness.
 */
export function getDashboardTaxDetailAuditFields(input: {
  afterTaxAmountCents: number | null;
  confidence: TaxEstimateConfidence;
  estimatedAt?: Date | undefined;
  missingInputs: readonly TaxEstimateMissingInput[];
  ruleId: string | null;
  scenario: TaxEstimateScenario;
  status: TaxEstimateStatus;
}): DashboardTaxDetailAuditFields {
  return {
    confidence: input.confidence,
    rule: getDashboardTaxRuleDetail(input.ruleId, input.estimatedAt),
    scenario: input.scenario,
    status: input.status,
    taxDataCompleteness: getPortfolioTaxDataCompleteness({
      afterTaxAmountCents: input.afterTaxAmountCents,
      missingInputs: input.missingInputs,
      status: input.status,
    }),
  };
}

function TaxRuleSources({ rule }: { rule: DashboardTaxRuleDetail }) {
  return (
    <div className="rounded-lg border border-border/80 bg-app-surface-raised/80 px-4 py-3 text-xs leading-5">
      <span className="text-sm font-semibold text-zinc-100">
        Sources consultées
      </span>
      {rule.isEffectiveOnEstimateDate === false ? (
        <p className="mt-2 text-amber-200">
          Attention : cette règle n’est pas effective à la date d’estimation.
        </p>
      ) : null}
      <p className="mt-2 text-muted-foreground">
        Règle fiscale : {formatRulePeriod(rule)}
      </p>
      {rule.sourceNotes.length > 0 ? (
        <div className="mt-3">
          <ul className="divide-y divide-border/60">
            {rule.sourceNotes.map((sourceNote) => (
              <li
                className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0"
                key={`${sourceNote.label}-${sourceNote.url}`}
              >
                <a
                  className="font-medium text-white underline underline-offset-4 hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
                  href={sourceNote.url}
                  rel="noreferrer"
                  target="_blank"
                >
                  {sourceNote.label}
                </a>
                <span className="shrink-0 text-app-text-subtle">
                  {formatRuleDate(sourceNote.accessedAt)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

function formatDrawerEyebrow(details: readonly DashboardTaxDetail[]) {
  if (details.some((detail) => detail.status === 'not_estimable')) {
    return 'Non estimable';
  }

  if (details.some((detail) => detail.status === 'partial')) {
    return 'Estimation partielle';
  }

  return 'Estimation fiscale';
}

function getDrawerConfidence(details: readonly DashboardTaxDetail[]) {
  if (details.some((detail) => detail.confidence === 'low')) {
    return 'low';
  }

  if (details.some((detail) => detail.confidence === 'medium')) {
    return 'medium';
  }

  if (details.some((detail) => detail.confidence === 'high')) {
    return 'high';
  }

  return null;
}

function formatDashboardReliabilitySummary() {
  return "Le calcul donne un ordre de grandeur exploitable, mais il reste limité par l'historique incomplet des versements et des cessions.";
}

function getTaxDetailAssumptionItems(detail: DashboardTaxDetail) {
  const items: string[] = [];

  if (detail.scenario) {
    items.push(`Scénario : ${formatTaxEstimateScenario(detail.scenario)}.`);
  }

  if (detail.status) {
    items.push(`Statut : ${formatTaxEstimateStatus(detail.status)}.`);
  }

  if (detail.confidence) {
    items.push(
      `Fiabilité : ${formatTaxEstimateConfidence(detail.confidence)}.`,
    );
  }

  if (detail.taxDataCompleteness) {
    items.push(
      `Complétude des données fiscales : ${formatTaxDataCompleteness(
        detail.taxDataCompleteness,
      )}.`,
    );
  }

  if (detail.rule) {
    if (detail.rule.estimatedAtLabel) {
      items.push(`Date d’estimation : ${detail.rule.estimatedAtLabel}.`);
    }

    items.push(`Règle : ${formatRulePeriod(detail.rule)}.`);
  }

  return items;
}

function formatRulePeriod(rule: DashboardTaxRuleDetail) {
  return [
    rule.label,
    rule.effectiveFrom ? `depuis le ${formatRuleDate(rule.effectiveFrom)}` : '',
    rule.effectiveTo ? `jusqu’au ${formatRuleDate(rule.effectiveTo)}` : '',
  ]
    .filter(Boolean)
    .join(' ');
}

function formatTaxDetailInputLabel(label: string) {
  if (label === 'Valeur retenue des supports') {
    return 'Valeur retenue des placements';
  }

  if (label === 'Prix de revient retenu') {
    return 'Prix de revient';
  }

  return label;
}

function isCostBasisInput(label: string) {
  return label === 'Prix de revient retenu' || label === 'Prix de revient';
}

function formatRuleDate(value: string) {
  const [year, month, day] = value.split('-');

  if (!year || !month || !day) {
    return value;
  }

  return `${day}/${month}/${year}`;
}

function formatUtcDate(value: Date) {
  return [
    String(value.getUTCDate()).padStart(2, '0'),
    String(value.getUTCMonth() + 1).padStart(2, '0'),
    String(value.getUTCFullYear()),
  ].join('/');
}

function getDashboardTaxDetailActions(detail: DashboardTaxDetail) {
  if (detail.actions && detail.actions.length > 0) {
    if (detail.actions.length === 1) {
      return [{ ...detail.actions[0], label: 'Modifier' }];
    }

    return detail.actions;
  }

  return detail.href ? [{ href: detail.href, label: 'Modifier' }] : [];
}
