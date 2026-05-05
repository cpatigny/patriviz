'use client';

/**
 * @fileoverview Account valuation chart for the account detail Valorisations
 * tab.
 */

import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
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
import type { PortfolioAccountValuationTimelinePoint } from '@/lib/types/portfolio';
import { cn } from '@/lib/utils';

import { formatCurrency, formatDate } from './account-detail-formatters';

const TOTAL_VALUE_CHART_COLOR = 'var(--accent)';
const POSITION_VALUE_CHART_COLOR = '#1f8f70';
const CASH_BALANCE_CHART_COLOR = 'var(--muted-foreground)';

const accountValuationChartConfig = {
  totalValue: {
    label: 'Total du compte',
    color: TOTAL_VALUE_CHART_COLOR,
  },
  positionValueTotal: {
    label: 'Positions',
    color: POSITION_VALUE_CHART_COLOR,
  },
  cashBalance: {
    label: 'Liquidités',
    color: CASH_BALANCE_CHART_COLOR,
  },
} satisfies ChartConfig;

type AccountValuationChartProps = {
  currency: string;
  timeline: PortfolioAccountValuationTimelinePoint[];
};

type AccountValuationChartPoint = {
  cashBalance: number;
  dateLabel: string;
  positionValueTotal: number;
  totalValue: number;
  valuedAt: number;
  valuationCoverage: PortfolioAccountValuationTimelinePoint['valuationCoverage'];
};

/**
 * Renders the historical account value derived from dated valuations and cash
 * ledger data.
 *
 * @param currency Account currency code.
 * @param timeline Account valuation timeline sorted newest first.
 * @returns A compact valuation chart card.
 */
export function AccountValuationChart({
  currency,
  timeline,
}: AccountValuationChartProps) {
  const chartData = getAccountValuationChartData(timeline);
  const latestPoint = chartData.at(-1);

  if (!latestPoint) {
    return null;
  }

  return (
    <Card className="px-5 py-5 sm:px-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <CardLabel size="md">Évolution du compte</CardLabel>
          <CardTitle size="xl">
            {formatCurrency(latestPoint.totalValue.toFixed(2), currency)}
          </CardTitle>
          <CardDescription>
            Dernier point : {latestPoint.dateLabel}
          </CardDescription>
        </div>
        <ValuationCoverageBadge
          coverage={latestPoint.valuationCoverage}
          className="sm:mt-1"
        />
      </div>

      <ChartContainer
        config={accountValuationChartConfig}
        className="mt-5 h-[260px] w-full"
      >
        <LineChart
          accessibilityLayer
          data={chartData}
          margin={{ bottom: 4, left: 4, right: 12, top: 12 }}
        >
          <CartesianGrid vertical={false} strokeDasharray="4 6" />
          <XAxis
            axisLine={false}
            dataKey="valuedAt"
            minTickGap={28}
            tickFormatter={(value) => formatChartDate(Number(value))}
            tickLine={false}
            type="number"
            domain={['dataMin', 'dataMax']}
          />
          <YAxis
            axisLine={false}
            tickFormatter={(value) =>
              formatCompactCurrency(Number(value), currency)
            }
            tickMargin={14}
            tickLine={false}
            width={86}
          />
          {chartData.length === 1 ? (
            <ReferenceLine
              y={latestPoint.totalValue}
              stroke="var(--color-totalValue)"
              strokeDasharray="4 6"
            />
          ) : null}
          <ChartTooltip
            cursor={{ stroke: 'var(--border)', strokeDasharray: '4 6' }}
            content={(props) => (
              <AccountValuationTooltip {...props} currency={currency} />
            )}
          />
          <Line
            activeDot={false}
            dataKey="positionValueTotal"
            dot={false}
            isAnimationActive={false}
            name="Positions"
            stroke="var(--color-positionValueTotal)"
            strokeDasharray="4 6"
            strokeWidth={1.5}
            type="linear"
          />
          <Line
            activeDot={false}
            dataKey="cashBalance"
            dot={false}
            isAnimationActive={false}
            name="Liquidités"
            stroke="var(--color-cashBalance)"
            strokeDasharray="2 6"
            strokeWidth={1.5}
            type="linear"
          />
          <Line
            activeDot={{
              r: 6,
            }}
            dataKey="totalValue"
            dot={{
              fill: 'var(--color-totalValue)',
            }}
            isAnimationActive={false}
            name="Total du compte"
            stroke="var(--color-totalValue)"
            strokeWidth={2}
            type="linear"
          />
        </LineChart>
      </ChartContainer>
      <AccountValuationChartLegend />
    </Card>
  );
}

function AccountValuationChartLegend() {
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-zinc-200">
      <ChartLegendItem
        color={TOTAL_VALUE_CHART_COLOR}
        label="Total du compte"
      />
      <ChartLegendItem
        color={POSITION_VALUE_CHART_COLOR}
        label="Positions"
        dashed
      />
      <ChartLegendItem
        color={CASH_BALANCE_CHART_COLOR}
        label="Liquidités"
        dashed
      />
    </div>
  );
}

function ChartLegendItem({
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
                backgroundImage: `repeating-linear-gradient(to right, ${color} 0 5px, transparent 5px 9px)`,
              }
            : { backgroundColor: color }
        }
      />
      <span>{label}</span>
    </span>
  );
}

function AccountValuationTooltip({
  active,
  currency,
  payload,
}: TooltipContentProps<TooltipValueType> & {
  currency: string;
}) {
  const point = payload?.[0]?.payload as AccountValuationChartPoint | undefined;

  if (!active || !point) {
    return null;
  }

  return (
    <div className="grid min-w-[15rem] gap-3 rounded-xl border border-border bg-card px-3 py-3 text-sm shadow-xl">
      <div>
        <p className="font-medium text-white">{point.dateLabel}</p>
        <ValuationCoverageBadge
          coverage={point.valuationCoverage}
          className="mt-2"
        />
      </div>
      <dl className="grid gap-2">
        <TooltipMetric
          color="var(--color-totalValue)"
          label="Total du compte"
          value={formatCurrency(point.totalValue.toFixed(2), currency)}
        />
        <TooltipMetric
          color="var(--color-positionValueTotal)"
          label="Positions"
          value={formatCurrency(point.positionValueTotal.toFixed(2), currency)}
        />
        <TooltipMetric
          color="var(--color-cashBalance)"
          label="Liquidités"
          value={formatCurrency(point.cashBalance.toFixed(2), currency)}
        />
      </dl>
    </div>
  );
}

function TooltipMetric({
  color,
  label,
  value,
}: {
  color: string;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className="flex min-w-0 items-center gap-2 text-muted-foreground">
        <span
          aria-hidden="true"
          className="h-2.5 w-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: color }}
        />
        <span className="truncate">{label}</span>
      </dt>
      <dd className="font-mono text-xs font-medium tabular-nums text-white">
        {value}
      </dd>
    </div>
  );
}

function ValuationCoverageBadge({
  className,
  coverage,
}: {
  className?: string;
  coverage: PortfolioAccountValuationTimelinePoint['valuationCoverage'];
}) {
  const text = coverage.isComplete
    ? 'Couverture complète'
    : `${coverage.valuedPositionsCount}/${coverage.totalPositionsCount} positions valorisées`;

  return (
    <span
      className={cn(
        'inline-flex w-fit rounded-full border px-3 py-1 text-xs font-medium',
        coverage.isComplete
          ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-200'
          : 'border-amber-500/25 bg-amber-500/10 text-amber-200',
        className,
      )}
    >
      {text}
    </span>
  );
}

function getAccountValuationChartData(
  timeline: readonly PortfolioAccountValuationTimelinePoint[],
): AccountValuationChartPoint[] {
  return [...timeline].reverse().map((point) => ({
    cashBalance: Number(point.cashBalance),
    dateLabel: formatDate(point.valuedAt),
    positionValueTotal: Number(point.positionValueTotal),
    totalValue: Number(point.totalValue),
    valuedAt: point.valuedAt.getTime(),
    valuationCoverage: point.valuationCoverage,
  }));
}

function formatChartDate(timestamp: number) {
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    timeZone: 'UTC',
  }).format(new Date(timestamp));
}

function formatCompactCurrency(value: number, currency: string) {
  return new Intl.NumberFormat('fr-FR', {
    compactDisplay: 'short',
    currency,
    maximumFractionDigits: 1,
    notation: 'compact',
    style: 'currency',
  }).format(value);
}
