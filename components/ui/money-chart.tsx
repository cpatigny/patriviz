'use client';

/**
 * @fileoverview Shared presentation helpers for money-based charts.
 */

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import type { DateRange } from 'react-day-picker';
import {
  CartesianGrid,
  LineChart,
  XAxis,
  YAxis,
  type LineProps,
} from 'recharts';

import { Button } from '@/components/ui/button';
import { ChartContainer, type ChartConfig } from '@/components/ui/chart';
import { DateRangePicker } from '@/components/ui/date-range-picker';
import {
  formatCompactMoneyCurrency,
  formatCompactUtcDate,
  formatFullUtcDate,
  formatMoneyCurrency,
} from '@/lib/formatters/money';
import { cn } from '@/lib/utils';
import type { CurveType } from 'recharts/types/shape/Curve';

/**
 * Shared palette for optional money-chart lines that can be selected by users.
 *
 * The first five colors are intentionally distinct because selectable charts
 * cap visible optional series at five lines.
 */
export const SELECTABLE_MONEY_CHART_SERIES_COLORS = [
  '#f97316',
  '#38bdf8',
  '#e879f9',
  '#facc15',
  '#fb7185',
] as const;

export const MAX_SELECTABLE_MONEY_CHART_SERIES = 5;

/**
 * Shared palette for fixed allocation charts where more than five categories
 * can be visible at once.
 */
export const MONEY_ALLOCATION_CHART_COLORS = [
  '#2dd4bf',
  '#f97316',
  '#38bdf8',
  '#a78bfa',
  '#facc15',
  '#fb7185',
  '#84cc16',
  '#f472b6',
] as const;

/**
 * Shared inner spacing for money line charts.
 */
export const MONEY_LINE_CHART_MARGIN = {
  bottom: 4,
  left: 0,
  right: 12,
  top: 12,
} as const;
export const MONEY_LINE_CHART_COMPACT_MARGIN = {
  bottom: 4,
  left: 0,
  right: 6,
  top: 12,
} as const;

/**
 * Shared Y axis spacing for compact money labels.
 */
export const MONEY_LINE_CHART_Y_AXIS_WIDTH = 58;
export const MONEY_LINE_CHART_COMPACT_Y_AXIS_WIDTH = 8;
export const MONEY_LINE_CHART_Y_AXIS_TICK_MARGIN = 8;
export const MONEY_LINE_CHART_COMPACT_Y_AXIS_TICK_MARGIN = 0;
export const MONEY_LINE_CHART_TOOLTIP_CURSOR = {
  stroke: 'var(--border)',
  strokeDasharray: '4 6',
} as const;
export const MONEY_LINE_CHART_GRID_PROPS = {
  strokeDasharray: '2 8',
  strokeOpacity: 0.45,
  vertical: false,
} as const;
export const MONEY_LINE_CHART_LINE_TYPE: CurveType = 'monotone';

/** Shared curve entrance/update timing; auto respects SSR and reduced motion. */
export const MONEY_LINE_CHART_ANIMATION = {
  isAnimationActive: 'auto',
  animationBegin: 0,
  animationDuration: 900,
  animationEasing: 'ease-out',
} as const satisfies Pick<
  LineProps,
  | 'isAnimationActive'
  | 'animationBegin'
  | 'animationDuration'
  | 'animationEasing'
>;
const MONEY_LINE_CHART_SINGLE_POINT_DOMAIN_PADDING_MS = 24 * 60 * 60 * 1000;
const MONEY_LINE_CHART_Y_AXIS_DOMAIN_PADDING_RATIO = 0.08;
const MONEY_LINE_CHART_Y_AXIS_MIN_DOMAIN_PADDING = 1;
const COMPACT_MONEY_CHART_MEDIA_QUERY = '(max-width: 39.999rem)';

export type MoneyChartTimeRange = '1M' | '6M' | '1Y' | 'CUSTOM' | 'ALL';
export const DEFAULT_MONEY_CHART_TIME_RANGE: MoneyChartTimeRange = '1Y';

type MoneyChartTimelinePoint = {
  valuedAt: Date;
};

type MoneyLineChartFrameProps<TData extends object> = {
  children: ReactNode;
  className?: string;
  config: ChartConfig;
  currency: string;
  data: TData[];
};

const MONEY_CHART_TIME_RANGE_OPTIONS = [
  {
    label: '1M',
    months: 1,
    value: '1M',
  },
  {
    label: '6M',
    months: 6,
    value: '6M',
  },
  {
    label: '1A',
    months: 12,
    value: '1Y',
  },
  {
    label: 'Tout',
    months: null,
    value: 'ALL',
  },
] as const satisfies readonly {
  label: string;
  months: number | null;
  value: MoneyChartTimeRange;
}[];

/**
 * Filters dated chart timelines by a range ending at the latest known point.
 *
 * @param timeline Timeline points with a valuation date.
 * @param range Selected range to apply.
 * @param customRange Optional custom range used when range is CUSTOM.
 * @returns Timeline points within the selected range, preserving input order.
 */
export function filterMoneyChartTimelineByRange<
  T extends MoneyChartTimelinePoint,
>(
  timeline: readonly T[],
  range: MoneyChartTimeRange,
  customRange?: DateRange | undefined,
) {
  if (range === 'CUSTOM') {
    return filterMoneyChartTimelineByCustomRange(timeline, customRange);
  }

  const selectedRange = MONEY_CHART_TIME_RANGE_OPTIONS.find(
    (option) => option.value === range,
  );

  if (!selectedRange?.months || timeline.length === 0) {
    return [...timeline];
  }

  const latestTimestamp = Math.max(
    ...timeline.map((point) => point.valuedAt.getTime()),
  );
  const cutoff = new Date(latestTimestamp);
  const day = cutoff.getUTCDate();
  // Day zero of the following month avoids rolling a 31st into the next month.
  cutoff.setUTCMonth(cutoff.getUTCMonth() - selectedRange.months + 1, 0);
  cutoff.setUTCDate(Math.min(day, cutoff.getUTCDate()));

  return timeline.filter(
    (point) => point.valuedAt.getTime() >= cutoff.getTime(),
  );
}

/**
 * Stores a money chart range selection and returns the filtered timeline.
 *
 * @param timeline Timeline points with a valuation date.
 * @param initialRange Initial range selection.
 * @returns Range state, custom date state, and filtered timeline.
 */
export function useMoneyChartRange<T extends MoneyChartTimelinePoint>(
  timeline: readonly T[],
  initialRange: MoneyChartTimeRange = DEFAULT_MONEY_CHART_TIME_RANGE,
) {
  const [selectedTimeRange, setSelectedTimeRange] =
    useState<MoneyChartTimeRange>(initialRange);
  const [customTimeRange, setCustomTimeRange] = useState<
    DateRange | undefined
  >();
  const filteredTimeline = useMemo(
    () =>
      filterMoneyChartTimelineByRange(
        timeline,
        selectedTimeRange,
        customTimeRange,
      ),
    [customTimeRange, selectedTimeRange, timeline],
  );

  return {
    customTimeRange,
    filteredTimeline,
    selectedTimeRange,
    setCustomTimeRange,
    setSelectedTimeRange,
  };
}

function filterMoneyChartTimelineByCustomRange<
  T extends MoneyChartTimelinePoint,
>(timeline: readonly T[], range: DateRange | undefined) {
  if (!range?.from || !range.to || isSameLocalDay(range.from, range.to)) {
    return [...timeline];
  }

  const fromTimestamp = startOfLocalDay(range.from).getTime();
  const toTimestamp = endOfLocalDay(range.to).getTime();

  return timeline.filter((point) => {
    const timestamp = point.valuedAt.getTime();

    return timestamp >= fromTimestamp && timestamp <= toTimestamp;
  });
}

/**
 * Compact segmented selector used by money line charts.
 *
 * @param label Accessible label describing the filtered chart.
 * @param customRange Custom date range applied when range is CUSTOM.
 * @param onCustomRangeChange Callback fired when the custom range changes.
 * @param onRangeChange Callback fired when the selected range changes.
 * @param range Current selected range.
 * @returns A compact button group for common chart date ranges.
 */
export function MoneyChartTimeRangeSelector({
  customRange,
  label,
  onCustomRangeChange,
  onRangeChange,
  range,
}: {
  customRange?: DateRange | undefined;
  label: string;
  onCustomRangeChange?: (range: DateRange | undefined) => void;
  onRangeChange: (range: MoneyChartTimeRange) => void;
  range: MoneyChartTimeRange;
}) {
  return (
    <div
      aria-label={label}
      className="flex max-w-full flex-wrap gap-1 min-[30rem]:w-fit min-[30rem]:flex-nowrap min-[30rem]:rounded-xl min-[30rem]:border min-[30rem]:border-app-divider-accent-soft min-[30rem]:bg-card/70 min-[30rem]:p-1"
      role="group"
    >
      {MONEY_CHART_TIME_RANGE_OPTIONS.map((option) => (
        <Button
          key={option.value}
          aria-pressed={range === option.value}
          className={cn(
            'border border-border bg-card/70 px-2.5 py-1 text-xs text-[var(--app-chart-control-text)] hover:!border-transparent hover:!bg-[var(--app-chart-control-hover)] hover:!text-[var(--app-chart-control-hover-text)] min-[30rem]:border-0 min-[30rem]:bg-transparent',
            range === option.value &&
              '!border-app-divider-accent-soft !bg-app-accent-muted !text-accent hover:!border-app-divider-accent-soft hover:!bg-app-accent-muted hover:!text-accent min-[30rem]:!border-transparent',
          )}
          onClick={() => onRangeChange(option.value)}
          size="sm"
          type="button"
          variant="surfaceGhost"
        >
          {option.label}
        </Button>
      ))}
      {onCustomRangeChange ? (
        <DateRangePicker
          align="end"
          ariaLabel={`${label} personnalisée`}
          buttonClassName={cn(
            'max-w-full rounded-[min(var(--radius-md),0.75rem)] border border-border bg-card/70 px-2.5 py-1 text-xs leading-5 text-[var(--app-chart-control-text)] hover:!border-transparent hover:!bg-[var(--app-chart-control-hover)] hover:!text-[var(--app-chart-control-hover-text)] min-[30rem]:border-0 min-[30rem]:bg-transparent',
            range === 'CUSTOM' &&
              '!border-app-divider-accent-soft !bg-app-accent-muted !text-accent hover:!border-app-divider-accent-soft hover:!bg-app-accent-muted hover:!text-accent min-[30rem]:!border-transparent',
          )}
          clearLabel="Effacer la période personnalisée"
          placeholder="Perso"
          selected={customRange}
          onSelect={(selectedRange) => {
            onCustomRangeChange(selectedRange);
            onRangeChange(
              selectedRange?.from || selectedRange?.to ? 'CUSTOM' : 'ALL',
            );
          }}
        />
      ) : null}
    </div>
  );
}

/**
 * Empty chart body shown when a selected range contains no timeline point.
 *
 * @param className Optional sizing classes for the chart placeholder.
 * @returns A non-destructive empty range state that keeps chart controls mounted.
 */
export function MoneyChartNoDataInSelectedRange({
  className,
}: {
  className?: string;
}) {
  return (
    <div
      className={cn(
        'mt-5 flex min-h-[16.25rem] items-center justify-center rounded-2xl border border-dashed border-border bg-background/40 px-6 text-center text-sm text-muted-foreground',
        className,
      )}
    >
      Aucune donnée sur la période sélectionnée.
    </div>
  );
}

/**
 * Shared Recharts frame for money-based line charts.
 *
 * @param children Chart-specific lines, tooltip, and reference markers.
 * @param className Optional sizing classes applied to the chart container.
 * @param config shadcn chart config used to expose CSS variables for series.
 * @param currency ISO currency code used by the Y axis formatter.
 * @param data Already-shaped Recharts data points.
 * @returns A chart container with the common grid, X axis, and money Y axis.
 */
export function MoneyLineChartFrame<TData extends object>({
  children,
  className = 'mt-5 h-[21rem] w-full sm:h-[18.5rem]',
  config,
  currency,
  data,
}: MoneyLineChartFrameProps<TData>) {
  const chartLayout = useCompactMoneyChartLayout();

  return (
    <ChartContainer config={config} className={className}>
      <LineChart accessibilityLayer data={data} margin={chartLayout.margin}>
        <CartesianGrid {...MONEY_LINE_CHART_GRID_PROPS} />
        <MoneyLineChartXAxis />
        <MoneyLineChartYAxis
          compact={chartLayout.isCompact}
          currency={currency}
        />
        {children}
      </LineChart>
    </ChartContainer>
  );
}

/**
 * Shared date X axis for money line charts.
 *
 * @returns A numeric timestamp axis formatted as compact French dates.
 */
export function MoneyLineChartXAxis() {
  return (
    <XAxis
      axisLine={false}
      dataKey="valuedAt"
      domain={getMoneyLineChartXAxisDomain}
      minTickGap={28}
      tickFormatter={(value) => formatMoneyChartDate(Number(value))}
      tickLine={false}
      type="number"
    />
  );
}

function getMoneyLineChartXAxisDomain([dataMin, dataMax]: readonly [
  number,
  number,
]): readonly [number, number] {
  if (dataMin !== dataMax) {
    return [dataMin, dataMax];
  }

  return [
    dataMin - MONEY_LINE_CHART_SINGLE_POINT_DOMAIN_PADDING_MS,
    dataMax + MONEY_LINE_CHART_SINGLE_POINT_DOMAIN_PADDING_MS,
  ];
}

/**
 * Shared compact money Y axis for line charts.
 *
 * @param currency ISO currency code used to format compact tick values.
 * @returns A right-sized Y axis with compact French money labels.
 */
export function MoneyLineChartYAxis({
  compact = false,
  currency,
}: {
  compact?: boolean;
  currency: string;
}) {
  return (
    <YAxis
      axisLine={false}
      tickFormatter={(value) =>
        formatMoneyChartCompactCurrency(Number(value), currency)
      }
      tickMargin={
        compact
          ? MONEY_LINE_CHART_COMPACT_Y_AXIS_TICK_MARGIN
          : MONEY_LINE_CHART_Y_AXIS_TICK_MARGIN
      }
      tickLine={false}
      width={
        compact
          ? MONEY_LINE_CHART_COMPACT_Y_AXIS_WIDTH
          : MONEY_LINE_CHART_Y_AXIS_WIDTH
      }
      domain={getMoneyLineChartYAxisDomain}
      {...(compact ? { tick: false } : {})}
    />
  );
}

/**
 * Builds a Y axis domain around the actual visible data range.
 *
 * @param domain Recharts data min and max.
 * @returns Padded domain that does not force zero into the chart.
 */
export function getMoneyLineChartYAxisDomain([dataMin, dataMax]: readonly [
  number,
  number,
]): readonly [number, number] {
  if (!Number.isFinite(dataMin) || !Number.isFinite(dataMax)) {
    return [0, 1];
  }

  const range = Math.abs(dataMax - dataMin);
  const padding = Math.max(
    range * MONEY_LINE_CHART_Y_AXIS_DOMAIN_PADDING_RATIO,
    MONEY_LINE_CHART_Y_AXIS_MIN_DOMAIN_PADDING,
  );

  if (dataMin === dataMax) {
    const singleValuePadding = Math.max(Math.abs(dataMin) * 0.08, padding);

    return [dataMin - singleValuePadding, dataMax + singleValuePadding];
  }

  return [dataMin - padding, dataMax + padding];
}

/**
 * Tracks whether money charts should use their mobile plotting layout.
 *
 * @returns Compact axis and margin settings for narrow screens.
 */
export function useCompactMoneyChartLayout() {
  const [isCompact, setIsCompact] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) {
      return;
    }

    const mediaQueryList = window.matchMedia(COMPACT_MONEY_CHART_MEDIA_QUERY);
    const updateCompactState = () => setIsCompact(mediaQueryList.matches);

    updateCompactState();
    mediaQueryList.addEventListener('change', updateCompactState);

    return () => {
      mediaQueryList.removeEventListener('change', updateCompactState);
    };
  }, []);

  return {
    isCompact,
    margin: isCompact
      ? MONEY_LINE_CHART_COMPACT_MARGIN
      : MONEY_LINE_CHART_MARGIN,
  };
}

function startOfLocalDay(value: Date) {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate());
}

function endOfLocalDay(value: Date) {
  return new Date(
    value.getFullYear(),
    value.getMonth(),
    value.getDate(),
    23,
    59,
    59,
    999,
  );
}

function isSameLocalDay(left: Date, right: Date) {
  return (
    left.getFullYear() === right.getFullYear() &&
    left.getMonth() === right.getMonth() &&
    left.getDate() === right.getDate()
  );
}

/**
 * Formats a dated chart tick with compact French day/month/year display.
 *
 * @param timestamp UTC timestamp in milliseconds.
 * @returns Localized day/month/two-digit-year label.
 */
export function formatMoneyChartDate(timestamp: number) {
  return formatCompactUtcDate(timestamp);
}

/**
 * Formats a full UTC date for chart headings and tooltips.
 *
 * @param value Date to format.
 * @returns Localized day/month/year label.
 */
export function formatMoneyChartFullDate(value: Date) {
  return formatFullUtcDate(value);
}

/**
 * Formats a money amount with the requested account currency.
 *
 * @param amount Decimal string or number to format.
 * @param currency ISO currency code.
 * @returns Localized currency amount.
 */
export function formatMoneyChartCurrency(
  amount: number | string,
  currency: string,
) {
  return formatMoneyCurrency(amount, currency);
}

/**
 * Formats a compact money amount for chart axes.
 *
 * @param value Numeric money value.
 * @param currency ISO currency code.
 * @returns Localized compact currency amount.
 */
export function formatMoneyChartCompactCurrency(
  value: number,
  currency: string,
) {
  return formatCompactMoneyCurrency(value, currency);
}

/**
 * Shared legend row for money charts.
 *
 * @param props Legend item color, label, and stroke style.
 * @returns A compact legend label with a matching line sample.
 */
export function MoneyChartLegend({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-zinc-200',
        className,
      )}
    >
      {children}
    </div>
  );
}

/**
 * One item inside a money chart legend.
 *
 * @param props Line sample color, label, and optional dashed style.
 * @returns A labeled line sample.
 */
export function MoneyChartLegendItem({
  color,
  dashed = false,
  label,
}: {
  color: string;
  dashed?: boolean;
  label: string;
}) {
  return (
    <span className="inline-flex items-center gap-2">
      <span
        aria-hidden="true"
        className={cn('h-0.5 w-8 rounded-full', dashed && 'bg-transparent')}
        style={
          dashed
            ? {
                backgroundImage: `repeating-linear-gradient(to right, ${color} 0 0.3125rem, transparent 0.3125rem 0.5625rem)`,
              }
            : { backgroundColor: color }
        }
      />
      <span>{label}</span>
    </span>
  );
}
