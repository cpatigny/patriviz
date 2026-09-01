'use client';

/**
 * @fileoverview Consolidated wealth evolution chart for the authenticated dashboard.
 */

import { type Dispatch, type SetStateAction, useMemo, useState } from 'react';
import {
  Line,
  ReferenceDot,
  type TooltipContentProps,
  type TooltipValueType,
} from 'recharts';

import { ActionArrowLink } from '@/components/ui/action';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { ChartTooltip, type ChartConfig } from '@/components/ui/chart';
import {
  ChartSeriesSelector,
  reconcileChartSeriesSelection,
  type ChartSelectableSeries,
} from '@/components/ui/chart-series-selector';
import {
  formatMoneyChartCurrency,
  formatMoneyChartFullDate,
  MoneyChartNoDataInSelectedRange,
  MONEY_LINE_CHART_ANIMATION,
  MoneyChartTimeRangeSelector,
  MoneyChartLegend,
  MoneyChartLegendItem,
  MONEY_LINE_CHART_LINE_TYPE,
  MoneyLineChartFrame,
  MONEY_LINE_CHART_TOOLTIP_CURSOR,
  useCompactMoneyChartLayout,
  useMoneyChartRange,
} from '@/components/ui/money-chart';
import { useChartLineHover } from '@/components/ui/use-chart-line-hover';
import { APP_ROUTES } from '@/lib/constants/routes';
import { cn } from '@/lib/utils';

const TOTAL_WEALTH_CHART_COLOR = 'var(--accent)';
const EMPTY_ACCOUNT_SERIES_SELECTION: string[] = [];
const MAX_VISIBLE_ACCOUNT_SERIES = 3;
const MAX_VISIBLE_MOBILE_ACCOUNT_SERIES = 2;
const WEALTH_ACCOUNT_SERIES_COLOR_CLASSES =
  '[--wealth-account-series-1:#f97316] [--wealth-account-series-2:#0ea5e9] [--wealth-account-series-3:#d946ef] [--wealth-account-series-4:#f59e0b] [--wealth-account-series-5:#f43f5e] dark:[--wealth-account-series-1:#f97316] dark:[--wealth-account-series-2:#38bdf8] dark:[--wealth-account-series-3:#e879f9] dark:[--wealth-account-series-4:#facc15] dark:[--wealth-account-series-5:#fb7185]';
const WEALTH_ACCOUNT_SERIES_COLORS = [
  'var(--wealth-account-series-1)',
  'var(--wealth-account-series-2)',
  'var(--wealth-account-series-3)',
  'var(--wealth-account-series-4)',
  'var(--wealth-account-series-5)',
] as const;

export type DashboardWealthEvolutionTimelinePoint = {
  accounts: Array<{
    accountId: string;
    accountName: string;
    totalValue: string;
  }>;
  totalValue: string;
  valuedAt: Date;
};

type WealthEvolutionChartProps = {
  currency: string;
  timeline: DashboardWealthEvolutionTimelinePoint[];
};

type WealthEvolutionChartPoint = {
  accounts: DashboardWealthEvolutionTimelinePoint['accounts'];
  accountSeriesValues: WealthEvolutionAccountSeriesValue[];
  dateLabel: string;
  totalValue: number;
  valuedAt: number;
};

type WealthEvolutionAccountSeries = ChartSelectableSeries & {
  dataKey: string;
};

type WealthEvolutionAccountSeriesValue = WealthEvolutionAccountSeries & {
  value: number | null;
};

/**
 * Renders the consolidated portfolio value over time.
 *
 * @param currency Currency used by account valuations.
 * @param timeline Consolidated wealth timeline sorted newest first.
 * @returns A dashboard chart card or an empty-state card.
 */
export function WealthEvolutionChart({
  currency,
  timeline,
}: WealthEvolutionChartProps) {
  const chartLayout = useCompactMoneyChartLayout();
  const maxVisibleAccountSeries = chartLayout.isCompact
    ? MAX_VISIBLE_MOBILE_ACCOUNT_SERIES
    : MAX_VISIBLE_ACCOUNT_SERIES;
  const allAccountSeries = useMemo(
    () => getWealthEvolutionAccountSeries(timeline),
    [timeline],
  );
  const defaultSelectedAccountIds = EMPTY_ACCOUNT_SERIES_SELECTION;
  const [selectedAccountIds, setSelectedAccountIds] = useState<string[]>([]);
  const {
    customTimeRange,
    filteredTimeline,
    selectedTimeRange,
    setCustomTimeRange,
    setSelectedTimeRange,
  } = useMoneyChartRange(timeline);
  const { getLineHoverProps } = useChartLineHover();
  const effectiveSelectedAccountIds = useMemo(
    () =>
      reconcileChartSeriesSelection({
        availableSeries: allAccountSeries,
        defaultSelectedSeriesIds: defaultSelectedAccountIds,
        maxSelected: maxVisibleAccountSeries,
        selectedSeriesIds: selectedAccountIds,
      }),
    [
      allAccountSeries,
      defaultSelectedAccountIds,
      maxVisibleAccountSeries,
      selectedAccountIds,
    ],
  );
  const selectedAccountIdSet = useMemo(
    () => new Set(effectiveSelectedAccountIds),
    [effectiveSelectedAccountIds],
  );
  const accountSeries = allAccountSeries.filter((series) =>
    selectedAccountIdSet.has(series.id),
  );
  const chartData = useMemo(
    () => getWealthEvolutionChartData(filteredTimeline, accountSeries),
    [accountSeries, filteredTimeline],
  );
  const chartConfig = useMemo(
    () => getWealthEvolutionChartConfig(accountSeries),
    [accountSeries],
  );
  const visibleLatestPoint = chartData.at(-1);
  const latestUnfilteredPoint = timeline.at(0);

  if (!latestUnfilteredPoint) {
    return <WealthEvolutionEmptyState />;
  }
  const latestPoint =
    visibleLatestPoint ??
    getWealthEvolutionChartData([latestUnfilteredPoint], accountSeries).at(-1)!;

  return (
    <Card
      className={cn(
        'min-w-0 overflow-hidden px-5 py-5 sm:px-6',
        WEALTH_ACCOUNT_SERIES_COLOR_CLASSES,
      )}
    >
      <WealthEvolutionChartHeader
        currency={currency}
        customTimeRange={customTimeRange}
        latestPoint={latestPoint}
        selectedTimeRange={selectedTimeRange}
        onCustomTimeRangeChange={setCustomTimeRange}
        onTimeRangeChange={setSelectedTimeRange}
      />

      <WealthEvolutionSeriesSelector
        accountSeries={accountSeries}
        allAccountSeries={allAccountSeries}
        effectiveSelectedAccountIds={effectiveSelectedAccountIds}
        maxVisibleAccountSeries={maxVisibleAccountSeries}
        onSelectedAccountIdsChange={setSelectedAccountIds}
      />

      <WealthEvolutionChartBody
        accountSeries={accountSeries}
        chartConfig={chartConfig}
        chartData={chartData}
        currency={currency}
        getLineHoverProps={getLineHoverProps}
        visibleLatestPoint={visibleLatestPoint}
      />
      <WealthEvolutionChartLegend accountSeries={accountSeries} />
    </Card>
  );
}

function WealthEvolutionChartHeader({
  currency,
  customTimeRange,
  latestPoint,
  selectedTimeRange,
  onCustomTimeRangeChange,
  onTimeRangeChange,
}: {
  currency: string;
  customTimeRange: Parameters<
    typeof MoneyChartTimeRangeSelector
  >[0]['customRange'];
  latestPoint: WealthEvolutionChartPoint;
  selectedTimeRange: Parameters<typeof MoneyChartTimeRangeSelector>[0]['range'];
  onCustomTimeRangeChange: NonNullable<
    Parameters<typeof MoneyChartTimeRangeSelector>[0]['onCustomRangeChange']
  >;
  onTimeRangeChange: Parameters<
    typeof MoneyChartTimeRangeSelector
  >[0]['onRangeChange'];
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="space-y-2">
        <CardLabel size="md" className="whitespace-nowrap">
          Évolution du patrimoine
        </CardLabel>
        <CardTitle size="xl" className="font-mono tabular-nums">
          {formatMoneyChartCurrency(
            latestPoint.totalValue.toFixed(2),
            currency,
          )}
        </CardTitle>
        <CardDescription className="text-xs sm:text-sm">
          Dernier point : {latestPoint.dateLabel}
        </CardDescription>
      </div>
      <div className="flex flex-col items-start gap-3 sm:items-end">
        <MoneyChartTimeRangeSelector
          customRange={customTimeRange}
          label="Période du graphique patrimoine"
          onCustomRangeChange={onCustomTimeRangeChange}
          onRangeChange={onTimeRangeChange}
          range={selectedTimeRange}
        />
        <span className="hidden w-fit rounded-full border border-app-divider-accent-soft bg-app-accent-muted px-3 py-1 text-xs font-medium text-accent sm:inline-flex">
          {latestPoint.accounts.length} compte
          {latestPoint.accounts.length > 1 ? 's' : ''} valorisé
          {latestPoint.accounts.length > 1 ? 's' : ''}
        </span>
      </div>
    </div>
  );
}

function WealthEvolutionSeriesSelector({
  accountSeries,
  allAccountSeries,
  effectiveSelectedAccountIds,
  maxVisibleAccountSeries,
  onSelectedAccountIdsChange,
}: {
  accountSeries: WealthEvolutionAccountSeries[];
  allAccountSeries: WealthEvolutionAccountSeries[];
  effectiveSelectedAccountIds: string[];
  maxVisibleAccountSeries: number;
  onSelectedAccountIdsChange: Dispatch<SetStateAction<string[]>>;
}) {
  if (allAccountSeries.length === 0) {
    return null;
  }

  return (
    <ChartSeriesSelector
      align="start"
      allowEmpty
      availableSeries={allAccountSeries}
      className="mt-4"
      description={`Jusqu’à ${maxVisibleAccountSeries} comptes pour garder le graphique lisible.`}
      emptyMessage="Aucun compte trouvé."
      maxSelected={maxVisibleAccountSeries}
      onSelectedSeriesIdsChange={onSelectedAccountIdsChange}
      searchLabel="Rechercher un compte"
      searchPlaceholder="Rechercher un compte"
      selectedSeries={accountSeries}
      selectedSeriesIds={effectiveSelectedAccountIds}
      title="Choisir les comptes"
      triggerLabel="Comparer des comptes"
    />
  );
}

function WealthEvolutionChartBody({
  accountSeries,
  chartConfig,
  chartData,
  currency,
  getLineHoverProps,
  visibleLatestPoint,
}: {
  accountSeries: WealthEvolutionAccountSeries[];
  chartConfig: ChartConfig;
  chartData: WealthEvolutionChartPoint[];
  currency: string;
  getLineHoverProps: ReturnType<typeof useChartLineHover>['getLineHoverProps'];
  visibleLatestPoint: WealthEvolutionChartPoint | undefined;
}) {
  if (!visibleLatestPoint) {
    return <MoneyChartNoDataInSelectedRange className="min-h-[17.5rem]" />;
  }

  return (
    <MoneyLineChartFrame
      config={chartConfig}
      currency={currency}
      data={chartData}
      className="mt-5 h-[21rem] w-full sm:h-[18.5rem]"
    >
      <ChartTooltip
        cursor={MONEY_LINE_CHART_TOOLTIP_CURSOR}
        content={(props) => (
          <WealthEvolutionTooltip {...props} currency={currency} />
        )}
      />
      <Line
        activeDot={{ r: 6 }}
        dataKey="totalValue"
        dot={false}
        {...MONEY_LINE_CHART_ANIMATION}
        name="Patrimoine total"
        stroke="var(--color-totalValue)"
        strokeWidth={2}
        type={MONEY_LINE_CHART_LINE_TYPE}
      />
      {accountSeries.map((series) => (
        <Line
          key={series.dataKey}
          activeDot={{ r: 5 }}
          dataKey={series.dataKey}
          dot={false}
          {...getLineHoverProps(series.dataKey)}
          {...MONEY_LINE_CHART_ANIMATION}
          name={series.label}
          stroke={`var(--color-${series.dataKey})`}
          strokeDasharray="4 6"
          strokeOpacity={0.72}
          strokeWidth={1.5}
          type={MONEY_LINE_CHART_LINE_TYPE}
        />
      ))}
      <ReferenceDot
        fill="var(--color-totalValue)"
        r={4.5}
        stroke="var(--card)"
        strokeWidth={2}
        x={visibleLatestPoint.valuedAt}
        y={visibleLatestPoint.totalValue}
      />
    </MoneyLineChartFrame>
  );
}

function WealthEvolutionChartLegend({
  accountSeries,
}: {
  accountSeries: readonly WealthEvolutionAccountSeries[];
}) {
  return (
    <MoneyChartLegend>
      <MoneyChartLegendItem
        color={TOTAL_WEALTH_CHART_COLOR}
        label="Patrimoine total"
      />
      {accountSeries.map((series) => (
        <MoneyChartLegendItem
          key={series.id}
          color={series.color}
          label={series.label}
          dashed
        />
      ))}
    </MoneyChartLegend>
  );
}

function WealthEvolutionEmptyState() {
  return (
    <Card className="min-w-0 overflow-hidden px-6 py-8">
      <div className="max-w-2xl">
        <CardLabel size="md" className="whitespace-nowrap">
          Évolution du patrimoine
        </CardLabel>
        <CardTitle size="xl" className="mt-3">
          Votre graphique apparaîtra ici
        </CardTitle>
        <CardDescription size="lg" className="mt-3">
          Ajoutez une première valorisation sur un compte pour commencer à
          suivre l’évolution de votre patrimoine.
        </CardDescription>
        <div className="mt-6">
          <ActionArrowLink href={APP_ROUTES.accounts}>
            Voir les comptes
          </ActionArrowLink>
        </div>
      </div>
    </Card>
  );
}

function WealthEvolutionTooltip({
  active,
  currency,
  payload,
}: TooltipContentProps<TooltipValueType> & {
  currency: string;
}) {
  const point = payload?.[0]?.payload as WealthEvolutionChartPoint | undefined;

  if (!active || !point) {
    return null;
  }

  return (
    <div className="grid min-w-[16rem] gap-3 rounded-xl border border-border bg-card px-3 py-3 text-sm shadow-xl">
      <div>
        <p className="font-medium text-white">{point.dateLabel}</p>
        <p className="mt-1 text-xs text-muted-foreground">
          {point.accounts.length} compte
          {point.accounts.length > 1 ? 's' : ''} inclus
        </p>
      </div>
      <dl className="grid gap-2">
        <TooltipMetric
          color="var(--color-totalValue)"
          label="Patrimoine total"
          value={formatMoneyChartCurrency(
            point.totalValue.toFixed(2),
            currency,
          )}
        />
        {point.accountSeriesValues.map((account) =>
          account.value == null ? (
            <TooltipMetric
              key={account.id}
              color={`var(--color-${account.dataKey})`}
              label={account.label}
              muted
              unavailable
              value="Non valorisé"
            />
          ) : (
            <TooltipMetric
              key={account.id}
              color={`var(--color-${account.dataKey})`}
              label={account.label}
              muted
              value={formatMoneyChartCurrency(
                account.value.toFixed(2),
                currency,
              )}
            />
          ),
        )}
      </dl>
    </div>
  );
}

function TooltipMetric({
  color,
  label,
  muted = false,
  unavailable = false,
  value,
}: {
  color: string;
  label: string;
  muted?: boolean;
  unavailable?: boolean;
  value: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt
        className={`flex min-w-0 items-center gap-2 ${
          muted ? 'text-muted-foreground' : 'text-white'
        }`}
      >
        <span
          aria-hidden="true"
          className="size-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: color }}
        />
        <span className="truncate">{label}</span>
      </dt>
      <dd
        className={`font-mono text-xs font-medium tabular-nums ${
          unavailable ? 'text-muted-foreground' : 'text-white'
        }`}
      >
        {value}
      </dd>
    </div>
  );
}

function getWealthEvolutionChartData(
  timeline: readonly DashboardWealthEvolutionTimelinePoint[],
  accountSeries: readonly WealthEvolutionAccountSeries[],
): WealthEvolutionChartPoint[] {
  return [...timeline].reverse().map((point) => {
    const accountValuesById = new Map(
      point.accounts.map((account) => [
        account.accountId,
        Number(account.totalValue),
      ]),
    );
    const accountSeriesValues = accountSeries.map((series) => ({
      ...series,
      value: accountValuesById.get(series.id) ?? null,
    }));

    return {
      accounts: point.accounts,
      accountSeriesValues,
      dateLabel: formatMoneyChartFullDate(point.valuedAt),
      totalValue: Number(point.totalValue),
      valuedAt: point.valuedAt.getTime(),
      ...Object.fromEntries(
        accountSeriesValues.map((account) => [account.dataKey, account.value]),
      ),
    };
  });
}

function getWealthEvolutionAccountSeries(
  timeline: readonly DashboardWealthEvolutionTimelinePoint[],
): WealthEvolutionAccountSeries[] {
  const accounts = new Map<string, { label: string; value: number }>();

  for (const point of [...timeline].sort(
    (left, right) => right.valuedAt.getTime() - left.valuedAt.getTime(),
  )) {
    for (const account of point.accounts) {
      if (accounts.has(account.accountId)) {
        continue;
      }

      accounts.set(account.accountId, {
        label: account.accountName,
        value: Number(account.totalValue),
      });
    }
  }

  return [...accounts.entries()]
    .sort((left, right) => right[1].value - left[1].value)
    .map(([accountId, account], index) => ({
      color:
        WEALTH_ACCOUNT_SERIES_COLORS[
          index % WEALTH_ACCOUNT_SERIES_COLORS.length
        ]!,
      dataKey: `account_${index}`,
      id: accountId,
      label: account.label,
    }));
}

function getWealthEvolutionChartConfig(
  accountSeries: readonly WealthEvolutionAccountSeries[],
) {
  return {
    totalValue: {
      label: 'Patrimoine total',
      color: TOTAL_WEALTH_CHART_COLOR,
    },
    ...Object.fromEntries(
      accountSeries.map((series) => [
        series.dataKey,
        {
          color: series.color,
          label: series.label,
        },
      ]),
    ),
  } satisfies ChartConfig;
}
