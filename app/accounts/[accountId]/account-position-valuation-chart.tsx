'use client';

/**
 * @fileoverview Position-level valuation chart for the account Positions tab.
 */

import { ChevronDown, X } from 'lucide-react';
import { useMemo, useState, type Dispatch, type SetStateAction } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  XAxis,
  YAxis,
  type TooltipContentProps,
  type TooltipValueType,
} from 'recharts';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import {
  ChartContainer,
  ChartTooltip,
  type ChartConfig,
} from '@/components/ui/chart';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import {
  formatMoneyChartCompactCurrency,
  formatMoneyChartCurrency,
  formatMoneyChartDate,
  formatMoneyChartFullDate,
  MoneyChartLegend,
  MoneyChartLegendItem,
} from '@/components/ui/money-chart';
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from '@/components/ui/popover';
import { StatusAlert } from '@/components/ui/status-alert';
import type { PortfolioAccountValuationTimelinePoint } from '@/lib/types/portfolio';
import { cn } from '@/lib/utils';

const POSITION_LINE_COLORS = [
  '#1f8f70',
  '#2fb894',
  '#7dd3bc',
  '#d1a85f',
  '#a8a29e',
  '#d6d3d1',
  '#b6a26f',
  '#74b8a4',
] as const;

const MAX_VISIBLE_POSITION_SERIES = 5;

type AccountPositionValuationChartProps = {
  currency: string;
  positionIds: string[];
  timeline: PortfolioAccountValuationTimelinePoint[];
};

type PositionValuationChartPoint = {
  dateLabel: string;
  positionSeriesValues: PositionValuationSeriesValue[];
  valuedAt: number;
};

type PositionValuationSeries = {
  color: string;
  dataKey: string;
  label: string;
  portfolioPositionId: string;
};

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
      allPositionSeries
        .slice(0, MAX_VISIBLE_POSITION_SERIES)
        .map((series) => series.portfolioPositionId),
    [allPositionSeries],
  );
  const [selectedPositionIds, setSelectedPositionIds] = useState(
    () => defaultSelectedPositionIds,
  );
  const [positionSearch, setPositionSearch] = useState('');
  const effectiveSelectedPositionIds = useMemo(
    () =>
      reconcileSelectedPositionIds({
        availableSeries: allPositionSeries,
        defaultSelectedPositionIds,
        selectedPositionIds,
      }),
    [allPositionSeries, defaultSelectedPositionIds, selectedPositionIds],
  );

  const selectedPositionIdSet = useMemo(
    () => new Set(effectiveSelectedPositionIds),
    [effectiveSelectedPositionIds],
  );
  const positionSeries = allPositionSeries.filter((series) =>
    selectedPositionIdSet.has(series.portfolioPositionId),
  );
  const chartData = useMemo(
    () => getPositionValuationChartData(timeline, positionSeries),
    [positionSeries, timeline],
  );
  const chartConfig = useMemo(
    () => getPositionValuationChartConfig(positionSeries),
    [positionSeries],
  );
  const hasSelectedPositionGaps = chartData.some((point) =>
    point.positionSeriesValues.some((position) => position.value == null),
  );
  const filteredPositionSeries = allPositionSeries.filter((series) =>
    series.label
      .toLocaleLowerCase('fr-FR')
      .includes(positionSearch.trim().toLocaleLowerCase('fr-FR')),
  );

  if (positionIds.length === 0) {
    return null;
  }

  if (chartData.length === 0 || allPositionSeries.length === 0) {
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

        {allPositionSeries.length > MAX_VISIBLE_POSITION_SERIES ? (
          <PositionSeriesSelector
            filteredPositionSeries={filteredPositionSeries}
            maxSelected={MAX_VISIBLE_POSITION_SERIES}
            onPositionSearchChange={setPositionSearch}
            onSelectedPositionIdsChange={setSelectedPositionIds}
            positionSearch={positionSearch}
            selectedPositionIds={effectiveSelectedPositionIds}
          />
        ) : null}
      </div>

      {hasSelectedPositionGaps ? (
        <StatusAlert
          className="mt-4"
          variant="warning"
          title="Données incomplètes"
          description="Certaines positions sélectionnées n’ont pas de valeur sur tous les points. Leur ligne s’interrompt aux dates où aucune valorisation n’est disponible."
        />
      ) : null}

      <ChartContainer config={chartConfig} className="mt-5 h-[16.25rem] w-full">
        <LineChart
          accessibilityLayer
          data={chartData}
          margin={{ bottom: 4, left: 4, right: 12, top: 12 }}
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
            tickMargin={14}
            tickLine={false}
            width={86}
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
              dot={{ fill: `var(--color-${series.dataKey})`, r: 3 }}
              isAnimationActive={false}
              name={series.label}
              stroke={`var(--color-${series.dataKey})`}
              strokeWidth={1.5}
              type="linear"
            />
          ))}
        </LineChart>
      </ChartContainer>

      <MoneyChartLegend>
        {positionSeries.map((series) => (
          <MoneyChartLegendItem
            key={series.dataKey}
            color={series.color}
            label={series.label}
          />
        ))}
      </MoneyChartLegend>

      {allPositionSeries.length > MAX_VISIBLE_POSITION_SERIES ? (
        <SelectedPositionBadges
          onSelectedPositionIdsChange={setSelectedPositionIds}
          selectedPositionIds={effectiveSelectedPositionIds}
          selectedPositionSeries={positionSeries}
        />
      ) : null}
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

function PositionSeriesSelector({
  filteredPositionSeries,
  maxSelected,
  onPositionSearchChange,
  onSelectedPositionIdsChange,
  positionSearch,
  selectedPositionIds,
}: {
  filteredPositionSeries: PositionValuationSeries[];
  maxSelected: number;
  onPositionSearchChange: (value: string) => void;
  onSelectedPositionIdsChange: Dispatch<SetStateAction<string[]>>;
  positionSearch: string;
  selectedPositionIds: string[];
}) {
  const selectedPositionIdSet = new Set(selectedPositionIds);
  const hasReachedLimit = selectedPositionIds.length >= maxSelected;

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button variant="outline" size="sm" className="w-fit self-start" />
        }
      >
        Positions affichées
        <span className="text-muted-foreground">
          {selectedPositionIds.length}/{maxSelected}
        </span>
        <ChevronDown data-icon="inline-end" />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[20rem] gap-3 p-3">
        <PopoverHeader>
          <PopoverTitle>Choisir les positions</PopoverTitle>
          <PopoverDescription>
            Jusqu’à {maxSelected} lignes pour garder le graphique lisible.
          </PopoverDescription>
        </PopoverHeader>
        <Input
          aria-label="Rechercher une position"
          placeholder="Rechercher une position"
          value={positionSearch}
          onChange={(event) => onPositionSearchChange(event.target.value)}
        />
        <div className="max-h-[16rem] space-y-1 overflow-y-auto pr-1">
          {filteredPositionSeries.length > 0 ? (
            filteredPositionSeries.map((series) => {
              const isSelected = selectedPositionIdSet.has(
                series.portfolioPositionId,
              );
              const isDisabled =
                (!isSelected && hasReachedLimit) ||
                (isSelected && selectedPositionIds.length === 1);

              return (
                <label
                  key={series.portfolioPositionId}
                  className={cn(
                    'flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-sm text-white transition-colors hover:bg-muted/70',
                    isDisabled && 'cursor-not-allowed opacity-60',
                  )}
                >
                  <Checkbox
                    checked={isSelected}
                    disabled={isDisabled}
                    onCheckedChange={(checked) =>
                      onSelectedPositionIdsChange((currentPositionIds) =>
                        toggleSelectedPositionId({
                          checked,
                          currentPositionIds,
                          maxSelected,
                          positionId: series.portfolioPositionId,
                        }),
                      )
                    }
                  />
                  <span
                    aria-hidden="true"
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: series.color }}
                  />
                  <span className="min-w-0 truncate">{series.label}</span>
                </label>
              );
            })
          ) : (
            <p className="px-2 py-3 text-sm text-muted-foreground">
              Aucune position trouvée.
            </p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function SelectedPositionBadges({
  onSelectedPositionIdsChange,
  selectedPositionIds,
  selectedPositionSeries,
}: {
  onSelectedPositionIdsChange: Dispatch<SetStateAction<string[]>>;
  selectedPositionIds: string[];
  selectedPositionSeries: PositionValuationSeries[];
}) {
  if (selectedPositionSeries.length === 0) {
    return null;
  }

  return (
    <div className="mt-4 flex flex-wrap gap-2">
      {selectedPositionSeries.map((series) => (
        <Badge
          key={series.portfolioPositionId}
          variant="surface"
          className="max-w-full gap-1.5"
        >
          <span
            aria-hidden="true"
            className="size-2 shrink-0 rounded-full"
            style={{ backgroundColor: series.color }}
          />
          <span className="truncate">{series.label}</span>
          {selectedPositionIds.length > 1 ? (
            <button
              type="button"
              aria-label={`Masquer ${series.label}`}
              className="rounded-full p-0.5 text-muted-foreground transition-colors hover:bg-muted hover:text-white focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              onClick={() =>
                onSelectedPositionIdsChange((currentPositionIds) =>
                  currentPositionIds.filter(
                    (positionId) => positionId !== series.portfolioPositionId,
                  ),
                )
              }
            >
              <X className="size-3" />
            </button>
          ) : null}
        </Badge>
      ))}
    </div>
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

function reconcileSelectedPositionIds({
  availableSeries,
  defaultSelectedPositionIds,
  selectedPositionIds,
}: {
  availableSeries: readonly PositionValuationSeries[];
  defaultSelectedPositionIds: readonly string[];
  selectedPositionIds: readonly string[];
}) {
  const availablePositionIds = new Set(
    availableSeries.map((series) => series.portfolioPositionId),
  );
  const nextSelectedPositionIds = selectedPositionIds
    .filter((positionId) => availablePositionIds.has(positionId))
    .slice(0, MAX_VISIBLE_POSITION_SERIES);

  return nextSelectedPositionIds.length > 0
    ? nextSelectedPositionIds
    : [...defaultSelectedPositionIds];
}

function toggleSelectedPositionId({
  checked,
  currentPositionIds,
  maxSelected,
  positionId,
}: {
  checked: boolean;
  currentPositionIds: readonly string[];
  maxSelected: number;
  positionId: string;
}) {
  if (checked) {
    return currentPositionIds.includes(positionId) ||
      currentPositionIds.length >= maxSelected
      ? [...currentPositionIds]
      : [...currentPositionIds, positionId];
  }

  return currentPositionIds.length <= 1
    ? [...currentPositionIds]
    : currentPositionIds.filter((selectedPositionId) => {
        return selectedPositionId !== positionId;
      });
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
      ...Object.fromEntries(
        positionSeriesValues.map((position) => [
          position.dataKey,
          position.value,
        ]),
      ),
    };
  });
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
      color: POSITION_LINE_COLORS[index % POSITION_LINE_COLORS.length]!,
      dataKey: `position_${index}`,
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
