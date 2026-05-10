'use client';

/**
 * @fileoverview Consolidated wealth evolution chart for the private dashboard.
 */

import { useMemo, useState } from 'react';
import type { DateRange } from 'react-day-picker';
import {
  CartesianGrid,
  Line,
  LineChart,
  XAxis,
  YAxis,
  type TooltipContentProps,
  type TooltipValueType,
} from 'recharts';

import { ActionArrowLink } from '@/components/ui/action';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import {
  ChartContainer,
  ChartTooltip,
  type ChartConfig,
} from '@/components/ui/chart';
import {
  ChartSeriesSelector,
  getDefaultChartSeriesSelection,
  reconcileChartSeriesSelection,
  type ChartSelectableSeries,
} from '@/components/ui/chart-series-selector';
import {
  filterMoneyChartTimelineByRange,
  formatMoneyChartCompactCurrency,
  formatMoneyChartCurrency,
  formatMoneyChartDate,
  formatMoneyChartFullDate,
  MONEY_LINE_CHART_MARGIN,
  MONEY_LINE_CHART_Y_AXIS_TICK_MARGIN,
  MONEY_LINE_CHART_Y_AXIS_WIDTH,
  MoneyChartNoDataInSelectedRange,
  MoneyChartTimeRangeSelector,
  MoneyChartLegend,
  MoneyChartLegendItem,
  type MoneyChartTimeRange,
  SELECTABLE_MONEY_CHART_SERIES_COLORS,
} from '@/components/ui/money-chart';
import { useChartLineHover } from '@/components/ui/use-chart-line-hover';
import { APP_ROUTES } from '@/lib/constants/routes';
import type { PortfolioWealthValuationTimelinePoint } from '@/lib/types/portfolio';

const TOTAL_WEALTH_CHART_COLOR = 'var(--accent)';
const MAX_VISIBLE_ACCOUNT_SERIES = 5;

type WealthEvolutionChartProps = {
  currency: string;
  timeline: PortfolioWealthValuationTimelinePoint[];
};

type WealthEvolutionChartPoint = {
  accounts: PortfolioWealthValuationTimelinePoint['accounts'];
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
  const allAccountSeries = useMemo(
    () => getWealthEvolutionAccountSeries(timeline),
    [timeline],
  );
  const defaultSelectedAccountIds = useMemo(
    () =>
      getDefaultChartSeriesSelection(
        allAccountSeries,
        MAX_VISIBLE_ACCOUNT_SERIES,
      ),
    [allAccountSeries],
  );
  const [selectedAccountIds, setSelectedAccountIds] = useState(
    () => defaultSelectedAccountIds,
  );
  const [selectedTimeRange, setSelectedTimeRange] =
    useState<MoneyChartTimeRange>('ALL');
  const [customTimeRange, setCustomTimeRange] = useState<
    DateRange | undefined
  >();
  const { getLineHoverProps } = useChartLineHover();
  const effectiveSelectedAccountIds = useMemo(
    () =>
      reconcileChartSeriesSelection({
        availableSeries: allAccountSeries,
        defaultSelectedSeriesIds: defaultSelectedAccountIds,
        maxSelected: MAX_VISIBLE_ACCOUNT_SERIES,
        selectedSeriesIds: selectedAccountIds,
      }),
    [allAccountSeries, defaultSelectedAccountIds, selectedAccountIds],
  );
  const selectedAccountIdSet = useMemo(
    () => new Set(effectiveSelectedAccountIds),
    [effectiveSelectedAccountIds],
  );
  const accountSeries = allAccountSeries.filter((series) =>
    selectedAccountIdSet.has(series.id),
  );
  const filteredTimeline = useMemo(
    () =>
      filterMoneyChartTimelineByRange(
        timeline,
        selectedTimeRange,
        customTimeRange,
      ),
    [customTimeRange, selectedTimeRange, timeline],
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
    <Card className="px-5 py-5 sm:px-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <CardLabel size="md" className="whitespace-nowrap">
            Évolution du patrimoine
          </CardLabel>
          <CardTitle size="xl">
            {formatMoneyChartCurrency(
              latestPoint.totalValue.toFixed(2),
              currency,
            )}
          </CardTitle>
          <CardDescription>
            Dernier point : {latestPoint.dateLabel}
          </CardDescription>
        </div>
        <div className="flex flex-col items-start gap-3 sm:items-end">
          <MoneyChartTimeRangeSelector
            customRange={customTimeRange}
            label="Période du graphique patrimoine"
            onCustomRangeChange={setCustomTimeRange}
            onRangeChange={setSelectedTimeRange}
            range={selectedTimeRange}
          />
          <span className="inline-flex w-fit rounded-full border border-app-divider-accent-soft bg-app-accent-muted px-3 py-1 text-xs font-medium text-accent">
            {latestPoint.accounts.length} compte
            {latestPoint.accounts.length > 1 ? 's' : ''} valorisé
            {latestPoint.accounts.length > 1 ? 's' : ''}
          </span>
        </div>
      </div>

      {allAccountSeries.length > MAX_VISIBLE_ACCOUNT_SERIES ? (
        <ChartSeriesSelector
          align="start"
          availableSeries={allAccountSeries}
          className="mt-4"
          description={`Jusqu’à ${MAX_VISIBLE_ACCOUNT_SERIES} comptes pour garder le graphique lisible.`}
          emptyMessage="Aucun compte trouvé."
          maxSelected={MAX_VISIBLE_ACCOUNT_SERIES}
          onSelectedSeriesIdsChange={setSelectedAccountIds}
          searchLabel="Rechercher un compte"
          searchPlaceholder="Rechercher un compte"
          selectedSeries={accountSeries}
          selectedSeriesIds={effectiveSelectedAccountIds}
          title="Choisir les comptes"
          triggerLabel="Comptes affichés"
        />
      ) : null}

      {visibleLatestPoint ? (
        <ChartContainer
          config={chartConfig}
          className="mt-5 h-[17.5rem] w-full"
        >
          <LineChart
            accessibilityLayer
            data={chartData}
            margin={MONEY_LINE_CHART_MARGIN}
          >
            <CartesianGrid vertical={false} strokeDasharray="4 6" />
            <XAxis
              axisLine={false}
              dataKey="valuedAt"
              domain={['dataMin', 'dataMax']}
              minTickGap={28}
              tickFormatter={(value) => formatMoneyChartDate(Number(value))}
              tickLine={false}
              type="number"
            />
            <YAxis
              axisLine={false}
              tickFormatter={(value) =>
                formatMoneyChartCompactCurrency(Number(value), currency)
              }
              tickMargin={MONEY_LINE_CHART_Y_AXIS_TICK_MARGIN}
              tickLine={false}
              width={MONEY_LINE_CHART_Y_AXIS_WIDTH}
            />
            <ChartTooltip
              cursor={{ stroke: 'var(--border)', strokeDasharray: '4 6' }}
              content={(props) => (
                <WealthEvolutionTooltip {...props} currency={currency} />
              )}
            />
            <Line
              activeDot={{ r: 6 }}
              dataKey="totalValue"
              dot={{ fill: 'var(--color-totalValue)' }}
              isAnimationActive={false}
              name="Patrimoine total"
              stroke="var(--color-totalValue)"
              strokeWidth={2}
              type="linear"
            />
            {accountSeries.map((series) => (
              <Line
                key={series.dataKey}
                activeDot={{ r: 5 }}
                dataKey={series.dataKey}
                dot={false}
                {...getLineHoverProps(series.dataKey)}
                isAnimationActive={false}
                name={series.label}
                stroke={`var(--color-${series.dataKey})`}
                strokeDasharray="4 6"
                type="linear"
              />
            ))}
          </LineChart>
        </ChartContainer>
      ) : (
        <MoneyChartNoDataInSelectedRange className="min-h-[17.5rem]" />
      )}
      <WealthEvolutionChartLegend accountSeries={accountSeries} />
    </Card>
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
    <Card className="px-6 py-8">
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
  timeline: readonly PortfolioWealthValuationTimelinePoint[],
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
  timeline: readonly PortfolioWealthValuationTimelinePoint[],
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
        SELECTABLE_MONEY_CHART_SERIES_COLORS[
          index % SELECTABLE_MONEY_CHART_SERIES_COLORS.length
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
