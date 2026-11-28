/**
 * @fileoverview Responsive financial register for active and archived
 * portfolio accounts.
 */

import { ArrowRight } from 'lucide-react';
import Link from 'next/link';

import {
  PORTFOLIO_ACCOUNT_CATEGORY_LABELS,
  PORTFOLIO_ACCOUNT_KIND_LABELS,
} from '@/lib/constants/portfolio';
import { getAccountRoute } from '@/lib/constants/routes';
import {
  formatMoneyCurrency,
  formatSignedMoneyCurrency,
} from '@/lib/formatters/money';
import type { PortfolioAccountSummary } from '@/lib/types/portfolio';

import type {
  PortfolioAccountCardMetrics,
  PortfolioAccountGroup,
} from '../_services/accounts-list-server-data';
import { DeletePortfolioAccountButton } from '../delete-portfolio-account-button';
import { PortfolioAccountKindIcon } from '../portfolio-account-kind-icon';
import { RestorePortfolioAccountButton } from '../restore-portfolio-account-button';

const ACCOUNT_VALUATION_DATE_FORMATTER = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
  year: 'numeric',
});
const ACCOUNT_GAIN_RATE_FORMATTER = new Intl.NumberFormat('fr-FR', {
  maximumFractionDigits: 1,
  minimumFractionDigits: 1,
  signDisplay: 'always',
  style: 'percent',
});

const ACTIVE_REGISTER_GRID_CLASS =
  'grid min-w-0 grid-cols-[minmax(0,1fr)_2.75rem] gap-x-3 gap-y-3 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)_2.75rem] min-[75rem]:grid-cols-[minmax(0,1.55fr)_minmax(0,0.75fr)_minmax(0,0.8fr)_minmax(0,0.65fr)_2rem] min-[75rem]:items-center min-[75rem]:gap-x-5';
const ARCHIVED_REGISTER_GRID_CLASS =
  'min-[90rem]:grid-cols-[minmax(0,1.55fr)_minmax(0,0.75fr)_minmax(0,0.8fr)_minmax(0,0.65fr)_2rem_minmax(0,1.5fr)]';

type RegisterLayoutBreakpoint = 'active' | 'archived';

export type PortfolioAccountRegisterProps = {
  accountGroups: PortfolioAccountGroup[];
  accountMetrics: Map<string, PortfolioAccountCardMetrics>;
  archivedAccountLinkedDataCounts: Map<string, number>;
  showsArchivedAccounts: boolean;
  getAccountHref?: (accountId: string) => string;
};

export type PortfolioAccountRegisterRowProps = {
  account: PortfolioAccountSummary;
  linkedDataCount: number;
  metrics: PortfolioAccountCardMetrics | null;
  showsArchivedAccounts: boolean;
  getAccountHref?: (accountId: string) => string;
};

/**
 * Renders accounts grouped by portfolio category as comparison-friendly rows.
 *
 * @param props Grouped accounts, metrics, deletion blockers, and current
 * archive view.
 * @returns Responsive account register sections.
 */
export function PortfolioAccountRegister({
  accountGroups,
  accountMetrics,
  archivedAccountLinkedDataCounts,
  showsArchivedAccounts,
  getAccountHref = getAccountRoute,
}: PortfolioAccountRegisterProps) {
  return (
    <div className="min-w-0 space-y-8">
      {accountGroups.map((group) => {
        const headingId = `account-register-${group.category.toLowerCase()}`;
        const groupCurrency = group.accounts[0]?.currency;
        const formattedLatestTotalValue =
          group.latestTotalValue !== null && groupCurrency
            ? formatMoneyCurrency(group.latestTotalValue, groupCurrency)
            : null;

        return (
          <section
            key={group.category}
            aria-labelledby={headingId}
            className="min-w-0 space-y-3"
          >
            <div className="flex min-w-0 items-baseline justify-between gap-3">
              <div className="flex min-w-0 items-baseline gap-2.5">
                <h2
                  id={headingId}
                  className="truncate text-base font-semibold text-foreground"
                >
                  {PORTFOLIO_ACCOUNT_CATEGORY_LABELS[group.category]}
                </h2>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {formatAccountCount(group.totalAccountCount)}
                </span>
              </div>
              {formattedLatestTotalValue ? (
                <span
                  aria-label="Valeur totale connue"
                  className="min-w-0 truncate font-mono text-sm font-semibold tabular-nums text-foreground"
                  title={formattedLatestTotalValue}
                >
                  {formattedLatestTotalValue}
                </span>
              ) : null}
            </div>

            <div className="min-w-0 overflow-visible rounded-none border-0 bg-transparent sm:overflow-hidden sm:rounded-2xl sm:border sm:border-border sm:bg-card">
              <RegisterHeader archived={showsArchivedAccounts} />
              <ul className="min-w-0 space-y-3 sm:space-y-0" role="list">
                {group.accounts.map((account) => (
                  <li
                    key={account.id}
                    className="min-w-0 overflow-hidden rounded-2xl border border-border bg-card sm:rounded-none sm:border-0 sm:border-b sm:border-border sm:last:border-b-0"
                  >
                    <PortfolioAccountRegisterRow
                      account={account}
                      linkedDataCount={
                        archivedAccountLinkedDataCounts.get(account.id) ?? 0
                      }
                      metrics={accountMetrics.get(account.id) ?? null}
                      showsArchivedAccounts={showsArchivedAccounts}
                      getAccountHref={getAccountHref}
                    />
                  </li>
                ))}
              </ul>
            </div>
          </section>
        );
      })}
    </div>
  );
}

/**
 * Renders one active account as a single link, or one archived account with
 * independently focusable detail and lifecycle controls.
 *
 * @param props Account display data and current archive view.
 * @returns One semantic register row.
 */
export function PortfolioAccountRegisterRow({
  account,
  linkedDataCount,
  metrics,
  showsArchivedAccounts,
  getAccountHref = getAccountRoute,
}: PortfolioAccountRegisterRowProps) {
  if (showsArchivedAccounts) {
    return (
      <div
        className={`grid min-w-0 ${ARCHIVED_REGISTER_GRID_CLASS} min-[90rem]:items-stretch`}
      >
        <AccountDetailLink
          account={account}
          className="min-[90rem]:col-span-5 min-[90rem]:grid-cols-subgrid"
          hidesMetricLabelsAt="archived"
          metrics={metrics}
          getAccountHref={getAccountHref}
        />
        <div
          aria-label={`Actions pour ${account.name}`}
          className="flex min-w-0 flex-wrap items-start gap-2 border-t border-border px-4 py-3 min-[90rem]:col-start-6 min-[90rem]:border-t-0 min-[90rem]:border-l"
          role="group"
        >
          <RestorePortfolioAccountButton accountId={account.id} />
          <DeletePortfolioAccountButton
            accountId={account.id}
            accountName={account.name}
            hasLinkedData={linkedDataCount > 0}
          />
        </div>
      </div>
    );
  }

  return (
    <AccountDetailLink
      account={account}
      metrics={metrics}
      getAccountHref={getAccountHref}
    />
  );
}

function RegisterHeader({ archived }: { archived: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={`${ACTIVE_REGISTER_GRID_CLASS} hidden border-b border-border bg-muted/35 px-4 py-2.5 text-xs font-medium text-muted-foreground ${
        archived
          ? `min-[90rem]:grid ${ARCHIVED_REGISTER_GRID_CLASS}`
          : 'min-[75rem]:grid'
      }`}
    >
      <span>Compte</span>
      <span className="text-right">Dernière valeur</span>
      <span className="text-right">Plus-value latente</span>
      <span>Valorisation</span>
      <span />
      {archived ? <span>Actions</span> : null}
    </div>
  );
}

function AccountDetailLink({
  account,
  className = '',
  hidesMetricLabelsAt = 'active',
  metrics,
  getAccountHref,
}: {
  account: PortfolioAccountSummary;
  className?: string;
  hidesMetricLabelsAt?: RegisterLayoutBreakpoint;
  metrics: PortfolioAccountCardMetrics | null;
  getAccountHref: (accountId: string) => string;
}) {
  return (
    <Link
      aria-label={`Ouvrir ${account.name}`}
      className={`${ACTIVE_REGISTER_GRID_CLASS} group min-h-16 px-4 py-3.5 transition-colors duration-200 ease-out hover:bg-app-accent-muted focus-visible:bg-app-accent-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-app-accent-soft active:bg-app-surface-active motion-reduce:transition-none ${className}`}
      href={getAccountHref(account.id)}
    >
      <AccountIdentity account={account} />
      <AccountLatestValue
        account={account}
        hidesMetricLabelsAt={hidesMetricLabelsAt}
        metrics={metrics}
      />
      <AccountUnrealizedGain
        account={account}
        hidesMetricLabelsAt={hidesMetricLabelsAt}
        metrics={metrics}
      />
      <AccountValuationDate
        hidesMetricLabelsAt={hidesMetricLabelsAt}
        metrics={metrics}
      />
      <span className="col-span-2 col-start-1 row-start-5 flex items-center justify-between border-t border-border/70 pt-3 text-sm font-semibold text-app-accent-soft sm:hidden">
        <span>Voir le compte</span>
        <ArrowRight
          aria-hidden="true"
          className="size-4 transition-transform duration-200 ease-out group-hover:translate-x-1 group-focus-visible:translate-x-1 motion-reduce:transform-none motion-reduce:transition-none"
        />
      </span>
      <span className="col-start-2 row-start-1 hidden size-11 items-center justify-center self-center justify-self-end text-muted-foreground transition-colors group-hover:text-app-accent-soft group-focus-visible:text-app-accent-soft sm:col-start-3 sm:flex min-[75rem]:col-start-5 min-[75rem]:size-6">
        <ArrowRight
          aria-hidden="true"
          className="size-4 transition-transform duration-200 ease-out group-hover:translate-x-1 group-focus-visible:translate-x-1 motion-reduce:transform-none motion-reduce:transition-none"
        />
      </span>
    </Link>
  );
}

function AccountIdentity({ account }: { account: PortfolioAccountSummary }) {
  const institution = account.institution ?? 'Établissement non renseigné';

  return (
    <div className="col-start-1 row-start-1 flex min-w-0 items-center gap-3 min-[75rem]:col-start-1 min-[75rem]:row-start-1">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-app-fill-strong text-muted-foreground transition-colors group-hover:text-app-accent-soft group-focus-visible:text-app-accent-soft">
        <PortfolioAccountKindIcon
          aria-hidden="true"
          className="size-4"
          kind={account.kind}
        />
      </span>
      <span className="min-w-0">
        <span
          className="block truncate text-sm font-semibold text-foreground transition-colors group-hover:text-app-accent-soft group-focus-visible:text-app-accent-soft motion-reduce:transition-none"
          title={account.name}
        >
          {account.name}
        </span>
        <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
          <span className="shrink-0">
            {PORTFOLIO_ACCOUNT_KIND_LABELS[account.kind]}
          </span>
          <span aria-hidden="true">·</span>
          <span className="truncate" title={institution}>
            {institution}
          </span>
        </span>
      </span>
    </div>
  );
}

function AccountLatestValue({
  account,
  hidesMetricLabelsAt,
  metrics,
}: {
  account: PortfolioAccountSummary;
  hidesMetricLabelsAt: RegisterLayoutBreakpoint;
  metrics: PortfolioAccountCardMetrics | null;
}) {
  const value =
    metrics?.latestTotalValue !== null &&
    metrics?.latestTotalValue !== undefined
      ? formatMoneyCurrency(metrics.latestTotalValue, account.currency)
      : '—';

  return (
    <RegisterMetric
      className="col-span-2 col-start-1 row-start-2 border-t border-border/70 pt-3 sm:col-span-1 sm:col-start-2 sm:row-start-1 sm:border-t-0 sm:pt-0 min-[75rem]:col-start-2 min-[75rem]:row-start-1"
      hidesLabelAt={hidesMetricLabelsAt}
      label="Dernière valeur"
      value={value}
    />
  );
}

function AccountUnrealizedGain({
  account,
  hidesMetricLabelsAt,
  metrics,
}: {
  account: PortfolioAccountSummary;
  hidesMetricLabelsAt: RegisterLayoutBreakpoint;
  metrics: PortfolioAccountCardMetrics | null;
}) {
  const amount = metrics?.unrealizedGainLossAmount;

  if (amount === null || amount === undefined) {
    return (
      <RegisterMetric
        className="col-span-2 col-start-1 row-start-3 border-t border-border/70 pt-3 sm:col-span-1 sm:col-start-2 sm:row-start-2 sm:border-t-0 sm:pt-0 min-[75rem]:col-start-3 min-[75rem]:row-start-1"
        detail="Non calculable"
        hidesLabelAt={hidesMetricLabelsAt}
        label="Plus-value latente"
        value="—"
      />
    );
  }

  const numericAmount = Number(amount);
  const tone =
    numericAmount > 0 ? 'positive' : numericAmount < 0 ? 'negative' : 'neutral';
  const rate = metrics?.unrealizedGainLossRate ?? null;

  return (
    <RegisterMetric
      className="col-span-2 col-start-1 row-start-3 border-t border-border/70 pt-3 sm:col-span-1 sm:col-start-2 sm:row-start-2 sm:border-t-0 sm:pt-0 min-[75rem]:col-start-3 min-[75rem]:row-start-1"
      detail={
        rate === null
          ? 'Taux indisponible'
          : ACCOUNT_GAIN_RATE_FORMATTER.format(rate)
      }
      hidesLabelAt={hidesMetricLabelsAt}
      label="Plus-value latente"
      tone={tone}
      value={formatSignedMoneyCurrency(numericAmount, account.currency)}
    />
  );
}

function AccountValuationDate({
  hidesMetricLabelsAt,
  metrics,
}: {
  hidesMetricLabelsAt: RegisterLayoutBreakpoint;
  metrics: PortfolioAccountCardMetrics | null;
}) {
  const value = metrics?.latestValuedAt
    ? `Valorisé au ${ACCOUNT_VALUATION_DATE_FORMATTER.format(
        metrics.latestValuedAt,
      )}`
    : 'Aucune valorisation';

  return (
    <div className="col-span-2 col-start-1 row-start-4 min-w-0 border-t border-border/70 pt-3 sm:col-span-1 sm:row-start-2 sm:border-t-0 sm:pt-0 min-[75rem]:col-start-4 min-[75rem]:row-start-1">
      <span
        className={`block text-[0.6875rem] font-medium text-muted-foreground ${getResponsiveLabelClassName(
          hidesMetricLabelsAt,
        )}`}
      >
        Valorisation
      </span>
      <span
        className="mt-0.5 block truncate text-xs text-muted-foreground min-[75rem]:mt-0"
        title={value}
      >
        {value}
      </span>
    </div>
  );
}

function RegisterMetric({
  className,
  detail,
  hidesLabelAt,
  label,
  tone = 'neutral',
  value,
}: {
  className: string;
  detail?: string;
  hidesLabelAt: RegisterLayoutBreakpoint;
  label: string;
  tone?: 'negative' | 'neutral' | 'positive';
  value: string;
}) {
  return (
    <div className={`min-w-0 text-left sm:text-right ${className}`}>
      <span
        className={`block text-[0.6875rem] font-medium text-muted-foreground ${getResponsiveLabelClassName(
          hidesLabelAt,
        )}`}
      >
        {label}
      </span>
      <span
        className={`mt-0.5 block truncate font-mono text-sm font-semibold tabular-nums min-[75rem]:mt-0 ${getMetricToneClassName(
          tone,
        )}`}
        title={value}
      >
        {value}
      </span>
      {detail ? (
        <span className="mt-0.5 block truncate text-[0.6875rem] text-muted-foreground">
          {detail}
        </span>
      ) : null}
    </div>
  );
}

function getMetricToneClassName(tone: 'negative' | 'neutral' | 'positive') {
  if (tone === 'positive') {
    return 'text-emerald-700 dark:text-emerald-300';
  }

  if (tone === 'negative') {
    return 'text-red-700 dark:text-red-300';
  }

  return 'text-foreground';
}

function formatAccountCount(count: number) {
  return `${count} ${count === 1 ? 'compte' : 'comptes'}`;
}

function getResponsiveLabelClassName(breakpoint: RegisterLayoutBreakpoint) {
  return breakpoint === 'archived'
    ? 'min-[90rem]:sr-only'
    : 'min-[75rem]:sr-only';
}
