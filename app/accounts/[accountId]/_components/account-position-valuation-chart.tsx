'use client';

/**
 * @fileoverview Position-level valuation chart for the account Positions tab.
 */

import { type Dispatch, type SetStateAction, useMemo, useState } from 'react';
import {
  Line,
  type TooltipContentProps,
  type TooltipValueType,
} from 'recharts';

import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { ChartTooltip, type ChartConfig } from '@/components/ui/chart';
import { Skeleton } from '@/components/ui/skeleton';
import {
  ChartSeriesSelector,
  getDefaultChartSeriesSelection,
  reconcileChartSeriesSelection,
  type ChartSelectableSeries,
} from '@/components/ui/chart-series-selector';
import {
  formatMoneyChartCurrency,
  formatMoneyChartFullDate,
  MoneyChartLegend,
  MoneyChartLegendItem,
  MONEY_LINE_CHART_LINE_TYPE,
  MoneyLineChartFrame,
  MONEY_LINE_CHART_TOOLTIP_CURSOR,
  MAX_SELECTABLE_MONEY_CHART_SERIES,
  MoneyChartNoDataInSelectedRange,
  MoneyChartTimeRangeSelector,
  SELECTABLE_MONEY_CHART_SERIES_COLORS,
  useMoneyChartRange,
} from '@/components/ui/money-chart';
import { StatusAlert } from '@/components/ui/status-alert';
import type {
  PortfolioAccountKind,
  PortfolioAccountValuationTimelinePoint,
} from '@/lib/types/portfolio';
import { cn } from '@/lib/utils';

import { getAccountDetailSubjectCopy } from './account-detail-copy';

const MAX_VISIBLE_POSITION_SERIES = MAX_SELECTABLE_MONEY_CHART_SERIES;

type AccountPositionValuationChartProps = {
  accountKind: PortfolioAccountKind;
  currency: string;
  positionIds: string[];
  timeline: PortfolioAccountValuationTimelinePoint[];
  timelineError?: string | null | undefined;
  timelineLoading?: boolean | undefined;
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
type AccountDetailSubjectCopy = ReturnType<typeof getAccountDetailSubjectCopy>;

/**
 * Renders tracked positions as separate valuation lines.
 *
 * @param accountKind Account kind used to adapt position/support copy.
 * @param currency Account currency code.
 * @param positionIds Positions allowed in the active tab chart.
 * @param timeline Account valuation timeline sorted newest first.
 * @returns A position-level valuation chart or nothing without position data.
 */
export function AccountPositionValuationChart({
  accountKind,
  currency,
  positionIds,
  timeline,
  timelineError,
  timelineLoading = false,
}: AccountPositionValuationChartProps) {
  const subjectCopy = getAccountDetailSubjectCopy(accountKind);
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
  const {
    customTimeRange,
    filteredTimeline,
    selectedTimeRange,
    setCustomTimeRange,
    setSelectedTimeRange,
  } = useMoneyChartRange(timeline);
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

  if (timelineLoading) {
    return <PositionValuationChartLoadingState accountKind={accountKind} />;
  }

  if (timelineError) {
    return (
      <PositionValuationChartErrorState
        accountKind={accountKind}
        message={timelineError}
      />
    );
  }

  if (!latestUnfilteredPoint || allPositionSeries.length === 0) {
    return <PositionValuationEmptyState subjectCopy={subjectCopy} />;
  }

  return (
    <Card className="px-5 py-5 sm:px-6">
      <PositionValuationChartHeader
        customTimeRange={customTimeRange}
        selectedTimeRange={selectedTimeRange}
        subjectCopy={subjectCopy}
        onCustomTimeRangeChange={setCustomTimeRange}
        onTimeRangeChange={setSelectedTimeRange}
      />

      <PositionValuationSeriesSelector
        allPositionSeries={allPositionSeries}
        effectiveSelectedPositionIds={effectiveSelectedPositionIds}
        positionSeries={positionSeries}
        subjectCopy={subjectCopy}
        onSelectedPositionIdsChange={setSelectedPositionIds}
      />

      <PositionValuationGapAlert
        hasSelectedPositionGaps={hasSelectedPositionGaps}
        subjectCopy={subjectCopy}
      />

      <PositionValuationChartBody
        chartConfig={chartConfig}
        chartData={chartData}
        currency={currency}
        positionSeries={positionSeries}
      />

      <PositionValuationLegend positionSeries={positionSeries} />
    </Card>
  );
}

function PositionValuationChartLoadingState({
  accountKind,
}: {
  accountKind: PortfolioAccountKind;
}) {
  const subjectCopy = getAccountDetailSubjectCopy(accountKind);

  return (
    <Card className="px-5 py-5 sm:px-6">
      <div className="space-y-5">
        <div className="space-y-3">
          <CardLabel size="md">Évolution des {subjectCopy.plural}</CardLabel>
          <Skeleton className="h-8 w-44" />
          <Skeleton className="h-4 w-full max-w-md" />
        </div>
        <Skeleton className="h-[17.5rem] w-full rounded-xl" />
      </div>
    </Card>
  );
}

function PositionValuationChartHeader({
  customTimeRange,
  selectedTimeRange,
  subjectCopy,
  onCustomTimeRangeChange,
  onTimeRangeChange,
}: {
  customTimeRange: Parameters<
    typeof MoneyChartTimeRangeSelector
  >[0]['customRange'];
  selectedTimeRange: Parameters<typeof MoneyChartTimeRangeSelector>[0]['range'];
  subjectCopy: AccountDetailSubjectCopy;
  onCustomTimeRangeChange: NonNullable<
    Parameters<typeof MoneyChartTimeRangeSelector>[0]['onCustomRangeChange']
  >;
  onTimeRangeChange: Parameters<
    typeof MoneyChartTimeRangeSelector
  >[0]['onRangeChange'];
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="space-y-2">
        <CardLabel size="md">Valorisation par {subjectCopy.singular}</CardLabel>
        <CardTitle size="xl">
          {formatFollowedSubjectsTitle(subjectCopy)}
        </CardTitle>
        <CardDescription>
          Évolution individuelle des{' '}
          {formatValuedPlural(subjectCopy.singular, subjectCopy.plural)} sur ce
          compte.
        </CardDescription>
      </div>
      <MoneyChartTimeRangeSelector
        customRange={customTimeRange}
        label={`Période du graphique par ${subjectCopy.singular}`}
        onCustomRangeChange={onCustomTimeRangeChange}
        onRangeChange={onTimeRangeChange}
        range={selectedTimeRange}
      />
    </div>
  );
}

function PositionValuationSeriesSelector({
  allPositionSeries,
  effectiveSelectedPositionIds,
  positionSeries,
  subjectCopy,
  onSelectedPositionIdsChange,
}: {
  allPositionSeries: PositionValuationSeries[];
  effectiveSelectedPositionIds: string[];
  positionSeries: PositionValuationSeries[];
  subjectCopy: AccountDetailSubjectCopy;
  onSelectedPositionIdsChange: Dispatch<SetStateAction<string[]>>;
}) {
  if (allPositionSeries.length <= MAX_VISIBLE_POSITION_SERIES) {
    return null;
  }

  const indefiniteArticle = subjectCopy.singular === 'position' ? 'une' : 'un';

  return (
    <ChartSeriesSelector
      align="start"
      availableSeries={allPositionSeries}
      className="mt-4"
      description={`Jusqu’à ${MAX_VISIBLE_POSITION_SERIES} lignes pour garder le graphique lisible.`}
      emptyMessage={formatNoSubjectFound(subjectCopy.singular)}
      maxSelected={MAX_VISIBLE_POSITION_SERIES}
      onSelectedSeriesIdsChange={onSelectedPositionIdsChange}
      searchLabel={`Rechercher ${indefiniteArticle} ${subjectCopy.singular}`}
      searchPlaceholder={`Rechercher ${indefiniteArticle} ${subjectCopy.singular}`}
      selectedSeries={positionSeries}
      selectedSeriesIds={effectiveSelectedPositionIds}
      title={`Choisir les ${subjectCopy.plural}`}
      triggerLabel={formatDisplayedSubjectsTrigger(subjectCopy)}
    />
  );
}

function PositionValuationGapAlert({
  hasSelectedPositionGaps,
  subjectCopy,
}: {
  hasSelectedPositionGaps: boolean;
  subjectCopy: AccountDetailSubjectCopy;
}) {
  if (!hasSelectedPositionGaps) {
    return null;
  }

  return (
    <StatusAlert
      className="mt-4 rounded-xl"
      variant="warning"
      title="Données incomplètes"
      description={`${formatSomeSelectedSubjects(subjectCopy.singular, subjectCopy.plural)} n’ont pas de valeur sur tous les points. Leur ligne s’interrompt aux dates où aucune valorisation n’est disponible.`}
    />
  );
}

function PositionValuationChartBody({
  chartConfig,
  chartData,
  currency,
  positionSeries,
}: {
  chartConfig: ChartConfig;
  chartData: PositionValuationChartPoint[];
  currency: string;
  positionSeries: PositionValuationSeries[];
}) {
  if (chartData.length === 0) {
    return <MoneyChartNoDataInSelectedRange />;
  }

  return (
    <MoneyLineChartFrame
      config={chartConfig}
      currency={currency}
      data={chartData}
    >
      <ChartTooltip
        cursor={MONEY_LINE_CHART_TOOLTIP_CURSOR}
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
          type={MONEY_LINE_CHART_LINE_TYPE}
        />
      ))}
    </MoneyLineChartFrame>
  );
}

function PositionValuationLegend({
  positionSeries,
}: {
  positionSeries: PositionValuationSeries[];
}) {
  return (
    <MoneyChartLegend>
      {positionSeries.map((series) => (
        <MoneyChartLegendItem
          key={series.dataKey}
          color={series.color}
          label={series.label}
        />
      ))}
    </MoneyChartLegend>
  );
}

function PositionValuationChartErrorState({
  accountKind,
  message,
}: {
  accountKind: PortfolioAccountKind;
  message: string;
}) {
  const subjectCopy = getAccountDetailSubjectCopy(accountKind);

  return (
    <Card className="px-5 py-5 sm:px-6">
      <div className="space-y-2">
        <CardLabel size="md">Évolution des {subjectCopy.plural}</CardLabel>
        <CardTitle size="lg">Graphique indisponible</CardTitle>
        <CardDescription>{message}</CardDescription>
      </div>
    </Card>
  );
}

function PositionValuationEmptyState({
  subjectCopy,
}: {
  subjectCopy: ReturnType<typeof getAccountDetailSubjectCopy>;
}) {
  return (
    <Card className="px-5 py-5 sm:px-6">
      <div className="space-y-2">
        <CardLabel size="md">Valorisation par {subjectCopy.singular}</CardLabel>
        <CardTitle size="xl">
          {formatNoValuedSubjectTitle(subjectCopy.singular)}
        </CardTitle>
        <CardDescription>
          Ajoutez une valorisation pour afficher l’évolution individuelle de vos
          {` ${subjectCopy.plural}.`}
        </CardDescription>
      </div>
      <div className="mt-5 flex min-h-[16.25rem] items-center justify-center rounded-2xl border border-dashed border-border bg-background/40 px-6 text-center text-sm text-muted-foreground">
        Les lignes apparaîtront dès qu’au moins{' '}
        {subjectCopy.singular === 'position' ? 'une' : 'un'}{' '}
        {subjectCopy.singular} aura une valeur enregistrée.
      </div>
    </Card>
  );
}

function formatNoValuedSubjectTitle(subject: string) {
  if (subject === 'position') {
    return 'Aucune position valorisée';
  }

  return `Aucun ${subject} valorisé`;
}

function formatNoSubjectFound(subject: string) {
  if (subject === 'position') {
    return 'Aucune position trouvée.';
  }

  return `Aucun ${subject} trouvé.`;
}

function formatFollowedSubjectsTitle(
  subjectCopy: ReturnType<typeof getAccountDetailSubjectCopy>,
) {
  if (subjectCopy.singular === 'position') {
    return 'Positions suivies';
  }

  return `${subjectCopy.capitalizedPlural} suivis`;
}

function formatDisplayedSubjectsTrigger(
  subjectCopy: ReturnType<typeof getAccountDetailSubjectCopy>,
) {
  if (subjectCopy.singular === 'position') {
    return 'Positions affichées';
  }

  return `${subjectCopy.capitalizedPlural} affichés`;
}

function formatValuedPlural(subject: string, plural: string) {
  if (subject === 'position') {
    return 'positions valorisées';
  }

  return `${plural} valorisés`;
}

function formatSomeSelectedSubjects(subject: string, plural: string) {
  if (subject === 'position') {
    return 'Certaines positions sélectionnées';
  }

  return `Certains ${plural} sélectionnés`;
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
