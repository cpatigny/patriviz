'use client';

/**
 * @fileoverview Position-level valuation chart for the account Positions tab.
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
  MoneyChartLegend,
  MoneyChartLegendItem,
  MoneyChartNoDataInSelectedRange,
  MoneyChartTimeRangeSelector,
  type MoneyChartTimeRange,
  SELECTABLE_MONEY_CHART_SERIES_COLORS,
} from '@/components/ui/money-chart';
import { StatusAlert } from '@/components/ui/status-alert';
import type { PortfolioAccountValuationTimelinePoint } from '@/lib/types/portfolio';
import { cn } from '@/lib/utils';

const MAX_VISIBLE_POSITION_SERIES = 5;

type AccountPositionValuationChartProps = {
  currency: string;
  positionIds: string[];
  timeline: PortfolioAccountValuationTimelinePoint[];
};

type PositionValuationChartPoint = {
  dateLabel: string;
  positionSeriesValues: PositionValuationSeriesValue[];
  valuationCoverage: PortfolioAccountValuationTimelinePoint['valuationCoverage'];
  valuedAt: number;
};

type PositionValuationSeries = {
  color: string;
  dataKey: string;
  id: string;
  label: string;
  portfolioPositionId: string;
} & ChartSelectableSeries;

type PositionValuationSeriesValue = PositionValuationSeries & {
  value: number | null;
};

/**
 * Renders tracked positions as separate valuation lines.
 *
 * @param currency Account currency code.
 * @param positionIds Positions allowed in the active tab chart.
 * @param timeline Account valuation timeline sorted newest first.
 * @returns A position-level valuation chart or nothing without position data.
 */
export function AccountPositionValuationChart({
  currency,
  positionIds,
  timeline,
}: AccountPositionValuationChartProps) {
  const allPositionSeries = useMemo(
    () => getPositionValuationSeries(timeline, positionIds),
    [positionIds, timeline],
  );
  const defaultSelectedPositionIds = useMemo(
    () =>
      getDefaultChartSeriesSelection(
        allPositionSeries,
        MAX_VISIBLE_POSITION_SERIES,
      ),
    [allPositionSeries],
  );
  const [selectedPositionIds, setSelectedPositionIds] = useState(
    () => defaultSelectedPositionIds,
  );
  const [selectedTimeRange, setSelectedTimeRange] =
    useState<MoneyChartTimeRange>('ALL');
  const [customTimeRange, setCustomTimeRange] = useState<
    DateRange | undefined
  >();
  const effectiveSelectedPositionIds = useMemo(
    () =>
      reconcileChartSeriesSelection({
        availableSeries: allPositionSeries,
        defaultSelectedSeriesIds: defaultSelectedPositionIds,
        maxSelected: MAX_VISIBLE_POSITION_SERIES,
        selectedSeriesIds: selectedPositionIds,
      }),
    [allPositionSeries, defaultSelectedPositionIds, selectedPositionIds],
  );

  const selectedPositionIdSet = useMemo(
    () => new Set(effectiveSelectedPositionIds),
    [effectiveSelectedPositionIds],
  );
  const positionSeries = allPositionSeries.filter((series) =>
    selectedPositionIdSet.has(series.id),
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
    () => getPositionValuationChartData(filteredTimeline, positionSeries),
    [filteredTimeline, positionSeries],
  );
  const chartConfig = useMemo(
    () => getPositionValuationChartConfig(positionSeries),
    [positionSeries],
  );
  const latestUnfilteredPoint = timeline.at(0);
  const hasSelectedPositionGaps = chartData.some(
    hasExpectedSelectedPositionGap,
  );

  if (positionIds.length === 0) {
    return null;
  }

  if (!latestUnfilteredPoint || allPositionSeries.length === 0) {
    return <PositionValuationEmptyState />;
  }

  return (
    <Card className="px-5 py-5 sm:px-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <CardLabel size="md">Valorisation par position</CardLabel>
          <CardTitle size="xl">Positions suivies</CardTitle>
          <CardDescription>
            Évolution individuelle des positions valorisées sur ce compte.
          </CardDescription>
        </div>
        <MoneyChartTimeRangeSelector
          customRange={customTimeRange}
          label="Période du graphique par position"
          onCustomRangeChange={setCustomTimeRange}
          onRangeChange={setSelectedTimeRange}
          range={selectedTimeRange}
        />
      </div>

      {allPositionSeries.length > MAX_VISIBLE_POSITION_SERIES ? (
        <ChartSeriesSelector
          align="start"
          availableSeries={allPositionSeries}
          className="mt-4"
          description={`Jusqu’à ${MAX_VISIBLE_POSITION_SERIES} lignes pour garder le graphique lisible.`}
          emptyMessage="Aucune position trouvée."
          maxSelected={MAX_VISIBLE_POSITION_SERIES}
          onSelectedSeriesIdsChange={setSelectedPositionIds}
          searchLabel="Rechercher une position"
          searchPlaceholder="Rechercher une position"
          selectedSeries={positionSeries}
          selectedSeriesIds={effectiveSelectedPositionIds}
          title="Choisir les positions"
          triggerLabel="Positions affichées"
        />
      ) : null}

      {hasSelectedPositionGaps ? (
        <StatusAlert
          className="mt-4 rounded-xl"
          variant="warning"
          title="Données incomplètes"
          description="Certaines positions sélectionnées n’ont pas de valeur sur tous les points. Leur ligne s’interrompt aux dates où aucune valorisation n’est disponible."
        />
      ) : null}

      {chartData.length > 0 ? (
        <ChartContainer
          config={chartConfig}
          className="mt-5 h-[16.25rem] w-full"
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
                <PositionValuationTooltip {...props} currency={currency} />
              )}
            />
            {positionSeries.map((series) => (
              <Line
                key={series.dataKey}
                activeDot={{ r: 5 }}
                dataKey={series.dataKey}
                dot={{ fill: `var(--color-${series.dataKey})`, r: 2.5 }}
                isAnimationActive={false}
                name={series.label}
                stroke={`var(--color-${series.dataKey})`}
                strokeWidth={1.5}
                type="linear"
              />
            ))}
          </LineChart>
        </ChartContainer>
      ) : (
        <MoneyChartNoDataInSelectedRange />
      )}

      <MoneyChartLegend>
        {positionSeries.map((series) => (
          <MoneyChartLegendItem
            key={series.dataKey}
            color={series.color}
            label={series.label}
          />
        ))}
      </MoneyChartLegend>
    </Card>
  );
}

function PositionValuationEmptyState() {
  return (
    <Card className="px-5 py-5 sm:px-6">
      <div className="space-y-2">
        <CardLabel size="md">Valorisation par position</CardLabel>
        <CardTitle size="xl">Aucune position valorisée</CardTitle>
        <CardDescription>
          Ajoutez une valorisation pour afficher l’évolution individuelle de vos
          positions.
        </CardDescription>
      </div>
      <div className="mt-5 flex min-h-[16.25rem] items-center justify-center rounded-2xl border border-dashed border-border bg-background/40 px-6 text-center text-sm text-muted-foreground">
        Les lignes apparaîtront dès qu’au moins une position aura une valeur
        enregistrée.
      </div>
    </Card>
  );
}

function PositionValuationTooltip({
  active,
  currency,
  payload,
}: TooltipContentProps<TooltipValueType> & {
  currency: string;
}) {
  const point = payload?.[0]?.payload as
    | PositionValuationChartPoint
    | undefined;

  if (!active || !point) {
    return null;
  }

  return (
    <div className="grid min-w-[15rem] gap-3 rounded-xl border border-border bg-card px-3 py-3 text-sm shadow-xl">
      <p className="font-medium text-white">{point.dateLabel}</p>
      <dl className="grid gap-2">
        {point.positionSeriesValues.map((position) =>
          position.value == null ? (
            <TooltipMetric
              key={position.dataKey}
              color={`var(--color-${position.dataKey})`}
              label={position.label}
              unavailable
              value="Non valorisée"
            />
          ) : (
            <TooltipMetric
              key={position.dataKey}
              color={`var(--color-${position.dataKey})`}
              label={position.label}
              value={formatMoneyChartCurrency(
                position.value.toFixed(2),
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
  unavailable = false,
  value,
}: {
  color: string;
  label: string;
  unavailable?: boolean;
  value: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className="flex min-w-0 items-center gap-2 text-muted-foreground">
        <span
          aria-hidden="true"
          className="size-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: color }}
        />
        <span className="truncate">{label}</span>
      </dt>
      <dd
        className={cn(
          'font-mono text-xs font-medium tabular-nums',
          unavailable ? 'text-muted-foreground' : 'text-white',
        )}
      >
        {value}
      </dd>
    </div>
  );
}

function getPositionValuationChartData(
  timeline: readonly PortfolioAccountValuationTimelinePoint[],
  positionSeries: readonly PositionValuationSeries[],
): PositionValuationChartPoint[] {
  return [...timeline].reverse().map((point) => {
    const positionValuesById = new Map(
      point.positions.map((position) => [
        position.portfolioPositionId,
        Number(position.value),
      ]),
    );
    const positionSeriesValues = positionSeries.map((series) => ({
      ...series,
      value: positionValuesById.get(series.portfolioPositionId) ?? null,
    }));

    return {
      dateLabel: formatMoneyChartFullDate(point.valuedAt),
      positionSeriesValues,
      valuedAt: point.valuedAt.getTime(),
      valuationCoverage: point.valuationCoverage,
      ...Object.fromEntries(
        positionSeriesValues.map((position) => [
          position.dataKey,
          position.value,
        ]),
      ),
    };
  });
}

function hasExpectedSelectedPositionGap(point: PositionValuationChartPoint) {
  const expectedPositionIds = point.valuationCoverage.expectedPositionIds;

  if (!expectedPositionIds) {
    return point.positionSeriesValues.some(
      (position) => position.value == null,
    );
  }

  const expectedPositionIdSet = new Set(expectedPositionIds);

  return point.positionSeriesValues.some(
    (position) =>
      expectedPositionIdSet.has(position.portfolioPositionId) &&
      position.value == null,
  );
}

function getPositionValuationSeries(
  timeline: readonly PortfolioAccountValuationTimelinePoint[],
  positionIds: readonly string[],
): PositionValuationSeries[] {
  const visiblePositionIds = new Set(positionIds);
  const positions = new Map<string, { label: string; value: number }>();

  for (const point of [...timeline].sort(
    (left, right) => right.valuedAt.getTime() - left.valuedAt.getTime(),
  )) {
    for (const position of point.positions) {
      if (!visiblePositionIds.has(position.portfolioPositionId)) {
        continue;
      }

      if (positions.has(position.portfolioPositionId)) {
        continue;
      }

      positions.set(position.portfolioPositionId, {
        label: getPositionSeriesLabel(position),
        value: Number(position.value),
      });
    }
  }

  return [...positions.entries()]
    .sort((left, right) => right[1].value - left[1].value)
    .map(([portfolioPositionId, position], index) => ({
      color:
        SELECTABLE_MONEY_CHART_SERIES_COLORS[
          index % SELECTABLE_MONEY_CHART_SERIES_COLORS.length
        ]!,
      dataKey: `position_${index}`,
      id: portfolioPositionId,
      label: position.label,
      portfolioPositionId,
    }));
}

function getPositionSeriesLabel(
  position: PortfolioAccountValuationTimelinePoint['positions'][number],
) {
  return position.positionSymbol
    ? `${position.positionLabel} (${position.positionSymbol})`
    : position.positionLabel;
}

function getPositionValuationChartConfig(
  positionSeries: readonly PositionValuationSeries[],
) {
  return Object.fromEntries(
    positionSeries.map((series) => [
      series.dataKey,
      {
        color: series.color,
        label: series.label,
      },
    ]),
  ) satisfies ChartConfig;
}
