'use client';

/**
 * @fileoverview Dashboard chart comparing net contributions and total wealth.
 */

import { useMemo } from 'react';
import {
  Line,
  ReferenceDot,
  type TooltipContentProps,
  type TooltipValueType,
} from 'recharts';

import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { ChartTooltip, type ChartConfig } from '@/components/ui/chart';
import {
  ChartTooltipBox,
  ChartTooltipMetric,
} from '@/components/ui/chart-tooltip-box';
import {
  formatMoneyChartCurrency,
  formatMoneyChartFullDate,
  MoneyChartLegend,
  MoneyChartLegendItem,
  MONEY_LINE_CHART_LINE_TYPE,
  MoneyLineChartFrame,
  MONEY_LINE_CHART_TOOLTIP_CURSOR,
  MoneyChartNoDataInSelectedRange,
  MONEY_LINE_CHART_ANIMATION,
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
            dot={false}
            {...MONEY_LINE_CHART_ANIMATION}
            name="Patrimoine total"
            stroke="var(--color-totalValue)"
            strokeWidth={2}
            type={MONEY_LINE_CHART_LINE_TYPE}
          />
          <Line
            activeDot={{ r: 5 }}
            dataKey="investedValue"
            dot={false}
            {...MONEY_LINE_CHART_ANIMATION}
            name="Apports nets"
            stroke="var(--color-investedValue)"
            strokeDasharray="4 6"
            strokeOpacity={0.72}
            strokeWidth={1.75}
            type={MONEY_LINE_CHART_LINE_TYPE}
          />
          <ReferenceDot
            fill="var(--color-totalValue)"
            r={4.5}
            stroke="var(--card)"
            strokeWidth={2}
            x={visibleLatestPoint.valuedAt}
            y={visibleLatestPoint.totalValue}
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
    <ChartTooltipBox title={point.dateLabel}>
      <ChartTooltipMetric
        color="var(--color-totalValue)"
        label="Patrimoine"
        value={formatMoneyChartCurrency(point.totalValue.toFixed(2), currency)}
      />
      <ChartTooltipMetric
        color="var(--color-investedValue)"
        label="Apports nets"
        value={formatMoneyChartCurrency(
          point.investedValue.toFixed(2),
          currency,
        )}
      />
      <ChartTooltipMetric
        color="var(--accent)"
        label="Écart"
        value={formatMoneyChartCurrency(
          (point.totalValue - point.investedValue).toFixed(2),
          currency,
        )}
      />
      `r`n{' '}
    </ChartTooltipBox>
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
