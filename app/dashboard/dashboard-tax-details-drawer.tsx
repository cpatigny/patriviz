/**
 * @fileoverview Shared dashboard drawer for portfolio tax estimate details.
 */

import { X } from 'lucide-react';

import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from '@/components/ui/drawer';
import {
  getPortfolioTaxRuleConfig,
  isPortfolioTaxRuleEffectiveOn,
  type PortfolioTaxRuleSourceNote,
} from '@/lib/portfolio/portfolio-tax-rules';
import {
  formatTaxDataCompleteness,
  formatTaxEstimateConfidence,
  formatTaxEstimateScenario,
  formatTaxEstimateStatus,
} from '@/lib/portfolio/portfolio-tax-display';
import {
  getPortfolioTaxDataCompleteness,
  type TaxDataCompleteness,
  type TaxEstimateConfidence,
  type TaxEstimateMissingInput,
  type TaxEstimateScenario,
  type TaxEstimateStatus,
} from '@/lib/portfolio/portfolio-tax-estimates';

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
  value: string;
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

/**
 * Opens a readable side drawer for dashboard tax estimate details.
 *
 * @param props Drawer title, summary, trigger label, and detail rows.
 * @returns Dashboard tax detail drawer.
 */
export function DashboardTaxDetailsDrawer({
  description,
  details,
  title,
  triggerLabel,
}: {
  description: string;
  details: readonly DashboardTaxDetail[];
  title: string;
  triggerLabel: string;
}) {
  return (
    <Drawer direction="right">
      <DrawerTrigger className="font-medium text-white underline underline-offset-4 hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60">
        {triggerLabel}
      </DrawerTrigger>
      <DrawerContent className="w-full max-w-[min(100vw,34rem)] overflow-hidden border-border bg-card text-card-foreground sm:max-w-[34rem]">
        <DrawerHeader className="border-b border-border/70 px-5 py-5 text-left">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-2">
              <DrawerTitle className="text-lg font-semibold text-zinc-100">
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
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
          <ul className="space-y-3 text-sm leading-6 text-muted-foreground">
            {details.map((detail) => (
              <li
                className="rounded-lg border border-border/70 bg-muted/10 px-3 py-3"
                key={detail.label}
              >
                <div className="space-y-2">
                  <div>
                    <span className="font-medium text-white">
                      {detail.label}
                    </span>
                    <p className="mt-1 text-sm leading-6">{detail.reason}</p>
                  </div>
                  {detail.requirements && detail.requirements.length > 0 ? (
                    <div className="text-xs leading-5">
                      <span className="font-medium uppercase tracking-[0.14em] text-zinc-100">
                        Données à compléter
                      </span>
                      <ul className="mt-1 list-disc space-y-1 pl-4">
                        {detail.requirements.map((requirement) => (
                          <li key={requirement}>{requirement}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  {detail.inputs && detail.inputs.length > 0 ? (
                    <TaxDetailInputs inputs={detail.inputs} />
                  ) : null}
                  {detail.scenario ? (
                    <TaxDetailScenario scenario={detail.scenario} />
                  ) : null}
                  <TaxDetailReliability detail={detail} />
                  {detail.rule ? <TaxRuleDetail rule={detail.rule} /> : null}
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
                {detail.amount && detail.amountLabel ? (
                  <p className="mt-3 border-t border-border/60 pt-2 text-xs leading-5 text-muted-foreground">
                    {detail.amountLabel} :{' '}
                    <span className="font-mono font-medium tabular-nums text-zinc-100">
                      {detail.amount}
                    </span>
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      </DrawerContent>
    </Drawer>
  );
}

function TaxDetailInputs({
  inputs,
}: {
  inputs: readonly DashboardTaxDetailInput[];
}) {
  return (
    <div className="rounded-lg border border-border/60 bg-muted/20 px-3 py-2 text-xs leading-5">
      <span className="font-medium uppercase tracking-[0.14em] text-zinc-100">
        Données utilisées
      </span>
      <dl className="mt-1 space-y-1">
        {inputs.map((input) => (
          <div
            className="flex items-start justify-between gap-3"
            key={input.label}
          >
            <dt>{input.label}</dt>
            <dd className="text-right font-mono font-medium tabular-nums text-zinc-100">
              {input.value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function TaxDetailScenario({ scenario }: { scenario: TaxEstimateScenario }) {
  return (
    <div className="rounded-lg border border-border/60 bg-muted/20 px-3 py-2 text-xs leading-5">
      <span className="font-medium uppercase tracking-[0.14em] text-zinc-100">
        Scénario
      </span>
      <p className="mt-1">{formatTaxEstimateScenario(scenario)}</p>
    </div>
  );
}

function TaxDetailReliability({ detail }: { detail: DashboardTaxDetail }) {
  if (!detail.status && !detail.confidence && !detail.taxDataCompleteness) {
    return null;
  }

  return (
    <div className="rounded-lg border border-border/60 bg-muted/20 px-3 py-2 text-xs leading-5">
      <span className="font-medium uppercase tracking-[0.14em] text-zinc-100">
        Fiabilité
      </span>
      <div className="mt-1 space-y-1">
        {detail.status ? (
          <p>Statut : {formatTaxEstimateStatus(detail.status)}</p>
        ) : null}
        {detail.confidence ? (
          <p>Fiabilité : {formatTaxEstimateConfidence(detail.confidence)}</p>
        ) : null}
        {detail.taxDataCompleteness ? (
          <p>
            Complétude des données fiscales :{' '}
            {formatTaxDataCompleteness(detail.taxDataCompleteness)}
          </p>
        ) : null}
      </div>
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

function TaxRuleDetail({ rule }: { rule: DashboardTaxRuleDetail }) {
  return (
    <div className="rounded-lg border border-border/60 bg-muted/20 px-3 py-2 text-xs leading-5">
      <span className="font-medium uppercase tracking-[0.14em] text-zinc-100">
        Règle fiscale
      </span>
      <p className="mt-1">
        {rule.label}
        {rule.effectiveFrom
          ? ` depuis le ${formatRuleDate(rule.effectiveFrom)}`
          : ''}
        {rule.effectiveTo
          ? ` jusqu’au ${formatRuleDate(rule.effectiveTo)}`
          : ''}
      </p>
      {rule.estimatedAtLabel ? (
        <p className="mt-1">Date d’estimation : {rule.estimatedAtLabel}</p>
      ) : null}
      {rule.isEffectiveOnEstimateDate === false ? (
        <p className="mt-2 text-amber-200">
          Attention : cette règle n’est pas effective à la date d’estimation.
        </p>
      ) : null}
      {rule.sourceNotes.length > 0 ? (
        <div className="mt-2 space-y-1">
          <span className="font-medium text-zinc-100">Sources</span>
          <ul className="space-y-1">
            {rule.sourceNotes.map((sourceNote) => (
              <li key={`${sourceNote.label}-${sourceNote.url}`}>
                <a
                  className="text-white underline underline-offset-4 hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
                  href={sourceNote.url}
                  rel="noreferrer"
                  target="_blank"
                >
                  {sourceNote.label}
                </a>
                <span className="text-muted-foreground">
                  {' '}
                  consultée le {formatRuleDate(sourceNote.accessedAt)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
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
