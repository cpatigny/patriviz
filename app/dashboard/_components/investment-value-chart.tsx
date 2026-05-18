'use client';

/**
 * @fileoverview Dashboard chart comparing invested capital and valued investments.
 */

import { useMemo, useState } from 'react';
import type { DateRange } from 'react-day-picker';
import {
  Line,
  type TooltipContentProps,
  type TooltipValueType,
} from 'recharts';

import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { ChartTooltip, type ChartConfig } from '@/components/ui/chart';
import {
  filterMoneyChartTimelineByRange,
  DEFAULT_MONEY_CHART_TIME_RANGE,
  formatMoneyChartCurrency,
  formatMoneyChartFullDate,
  MoneyChartLegend,
  MoneyChartLegendItem,
  MONEY_LINE_CHART_LINE_TYPE,
  MoneyLineChartFrame,
  MONEY_LINE_CHART_TOOLTIP_CURSOR,
  MoneyChartNoDataInSelectedRange,
  MoneyChartTimeRangeSelector,
  type MoneyChartTimeRange,
} from '@/components/ui/money-chart';
import type { PortfolioInvestmentValueTimelinePoint } from '@/lib/portfolio/portfolio-performance';

const INVESTED_VALUE_COLOR = '#38bdf8';
const TOTAL_VALUE_COLOR = 'var(--accent)';

const investmentValueChartConfig = {
  investedValue: {
    color: INVESTED_VALUE_COLOR,
    label: 'Capital investi',
  },
  totalValue: {
    color: TOTAL_VALUE_COLOR,
    label: 'Valeur des investissements',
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
 * Renders invested capital against valued investments over time.
 *
 * @param currency Currency used by dashboard investment values.
 * @param timeline Investment value timeline sorted newest first.
 * @returns Dashboard comparison chart or an empty-state card.
 */
export function InvestmentValueChart({
  currency,
  timeline,
}: InvestmentValueChartProps) {
  const [selectedTimeRange, setSelectedTimeRange] =
    useState<MoneyChartTimeRange>(DEFAULT_MONEY_CHART_TIME_RANGE);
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
    <Card className="px-5 py-5 sm:px-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <CardLabel size="md">Investi vs valeur</CardLabel>
          <CardTitle size="xl" className="font-mono tabular-nums">
            {formatMoneyChartCurrency(gainLossAmount.toFixed(2), currency)}
          </CardTitle>
          <CardDescription>
            Écart entre capital investi et valeur au {latestPoint.dateLabel}.
          </CardDescription>
        </div>
        <MoneyChartTimeRangeSelector
          customRange={customTimeRange}
          label="Période du graphique investi valeur"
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
          className="mt-5 h-[17.5rem] w-full"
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
            name="Valeur des investissements"
            stroke="var(--color-totalValue)"
            strokeWidth={2}
            type={MONEY_LINE_CHART_LINE_TYPE}
          />
          <Line
            activeDot={{ r: 5 }}
            dataKey="investedValue"
            dot={false}
            isAnimationActive={false}
            name="Capital investi"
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
          label="Valeur des investissements"
        />
        <MoneyChartLegendItem
          color={INVESTED_VALUE_COLOR}
          label="Capital investi"
          dashed
        />
      </MoneyChartLegend>
    </Card>
  );
}

function InvestmentValueEmptyState() {
  return (
    <Card className="px-6 py-8">
      <div className="max-w-2xl">
        <CardLabel size="md">Investi vs valeur</CardLabel>
        <CardTitle size="xl" className="mt-3">
          Comparaison indisponible
        </CardTitle>
        <CardDescription size="lg" className="mt-3">
          Ajoutez des achats et valorisations sur vos investissements pour
          comparer le capital investi à leur valeur.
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
          label="Valeur actuelle"
          value={formatMoneyChartCurrency(
            point.totalValue.toFixed(2),
            currency,
          )}
        />
        <TooltipMetric
          color="var(--color-investedValue)"
          label="Investi"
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
