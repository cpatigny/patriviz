'use client';

/**
 * @fileoverview Dashboard chart comparing net contributions and total wealth.
 */

import { useMemo } from 'react';
import {
  Line,
  type TooltipContentProps,
  type TooltipValueType,
} from 'recharts';

import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { ChartTooltip, type ChartConfig } from '@/components/ui/chart';
import {
  formatMoneyChartCurrency,
  formatMoneyChartFullDate,
  MoneyChartLegend,
  MoneyChartLegendItem,
  MONEY_LINE_CHART_LINE_TYPE,
  MoneyLineChartFrame,
  MONEY_LINE_CHART_TOOLTIP_CURSOR,
  MoneyChartNoDataInSelectedRange,
  MoneyChartTimeRangeSelector,
  useMoneyChartRange,
} from '@/components/ui/money-chart';
import type { PortfolioInvestmentValueTimelinePoint } from '@/lib/portfolio/portfolio-performance';

const INVESTED_VALUE_COLOR = '#38bdf8';
const TOTAL_VALUE_COLOR = 'var(--accent)';

const investmentValueChartConfig = {
  investedValue: {
    color: INVESTED_VALUE_COLOR,
    label: 'Apports nets',
  },
  totalValue: {
    color: TOTAL_VALUE_COLOR,
    label: 'Patrimoine total',
  },
} satisfies ChartConfig;

type InvestmentValueChartProps = {
  currency: string;
  timeline: PortfolioInvestmentValueTimelinePoint[];
};

type InvestmentValueChartPoint = {
  dateLabel: string;
  investedValue: number;
  totalValue: number;
  valuedAt: number;
};

/**
 * Renders net contributions against total portfolio value over time.
 *
 * @param currency Currency used by dashboard wealth values.
 * @param timeline Total wealth and net-contribution timeline sorted newest first.
 * @returns Dashboard comparison chart or an empty-state card.
 */
export function InvestmentValueChart({
  currency,
  timeline,
}: InvestmentValueChartProps) {
  const {
    customTimeRange,
    filteredTimeline,
    selectedTimeRange,
    setCustomTimeRange,
    setSelectedTimeRange,
  } = useMoneyChartRange(timeline);
  const chartData = useMemo(
    () => getInvestmentValueChartData(filteredTimeline),
    [filteredTimeline],
  );
  const visibleLatestPoint = chartData.at(-1);
  const latestUnfilteredPoint = timeline.at(0);

  if (!latestUnfilteredPoint) {
    return <InvestmentValueEmptyState />;
  }

  const latestPoint =
    visibleLatestPoint ??
    getInvestmentValueChartData([latestUnfilteredPoint]).at(-1)!;
  const gainLossAmount = latestPoint.totalValue - latestPoint.investedValue;

  return (
    <Card className="min-w-0 overflow-hidden px-5 py-5 sm:px-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <CardLabel size="md">Apports nets et patrimoine total</CardLabel>
          <CardTitle size="xl" className="font-mono tabular-nums">
            {formatMoneyChartCurrency(gainLossAmount.toFixed(2), currency)}
          </CardTitle>
          <CardDescription className="hidden sm:block">
            Écart entre apports nets et patrimoine total au{' '}
            {latestPoint.dateLabel}.
          </CardDescription>
          <CardDescription className="text-xs sm:hidden">
            Dernier point : {latestPoint.dateLabel}
          </CardDescription>
        </div>
        <MoneyChartTimeRangeSelector
          customRange={customTimeRange}
          label="Période du graphique apports nets et patrimoine total"
          onCustomRangeChange={setCustomTimeRange}
          onRangeChange={setSelectedTimeRange}
          range={selectedTimeRange}
        />
      </div>

      {visibleLatestPoint ? (
        <MoneyLineChartFrame
          config={investmentValueChartConfig}
          currency={currency}
          data={chartData}
          className="mt-5 h-[21rem] w-full sm:h-[18.5rem]"
        >
          <ChartTooltip
            cursor={MONEY_LINE_CHART_TOOLTIP_CURSOR}
            content={(props) => (
              <InvestmentValueTooltip {...props} currency={currency} />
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
            type={MONEY_LINE_CHART_LINE_TYPE}
          />
          <Line
            activeDot={{ r: 5 }}
            dataKey="investedValue"
            dot={false}
            isAnimationActive={false}
            name="Apports nets"
            stroke="var(--color-investedValue)"
            strokeDasharray="4 6"
            strokeWidth={1.75}
            type={MONEY_LINE_CHART_LINE_TYPE}
          />
        </MoneyLineChartFrame>
      ) : (
        <MoneyChartNoDataInSelectedRange className="min-h-[17.5rem]" />
      )}
      <MoneyChartLegend>
        <MoneyChartLegendItem
          color={TOTAL_VALUE_COLOR}
          label="Patrimoine total"
        />
        <MoneyChartLegendItem
          color={INVESTED_VALUE_COLOR}
          label="Apports nets"
          dashed
        />
      </MoneyChartLegend>
    </Card>
  );
}

function InvestmentValueEmptyState() {
  return (
    <Card className="min-w-0 overflow-hidden px-6 py-8">
      <div className="max-w-2xl">
        <CardLabel size="md">Apports nets et patrimoine total</CardLabel>
        <CardTitle size="xl" className="mt-3">
          Comparaison indisponible
        </CardTitle>
        <CardDescription size="lg" className="mt-3">
          Ajoutez des apports et valorisations pour comparer votre patrimoine
          total aux apports nets.
        </CardDescription>
      </div>
    </Card>
  );
}

function InvestmentValueTooltip({
  active,
  currency,
  payload,
}: TooltipContentProps<TooltipValueType> & {
  currency: string;
}) {
  const point = payload?.[0]?.payload as InvestmentValueChartPoint | undefined;

  if (!active || !point) {
    return null;
  }

  return (
    <div className="grid min-w-[15rem] gap-3 rounded-xl border border-border bg-card px-3 py-3 text-sm shadow-xl">
      <p className="font-medium text-white">{point.dateLabel}</p>
      <dl className="grid gap-2">
        <TooltipMetric
          color="var(--color-totalValue)"
          label="Patrimoine"
          value={formatMoneyChartCurrency(
            point.totalValue.toFixed(2),
            currency,
          )}
        />
        <TooltipMetric
          color="var(--color-investedValue)"
          label="Apports nets"
          value={formatMoneyChartCurrency(
            point.investedValue.toFixed(2),
            currency,
          )}
        />
        <TooltipMetric
          color="var(--accent)"
          label="Écart"
          value={formatMoneyChartCurrency(
            (point.totalValue - point.investedValue).toFixed(2),
            currency,
          )}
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
          className="size-2.5 shrink-0 rounded-full"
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

function getInvestmentValueChartData(
  timeline: readonly PortfolioInvestmentValueTimelinePoint[],
): InvestmentValueChartPoint[] {
  return [...timeline].reverse().map((point) => ({
    dateLabel: formatMoneyChartFullDate(point.valuedAt),
    investedValue: Number(point.investedValue),
    totalValue: Number(point.totalValue),
    valuedAt: point.valuedAt.getTime(),
  }));
}
