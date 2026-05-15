'use client';

/**
 * @fileoverview Dashboard allocation by French account family.
 */

import {
  Cell,
  Pie,
  PieChart,
  type TooltipContentProps,
  type TooltipValueType,
} from 'recharts';

import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import {
  ChartContainer,
  ChartTooltip,
  type ChartConfig,
} from '@/components/ui/chart';
import {
  formatMoneyChartCurrency,
  MONEY_ALLOCATION_CHART_COLORS,
} from '@/components/ui/money-chart';
import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import { formatMoneyCurrency } from '@/lib/formatters/money';
import type {
  PortfolioAccountKind,
  PortfolioWealthValuationTimelinePoint,
} from '@/lib/types/portfolio';

type AccountTypeAllocationCardProps = {
  currency: string;
  timeline: PortfolioWealthValuationTimelinePoint[];
};

type AccountTypeAllocationFamily =
  | 'bankSavings'
  | 'brokerage'
  | 'crypto'
  | 'employeeSavings'
  | 'lifeInsurance'
  | 'retirement';

type AccountTypeAllocationRow = {
  color: string;
  detail: string;
  family: AccountTypeAllocationFamily;
  label: string;
  percentage: number;
  totalValue: number;
};

const ACCOUNT_TYPE_ALLOCATION_LABELS = {
  bankSavings: 'Épargne bancaire',
  brokerage: 'Bourse',
  crypto: 'Crypto',
  employeeSavings: 'Épargne salariale',
  lifeInsurance: 'Assurance-vie',
  retirement: 'Épargne retraite',
} as const satisfies Record<AccountTypeAllocationFamily, string>;

const ACCOUNT_TYPE_ALLOCATION_DETAILS = {
  bankSavings: 'Livret A, LDDS, LEP, PEL, CEL, compte à terme, autre',
  brokerage: 'PEA, CTO',
  crypto: 'Comptes crypto',
  employeeSavings: 'PEE, PERCO / PERECO',
  lifeInsurance: 'Contrats d’assurance-vie',
  retirement: 'PER individuel',
} as const satisfies Record<AccountTypeAllocationFamily, string>;

const ALLOCATION_PERCENTAGE_FORMATTER = new Intl.NumberFormat('fr-FR', {
  maximumFractionDigits: 1,
  minimumFractionDigits: 0,
  style: 'percent',
});

/**
 * Shows the latest consolidated wealth split by account family.
 *
 * @param currency Currency used by dashboard valuations.
 * @param timeline Consolidated wealth timeline sorted newest first.
 * @returns Donut chart and readable allocation rows by account family.
 */
export function AccountTypeAllocationCard({
  currency,
  timeline,
}: AccountTypeAllocationCardProps) {
  const latestPoint = timeline.at(0);
  const allocationRows = latestPoint
    ? getAccountTypeAllocationRows(latestPoint)
    : [];
  const allocatedTotal = allocationRows.reduce(
    (total, row) => total + row.totalValue,
    0,
  );
  const hasValuationData = Boolean(latestPoint);
  const chartConfig = getAccountTypeAllocationChartConfig(allocationRows);

  return (
    <Card className="px-6 py-6">
      <div className="space-y-5">
        <div className="space-y-2">
          <CardLabel>Répartition</CardLabel>
          <CardTitle size="lg">Valeur par type de compte</CardTitle>
          <CardDescription>
            Vue consolidée de votre patrimoine par grande famille de comptes.
          </CardDescription>
        </div>

        {latestPoint && allocationRows.length > 0 ? (
          <div className="grid gap-5 min-[42rem]:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] min-[42rem]:items-center lg:grid-cols-1 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
            <div className="relative mx-auto w-full max-w-[18rem]">
              <ChartContainer
                config={chartConfig}
                className="relative z-10 mx-auto aspect-square h-auto w-full"
              >
                <PieChart>
                  <ChartTooltip
                    content={({ active, payload }) => (
                      <AccountTypeAllocationTooltip
                        active={active}
                        currency={currency}
                        payload={payload}
                      />
                    )}
                  />
                  <Pie
                    data={allocationRows}
                    dataKey="totalValue"
                    innerRadius="62%"
                    nameKey="label"
                    outerRadius="88%"
                    paddingAngle={1}
                    strokeWidth={0}
                  >
                    {allocationRows.map((row) => (
                      <Cell
                        key={row.family}
                        fill={`var(--color-${row.family})`}
                      />
                    ))}
                  </Pie>
                </PieChart>
              </ChartContainer>
              <div className="pointer-events-none absolute inset-0 z-0 flex flex-col items-center justify-center px-8 text-center">
                <span className="text-xs text-muted-foreground">Total</span>
                <span className="font-mono text-sm font-semibold text-white tabular-nums">
                  {formatMoneyCurrency(allocatedTotal.toFixed(2), currency)}
                </span>
              </div>
            </div>

            <div
              aria-label="Types de comptes dans la répartition"
              className="space-y-3"
              role="list"
            >
              {allocationRows.map((row) => (
                <AccountTypeAllocationItem
                  key={row.family}
                  currency={currency}
                  row={row}
                />
              ))}
            </div>
          </div>
        ) : hasValuationData ? (
          <AccountTypeAllocationUnavailableState />
        ) : (
          <AccountTypeAllocationEmptyState />
        )}
      </div>
    </Card>
  );
}

function AccountTypeAllocationTooltip({
  active,
  currency,
  payload,
}: Pick<TooltipContentProps<TooltipValueType, string>, 'active' | 'payload'> & {
  currency: string;
}) {
  const row = payload?.[0]?.payload as AccountTypeAllocationRow | undefined;

  if (!active || !row) {
    return null;
  }

  return (
    <div className="grid min-w-[13rem] gap-2 rounded-xl border border-border bg-card px-3 py-2 text-sm shadow-xl">
      <p className="font-medium text-white">{row.label}</p>
      <div className="flex items-center justify-between gap-4">
        <span className="text-muted-foreground">Valeur</span>
        <span className="font-mono text-xs font-medium text-white tabular-nums">
          {formatMoneyChartCurrency(row.totalValue, currency)}
        </span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-muted-foreground">Part</span>
        <span className="font-mono text-xs font-medium text-white tabular-nums">
          {formatAllocationPercentage(row.percentage)}
        </span>
      </div>
    </div>
  );
}

function AccountTypeAllocationItem({
  currency,
  row,
}: {
  currency: string;
  row: AccountTypeAllocationRow;
}) {
  return (
    <article className="space-y-1.5" role="listitem">
      <div className="flex items-start justify-between gap-4 text-sm">
        <div className="min-w-0">
          <p className="flex items-center gap-2 font-medium text-white">
            <span
              aria-hidden="true"
              className="size-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: row.color }}
            />
            <span className="truncate">{row.label}</span>
          </p>
          <p className="mt-1 text-xs text-muted-foreground">{row.detail}</p>
          <p className="mt-1 font-mono text-xs text-muted-foreground tabular-nums">
            {formatMoneyCurrency(row.totalValue.toFixed(2), currency)}
          </p>
        </div>
        <p className="shrink-0 font-mono text-sm font-medium tabular-nums text-zinc-300">
          {formatAllocationPercentage(row.percentage)}
        </p>
      </div>
      <div
        aria-label={`Part ${row.label}`}
        aria-valuemax={100}
        aria-valuemin={0}
        aria-valuenow={Math.round(row.percentage)}
        className="h-1.5 overflow-hidden rounded-full bg-muted"
        role="meter"
      >
        <div
          className="h-full rounded-full"
          style={{
            backgroundColor: row.color,
            width: `${Math.min(Math.max(row.percentage, 0), 100)}%`,
          }}
        />
      </div>
    </article>
  );
}

function AccountTypeAllocationEmptyState() {
  return (
    <p className="text-sm leading-6 text-muted-foreground">
      Ajoutez une valorisation ou un solde pour voir la répartition par type de
      compte.
    </p>
  );
}

function AccountTypeAllocationUnavailableState() {
  return (
    <div className="space-y-2 rounded-2xl border border-border bg-background/40 px-4 py-4">
      <p className="text-sm font-medium text-white">Répartition indisponible</p>
      <p className="text-sm leading-6 text-muted-foreground">
        Le total valorisé est nul ou négatif, donc les pourcentages par type ne
        peuvent pas être affichés de façon pertinente.
      </p>
    </div>
  );
}

function getAccountTypeAllocationRows(
  point: PortfolioWealthValuationTimelinePoint,
): AccountTypeAllocationRow[] {
  const totalValue = Number(point.totalValue);

  if (totalValue <= 0) {
    return [];
  }

  const totalsByFamily = new Map<AccountTypeAllocationFamily, number>();

  for (const account of point.accounts) {
    const accountValue = Number(account.totalValue);

    if (accountValue <= 0) {
      continue;
    }

    const family = getAccountTypeAllocationFamily(account.accountKind);
    totalsByFamily.set(
      family,
      (totalsByFamily.get(family) ?? 0) + accountValue,
    );
  }

  const allocatedTotal = totalValueOfPositiveAccounts(totalsByFamily);

  return [...totalsByFamily.entries()]
    .map(([family, totalValue], index) => ({
      color:
        MONEY_ALLOCATION_CHART_COLORS[
          index % MONEY_ALLOCATION_CHART_COLORS.length
        ]!,
      detail: ACCOUNT_TYPE_ALLOCATION_DETAILS[family],
      family,
      label: ACCOUNT_TYPE_ALLOCATION_LABELS[family],
      percentage: (totalValue / allocatedTotal) * 100,
      totalValue,
    }))
    .sort(
      (left, right) =>
        right.totalValue - left.totalValue ||
        left.label.localeCompare(right.label),
    )
    .map((row, index) => ({
      ...row,
      color:
        MONEY_ALLOCATION_CHART_COLORS[
          index % MONEY_ALLOCATION_CHART_COLORS.length
        ]!,
    }));
}

function totalValueOfPositiveAccounts(
  totalsByFamily: ReadonlyMap<AccountTypeAllocationFamily, number>,
) {
  return [...totalsByFamily.values()].reduce(
    (total, value) => total + value,
    0,
  );
}

function getAccountTypeAllocationFamily(
  accountKind: PortfolioAccountKind,
): AccountTypeAllocationFamily {
  if (
    accountKind === PORTFOLIO_ACCOUNT_KINDS.pea ||
    accountKind === PORTFOLIO_ACCOUNT_KINDS.brokerage
  ) {
    return 'brokerage';
  }

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.lifeInsurance) {
    return 'lifeInsurance';
  }

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.per) {
    return 'retirement';
  }

  if (
    accountKind === PORTFOLIO_ACCOUNT_KINDS.pee ||
    accountKind === PORTFOLIO_ACCOUNT_KINDS.perco
  ) {
    return 'employeeSavings';
  }

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.crypto) {
    return 'crypto';
  }

  return 'bankSavings';
}

function getAccountTypeAllocationChartConfig(
  rows: readonly AccountTypeAllocationRow[],
) {
  return Object.fromEntries(
    rows.map((row) => [
      row.family,
      {
        color: row.color,
        label: row.label,
      },
    ]),
  ) satisfies ChartConfig;
}

function formatAllocationPercentage(value: number) {
  return ALLOCATION_PERCENTAGE_FORMATTER.format(value / 100);
}
