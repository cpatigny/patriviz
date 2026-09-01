/**
 * @fileoverview First-screen financial cockpit for the authenticated dashboard.
 */

import {
  AlertTriangle,
  CircleCheck,
  Info,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import Link from 'next/link';

import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from '@/components/ui/drawer';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import type { ProfileSummary } from '@/lib/auth/profile';
import { formatFullUtcDate, formatMoneyCurrency } from '@/lib/formatters/money';
import { getPortfolioTaxMissingInputReasonSummary } from '@/lib/portfolio/tax/estimates/portfolio-tax-diagnostics';
import { cn } from '@/lib/utils';
import { APP_ROUTES } from '@/lib/constants/routes';

import {
  loadDashboardCompactAllocationServerData,
  loadDashboardCockpitServerData,
  loadDashboardKpiServerData,
  type DashboardCockpitServerData,
} from '../_services/dashboard-server-data';
import { DashboardKpiSectionView } from './dashboard-kpi-section';
import { DashboardMainWealthChart } from './dashboard-deferred-sections-charts';
import { DashboardCompactAllocationChart } from './dashboard-compact-allocation-chart';

type DashboardCockpitSectionProps = {
  currency: string;
  profile: ProfileSummary;
  secondaryDataPromise?: Promise<DashboardCockpitServerData> | undefined;
};

const ASSET_FAMILY_COLORS: Record<string, string> = {
  bonds: '#3b82f6',
  cash: '#34d399',
  crypto: '#8b5cf6',
  euroFunds: '#fbbf24',
  etf: '#06b6d4',
  funds: '#ec4899',
  other: '#94a3b8',
  realEstate: '#fb7185',
  stocks: '#f97316',
};

const PERFORMANCE_RATE_FORMATTER = new Intl.NumberFormat('fr-FR', {
  maximumFractionDigits: 1,
  minimumFractionDigits: 1,
  signDisplay: 'exceptZero',
  style: 'percent',
});

/**
 * Loads all first-screen slices concurrently and renders the cockpit.
 *
 * @param props Currency and authenticated profile scope.
 * @returns A responsive financial cockpit backed by existing dashboard data.
 */
export async function DashboardCockpitSection({
  currency,
  profile,
  secondaryDataPromise,
}: DashboardCockpitSectionProps) {
  const [kpiData, allocationData, secondaryData] = await Promise.all([
    loadDashboardKpiServerData(profile),
    loadDashboardCompactAllocationServerData(profile.id),
    secondaryDataPromise ?? loadDashboardCockpitServerData(profile),
  ]);

  return (
    <DashboardCockpitView
      allocationData={allocationData}
      currency={currency}
      kpiData={kpiData}
      secondaryData={secondaryData}
    />
  );
}

/** Renders the cockpit from already-loaded data, including public demo data. */
export function DashboardCockpitView({
  allocationData,
  currency,
  kpiData,
  secondaryData,
}: {
  allocationData: Awaited<
    ReturnType<typeof loadDashboardCompactAllocationServerData>
  >;
  currency: string;
  kpiData: Awaited<ReturnType<typeof loadDashboardKpiServerData>>;
  secondaryData: Awaited<ReturnType<typeof loadDashboardCockpitServerData>>;
}) {
  return (
    <div className="space-y-4 lg:space-y-5">
      <DashboardDataContext data={kpiData} />
      <DashboardKpiSectionView data={kpiData} showDetails={false} />

      <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(19rem,0.8fr)]">
        <section id="performance" className="min-w-0 scroll-mt-24">
          <DashboardMainWealthChart currency={currency} data={secondaryData} />
        </section>
        <DashboardReconciliationCard
          currency={currency}
          reconciliation={secondaryData.ytdReconciliation}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(18rem,0.78fr)_minmax(18rem,0.78fr)]">
        <DashboardContributorsCard
          currency={currency}
          rows={kpiData.unrealizedGainLossBreakdown}
        />
        <DashboardCompactAllocationCard
          currency={currency}
          data={allocationData.assetTypeAllocation}
        />
        <DashboardDataQualityCard
          estimatedAt={kpiData.estimatedAt}
          taxEstimateSummary={kpiData.taxEstimateSummary}
          valuationFreshness={kpiData.valuationFreshness}
        />
      </div>
    </div>
  );
}

function DashboardDataContext({
  data,
}: {
  data: Awaited<ReturnType<typeof loadDashboardKpiServerData>>;
}) {
  const valuedAt = data.currentWealth?.valuedAt;

  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground sm:text-sm">
      <span>
        {valuedAt
          ? `Données au ${formatFullUtcDate(valuedAt)}`
          : 'Données à compléter'}
      </span>
      <span aria-hidden="true" className="text-border">
        •
      </span>
      <span className="inline-flex items-center gap-1.5">
        <CircleCheck aria-hidden="true" className="size-4 text-accent" />
        {data.currentWealth?.valuedAccountsCount ?? 0} compte
        {(data.currentWealth?.valuedAccountsCount ?? 0) > 1 ? 's' : ''} valorisé
        {(data.currentWealth?.valuedAccountsCount ?? 0) > 1 ? 's' : ''}
      </span>
    </div>
  );
}

function DashboardReconciliationCard({
  currency,
  reconciliation,
}: {
  currency: string;
  reconciliation: Awaited<
    ReturnType<typeof loadDashboardCockpitServerData>
  >['ytdReconciliation'];
}) {
  return (
    <Card className="min-w-0 px-5 py-5 sm:px-6">
      <CardTitle size="lg">Ce qui a fait évoluer votre patrimoine</CardTitle>
      <CardDescription className="mt-2">
        Depuis le 1er janvier, distinguez les apports, les marchés, les revenus
        et les frais.
      </CardDescription>
      {reconciliation ? (
        <>
          <div
            className="mt-6 grid gap-4 rounded-2xl bg-app-accent-muted/60 p-4 sm:grid-cols-2"
            data-slot="ytd-summary"
          >
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.14em] text-accent">
                Performance YTD
              </p>
              <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-foreground">
                {reconciliation.performanceRate == null
                  ? '—'
                  : PERFORMANCE_RATE_FORMATTER.format(
                      reconciliation.performanceRate,
                    )}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Variation du patrimoine
              </p>
              <p className="mt-2 font-mono text-lg font-semibold tabular-nums text-foreground">
                {formatMoneyCurrency(reconciliation.variation, currency)}
              </p>
            </div>
          </div>
          <dl className="mt-5 space-y-4 border-t border-border pt-5">
            <ReconciliationRow
              currency={currency}
              label="Apports nets"
              value={reconciliation.netCashContributions}
            />
            <ReconciliationRow
              currency={currency}
              label="Effet de marché"
              value={reconciliation.marketEffect}
            />
            <ReconciliationRow
              currency={currency}
              label="Revenus"
              value={reconciliation.income}
            />
            <ReconciliationRow
              currency={currency}
              label="Frais"
              negative
              value={
                Number(reconciliation.fees) === 0
                  ? reconciliation.fees
                  : `-${reconciliation.fees}`
              }
            />
          </dl>
        </>
      ) : (
        <p className="mt-6 text-sm leading-6 text-muted-foreground">
          Une valeur de référence au début de la période et une valorisation
          récente sont nécessaires pour expliquer la variation YTD.
        </p>
      )}
    </Card>
  );
}

function ReconciliationRow({
  currency,
  label,
  negative = false,
  value,
}: {
  currency: string;
  label: string;
  negative?: boolean;
  value: string;
}) {
  const numericValue = Number(value);
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className="text-sm text-foreground">{label}</dt>
      <dd
        className={cn(
          'font-mono text-sm font-semibold tabular-nums',
          negative || numericValue < 0
            ? 'text-red-300'
            : numericValue > 0
              ? 'text-emerald-300'
              : 'text-foreground',
        )}
      >
        {formatMoneyCurrency(value, currency)}
      </dd>
    </div>
  );
}

function DashboardContributorsCard({
  currency,
  rows,
}: {
  currency: string;
  rows: Array<{
    accountId: string;
    accountName: string;
    grossValue: string;
    secondaryLabel: string;
  }>;
}) {
  const visibleRows = rows.slice(0, 6);
  return (
    <Card className="min-w-0 px-5 py-5 sm:px-6">
      <CardTitle size="lg">Principaux contributeurs</CardTitle>
      <CardDescription className="mt-2">
        Comptes qui contribuent le plus à la plus-value latente actuelle.
      </CardDescription>
      <div className="mt-5 space-y-3">
        {visibleRows.length > 0 ? (
          visibleRows.map((row) => {
            const positive = Number(row.grossValue) >= 0;
            const Icon = positive ? TrendingUp : TrendingDown;
            return (
              <div
                key={row.accountId}
                className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3"
              >
                <Icon
                  aria-hidden="true"
                  className={cn(
                    'size-4',
                    positive ? 'text-emerald-300' : 'text-red-300',
                  )}
                />
                <div className="min-w-0">
                  <p
                    className="truncate text-sm font-medium text-foreground"
                    title={row.accountName}
                  >
                    {row.accountName}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {row.secondaryLabel}
                  </p>
                </div>
                <span
                  className={cn(
                    'font-mono text-xs font-semibold tabular-nums',
                    positive ? 'text-emerald-300' : 'text-red-300',
                  )}
                >
                  {formatMoneyCurrency(row.grossValue, currency)}
                </span>
              </div>
            );
          })
        ) : (
          <p className="text-sm text-muted-foreground">
            Aucune plus-value mesurable pour le moment.
          </p>
        )}
      </div>
    </Card>
  );
}

function DashboardCompactAllocationCard({
  currency,
  data,
}: {
  currency: string;
  data: Awaited<
    ReturnType<typeof loadDashboardCompactAllocationServerData>
  >['assetTypeAllocation'];
}) {
  const families = data.families.slice(0, 5);
  return (
    <Card id="allocation" className="min-w-0 scroll-mt-24 px-5 py-5 sm:px-6">
      <CardTitle size="lg">Répartition du patrimoine</CardTitle>
      <div className="mt-5 grid items-center gap-5 sm:grid-cols-[9rem_minmax(0,1fr)] xl:grid-cols-1 2xl:grid-cols-[9rem_minmax(0,1fr)]">
        <DashboardCompactAllocationChart
          colors={ASSET_FAMILY_COLORS}
          currency={currency}
          families={families}
        />
        <div className="space-y-2.5">
          {families.map((family) => (
            <div
              key={family.family}
              className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 text-xs"
            >
              <span
                aria-hidden="true"
                className="size-2.5 rounded-full"
                style={{ backgroundColor: getAllocationColor(family.family) }}
              />
              <span className="truncate text-muted-foreground">
                {family.label}
              </span>
              <span className="font-mono tabular-nums text-foreground">
                {Math.round(family.percentage)} %
              </span>
            </div>
          ))}
        </div>
      </div>
      <div
        className="mt-5 flex items-baseline justify-between gap-4 border-t border-border pt-4"
        data-slot="allocation-total"
      >
        <span className="text-sm text-muted-foreground">Total réparti</span>
        <span className="text-right font-mono text-sm font-semibold tabular-nums text-foreground">
          {formatMoneyCurrency(data.totalValue.toFixed(2), currency)}
        </span>
      </div>
    </Card>
  );
}

function DashboardDataQualityCard({
  estimatedAt,
  taxEstimateSummary,
  valuationFreshness,
}: {
  estimatedAt: Date;
  taxEstimateSummary: Awaited<
    ReturnType<typeof loadDashboardKpiServerData>
  >['taxEstimateSummary'];
  valuationFreshness: Awaited<
    ReturnType<typeof loadDashboardKpiServerData>
  >['valuationFreshness'];
}) {
  const staleAccounts = valuationFreshness.staleAccounts;
  const issues = [
    staleAccounts.length > 0
      ? {
          label: 'Valorisations à actualiser',
          detail: `${staleAccounts.length} compte${staleAccounts.length > 1 ? 's' : ''} sans valorisation depuis plus de ${valuationFreshness.thresholdDays} jours.`,
          rows: staleAccounts.map((account) => ({
            detail: account.valuedAt
              ? `Dernière valorisation le ${formatFullUtcDate(account.valuedAt)}`
              : 'Aucune valorisation disponible',
            label: account.accountName,
            status: account.valuedAt
              ? formatValuationAge(
                  account.valuedAt,
                  valuationFreshness.observedAt,
                )
              : 'Jamais valorisé',
          })),
          actionHref: APP_ROUTES.accounts,
          actionLabel: 'Mettre à jour les valorisations',
        }
      : null,
    taxEstimateSummary?.hasPartialOrNonEstimableAccounts
      ? {
          label: 'Fiscalité partielle',
          detail: 'Certaines hypothèses fiscales restent à compléter.',
          rows: createPartialTaxRows(taxEstimateSummary),
          actionHref: `${APP_ROUTES.dashboard}?analysis=fiscalite#analyses`,
          actionLabel: 'Voir le détail fiscal',
        }
      : null,
  ].filter(
    (
      issue,
    ): issue is {
      label: string;
      detail: string;
      rows: DataQualityIssueRow[];
      actionHref: string;
      actionLabel: string;
    } => issue !== null,
  );
  return (
    <Card className="min-w-0 px-5 py-5 sm:px-6">
      <div className="flex items-start justify-between gap-3">
        <CardTitle size="lg">Qualité des données</CardTitle>
        <span
          className={cn(
            'text-xs font-medium',
            issues.length ? 'text-amber-500' : 'text-accent',
          )}
        >
          {issues.length ? `${issues.length} à vérifier` : 'À jour'}
        </span>
      </div>
      <div className="mt-5 space-y-3">
        {issues.length ? (
          issues.map((issue) => (
            <DataQualityIssueDrawer issue={issue} key={issue.label} />
          ))
        ) : (
          <p className="text-sm text-muted-foreground">
            Les données principales sont suffisamment récentes et complètes.
          </p>
        )}
      </div>
      <p className="mt-4 text-xs text-muted-foreground">
        Calcul fiscal actualisé le {formatFullUtcDate(estimatedAt)}
      </p>
    </Card>
  );
}

type DataQualityIssueRow = {
  detail: string;
  label: string;
  status?: string | undefined;
};

type DataQualityIssue = {
  actionHref: string;
  actionLabel: string;
  detail: string;
  label: string;
  rows: DataQualityIssueRow[];
};

function DataQualityIssueDrawer({ issue }: { issue: DataQualityIssue }) {
  return (
    <Drawer direction="right">
      <DrawerTrigger
        aria-label={`Pourquoi ${issue.label} ?`}
        className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg bg-amber-500/8 px-4 py-3 text-left transition-colors hover:bg-amber-500/12 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/40"
      >
        <span className="flex items-center gap-2 text-sm font-medium text-foreground">
          <AlertTriangle aria-hidden="true" className="size-4 text-amber-500" />
          {issue.label}
        </span>
        <Info aria-hidden="true" className="size-4 text-muted-foreground" />
      </DrawerTrigger>
      <DrawerContent className="w-full max-w-[min(100vw,36rem)] overflow-hidden border-border bg-card text-card-foreground sm:max-w-[36rem]">
        <DrawerHeader className="border-b border-border/70 px-5 py-5 text-left">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-2">
              <DrawerTitle className="text-xl font-semibold tracking-tight text-foreground">
                {issue.label}
              </DrawerTitle>
              <DrawerDescription className="leading-6 text-muted-foreground">
                {issue.detail}
              </DrawerDescription>
            </div>
            <DrawerClose
              aria-label={`Fermer ${issue.label}`}
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-border bg-app-fill text-muted-foreground transition hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
            >
              <X aria-hidden="true" className="size-4" />
            </DrawerClose>
          </div>
        </DrawerHeader>
        <ScrollArea
          className="min-h-0 flex-1"
          contentClassName="px-5 py-5"
          viewportClassName="pr-5"
        >
          <ul className="divide-y divide-border/70 overflow-hidden rounded-xl border border-border/70">
            {issue.rows.map((row) => (
              <li className="space-y-1 px-4 py-4" key={row.label}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <p className="font-medium text-foreground">{row.label}</p>
                  {row.status ? (
                    <p className="text-xs font-medium text-amber-500">
                      {row.status}
                    </p>
                  ) : null}
                </div>
                <p className="text-sm leading-5 text-muted-foreground">
                  {row.detail}
                </p>
              </li>
            ))}
          </ul>
          <p className="mt-5 text-sm leading-6 text-muted-foreground">
            Les indicateurs concernés restent signalés comme partiels tant que
            ces données ne sont pas complétées.
          </p>
          <ScrollBar />
        </ScrollArea>
        <div className="border-t border-border/70 px-5 py-4">
          <Link
            className="inline-flex min-h-10 w-full items-center justify-center rounded-lg bg-accent px-4 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
            href={issue.actionHref}
          >
            {issue.actionLabel}
          </Link>
        </div>
      </DrawerContent>
    </Drawer>
  );
}

function createPartialTaxRows(
  taxEstimateSummary: NonNullable<
    Awaited<ReturnType<typeof loadDashboardKpiServerData>>['taxEstimateSummary']
  >,
) {
  const affectedAccounts = taxEstimateSummary.accountEstimates.filter(
    (estimate) =>
      estimate.status === 'partial' || estimate.status === 'not_estimable',
  );

  if (affectedAccounts.length === 0) {
    return [
      {
        detail:
          'Le détail fiscal contient au moins une estimation incomplète ou non calculable.',
        label: 'Estimation fiscale',
      },
    ];
  }

  return affectedAccounts.map((estimate) => {
    const reason =
      getPortfolioTaxMissingInputReasonSummary(estimate.missingInputs) ??
      estimate.warnings[0] ??
      'données fiscales insuffisantes.';
    return {
      detail: reason,
      label: estimate.accountName ?? estimate.ruleLabel,
    };
  });
}

function formatValuationAge(valuedAt: Date, observedAt: Date) {
  const elapsedMilliseconds = Math.max(
    0,
    observedAt.getTime() - valuedAt.getTime(),
  );
  const elapsedDays = Math.floor(elapsedMilliseconds / (24 * 60 * 60 * 1000));

  return elapsedDays <= 1
    ? `Il y a ${elapsedDays} jour`
    : `Il y a ${elapsedDays} jours`;
}

function getAllocationColor(family: string) {
  return ASSET_FAMILY_COLORS[family] ?? ASSET_FAMILY_COLORS.other;
}
