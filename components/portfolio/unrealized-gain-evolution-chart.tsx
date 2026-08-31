'use client';

/**
 * @fileoverview Reusable latent gain evolution chart for portfolio scopes.
 */

import { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  YAxis,
  type TooltipContentProps,
  type TooltipValueType,
} from 'recharts';

import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusAlert } from '@/components/ui/status-alert';
import {
  ChartContainer,
  ChartTooltip,
  type ChartConfig,
} from '@/components/ui/chart';
import {
  formatMoneyChartCompactCurrency,
  formatMoneyChartCurrency,
  formatMoneyChartFullDate,
  MoneyChartLegend,
  MoneyChartLegendItem,
  MONEY_LINE_CHART_LINE_TYPE,
  MONEY_LINE_CHART_COMPACT_Y_AXIS_TICK_MARGIN,
  MONEY_LINE_CHART_COMPACT_Y_AXIS_WIDTH,
  MONEY_LINE_CHART_TOOLTIP_CURSOR,
  MONEY_LINE_CHART_Y_AXIS_TICK_MARGIN,
  MONEY_LINE_CHART_Y_AXIS_WIDTH,
  getMoneyLineChartYAxisDomain,
  MoneyChartNoDataInSelectedRange,
  MONEY_LINE_CHART_ANIMATION,
  MoneyChartTimeRangeSelector,
  MoneyLineChartXAxis,
  useCompactMoneyChartLayout,
  useMoneyChartRange,
} from '@/components/ui/money-chart';
import type { PortfolioInvestmentValueTimelinePoint } from '@/lib/portfolio/portfolio-performance';
import { cn } from '@/lib/utils';

const GAIN_AMOUNT_COLOR = 'var(--accent)';
const GAIN_RATE_COLOR = '#38bdf8';

const unrealizedGainEvolutionChartConfig = {
  gainAmount: {
    color: GAIN_AMOUNT_COLOR,
    label: 'Plus-value latente',
  },
  gainRate: {
    color: GAIN_RATE_COLOR,
    label: 'Gain en %',
  },
} satisfies ChartConfig;

type UnrealizedGainEvolutionChartMode = 'amount' | 'rate';

type UnrealizedGainEvolutionChartProps = {
  currency: string;
  scope: 'account' | 'portfolio';
  timeline: PortfolioInvestmentValueTimelinePoint[];
  timelineError?: string | null | undefined;
  timelineLoading?: boolean | undefined;
};

type UnrealizedGainEvolutionChartPoint = {
  costBasis: number;
  currentValue: number;
  dateLabel: string;
  gainAmount: number;
  gainRate: number | null;
  valuedAt: number;
};

/**
 * Shows how measurable latent gains evolved over time, either as an amount or
 * as a rate over measured cost basis.
 *
 * @param currency Currency used to format gain amounts.
 * @param scope Copy variant for dashboard or account detail usage.
 * @param timeline Measurable invested-value timeline sorted newest first.
 * @returns A chart card with a mode toggle and range selector.
 */
export function UnrealizedGainEvolutionChart({
  currency,
  scope,
  timeline,
  timelineError,
  timelineLoading = false,
}: UnrealizedGainEvolutionChartProps) {
  const [mode, setMode] = useState<UnrealizedGainEvolutionChartMode>('amount');
  const {
    customTimeRange,
    filteredTimeline,
    selectedTimeRange,
    setCustomTimeRange,
    setSelectedTimeRange,
  } = useMoneyChartRange(timeline);
  const chartData = useMemo(
    () => getUnrealizedGainEvolutionChartData(filteredTimeline),
    [filteredTimeline],
  );
  const visibleLatestPoint = chartData.at(-1);
  const latestUnfilteredPoint = timeline.at(0);
  const copy = getUnrealizedGainEvolutionChartCopy(scope);

  if (timelineLoading) {
    return <UnrealizedGainEvolutionLoadingState scope={scope} />;
  }

  if (timelineError) {
    return (
      <UnrealizedGainEvolutionErrorState
        message={timelineError}
        scope={scope}
      />
    );
  }

  if (!latestUnfilteredPoint) {
    return <UnrealizedGainEvolutionEmptyState scope={scope} />;
  }

  const latestPoint =
    visibleLatestPoint ??
    getUnrealizedGainEvolutionChartData([latestUnfilteredPoint]).at(-1);

  if (!latestPoint) {
    return <UnrealizedGainEvolutionEmptyState scope={scope} />;
  }

  return (
    <Card className="min-w-0 overflow-hidden px-5 py-5 sm:px-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-2">
          <CardLabel size="md">{copy.label}</CardLabel>
          <CardTitle size="xl" className="font-mono tabular-nums">
            {mode === 'amount'
              ? formatMoneyChartCurrency(
                  latestPoint.gainAmount.toFixed(2),
                  currency,
                )
              : formatGainRate(latestPoint.gainRate)}
          </CardTitle>
          <CardDescription className="hidden sm:block">
            {copy.description} Dernier point : {latestPoint.dateLabel}.
          </CardDescription>
          <CardDescription className="text-xs sm:hidden">
            Dernier point : {latestPoint.dateLabel}
          </CardDescription>
        </div>
        <div className="flex flex-col items-start gap-3 lg:items-end">
          <UnrealizedGainEvolutionModeSelector
            mode={mode}
            onModeChange={setMode}
          />
          <MoneyChartTimeRangeSelector
            customRange={customTimeRange}
            label={copy.rangeLabel}
            onCustomRangeChange={setCustomTimeRange}
            onRangeChange={setSelectedTimeRange}
            range={selectedTimeRange}
          />
        </div>
      </div>

      {visibleLatestPoint ? (
        <UnrealizedGainEvolutionLineChart
          currency={currency}
          data={chartData}
          mode={mode}
        />
      ) : (
        <MoneyChartNoDataInSelectedRange className="min-h-[17.5rem]" />
      )}
      <MoneyChartLegend>
        <MoneyChartLegendItem
          color={mode === 'amount' ? GAIN_AMOUNT_COLOR : GAIN_RATE_COLOR}
          label={mode === 'amount' ? 'Plus-value en euros' : 'Gain en %'}
        />
      </MoneyChartLegend>
    </Card>
  );
}

function UnrealizedGainEvolutionModeSelector({
  mode,
  onModeChange,
}: {
  mode: UnrealizedGainEvolutionChartMode;
  onModeChange: (mode: UnrealizedGainEvolutionChartMode) => void;
}) {
  return (
    <div
      aria-label="Unité du graphique des plus-values latentes"
      className="flex rounded-xl border border-app-divider-accent-soft bg-card/70 p-1"
      role="group"
    >
      {[
        { label: '€', value: 'amount' },
        { label: '%', value: 'rate' },
      ].map((option) => (
        <Button
          key={option.value}
          aria-pressed={mode === option.value}
          className={cn(
            'border-0 bg-transparent px-3 py-1 text-xs text-[var(--app-chart-control-text)] hover:!border-transparent hover:!bg-[var(--app-chart-control-hover)] hover:!text-[var(--app-chart-control-hover-text)]',
            mode === option.value &&
              '!bg-app-accent-muted !text-accent hover:!bg-app-accent-muted hover:!text-accent',
          )}
          onClick={() =>
            onModeChange(option.value as UnrealizedGainEvolutionChartMode)
          }
          size="sm"
          type="button"
          variant="surfaceGhost"
        >
          {option.label}
        </Button>
      ))}
    </div>
  );
}

function UnrealizedGainEvolutionLineChart({
  currency,
  data,
  mode,
}: {
  currency: string;
  data: readonly UnrealizedGainEvolutionChartPoint[];
  mode: UnrealizedGainEvolutionChartMode;
}) {
  const dataKey = mode === 'amount' ? 'gainAmount' : 'gainRate';
  const chartLayout = useCompactMoneyChartLayout();

  return (
    <ChartContainer
      config={unrealizedGainEvolutionChartConfig}
      className="mt-5 h-[21rem] w-full sm:h-[18.5rem]"
    >
      <LineChart accessibilityLayer data={data} margin={chartLayout.margin}>
        <CartesianGrid vertical={false} strokeDasharray="4 6" />
        <MoneyLineChartXAxis />
        <YAxis
          axisLine={false}
          tickFormatter={(value) =>
            mode === 'amount'
              ? formatMoneyChartCompactCurrency(Number(value), currency)
              : formatGainRate(Number(value))
          }
          tickMargin={
            chartLayout.isCompact
              ? MONEY_LINE_CHART_COMPACT_Y_AXIS_TICK_MARGIN
              : MONEY_LINE_CHART_Y_AXIS_TICK_MARGIN
          }
          tickLine={false}
          width={
            chartLayout.isCompact
              ? MONEY_LINE_CHART_COMPACT_Y_AXIS_WIDTH
              : MONEY_LINE_CHART_Y_AXIS_WIDTH
          }
          domain={getMoneyLineChartYAxisDomain}
          {...(chartLayout.isCompact ? { tick: false } : {})}
        />
        <ChartTooltip
          cursor={MONEY_LINE_CHART_TOOLTIP_CURSOR}
          content={(props) => (
            <UnrealizedGainEvolutionTooltip {...props} currency={currency} />
          )}
        />
        <Line
          activeDot={{ r: 6 }}
          dataKey={dataKey}
          dot={{ fill: `var(--color-${dataKey})` }}
          {...MONEY_LINE_CHART_ANIMATION}
          name={mode === 'amount' ? 'Plus-value' : 'Taux'}
          stroke={`var(--color-${dataKey})`}
          strokeWidth={2}
          type={MONEY_LINE_CHART_LINE_TYPE}
        />
      </LineChart>
    </ChartContainer>
  );
}

function UnrealizedGainEvolutionTooltip({
  active,
  currency,
  payload,
}: TooltipContentProps<TooltipValueType> & {
  currency: string;
}) {
  const point = payload?.[0]?.payload as
    | UnrealizedGainEvolutionChartPoint
    | undefined;

  if (!active || !point) {
    return null;
  }

  return (
    <div className="grid min-w-[15rem] gap-3 rounded-xl border border-border bg-card px-3 py-3 text-sm shadow-xl">
      <p className="font-medium text-white">{point.dateLabel}</p>
      <dl className="grid gap-2">
        <TooltipMetric
          color="var(--color-gainAmount)"
          label="Plus-value"
          value={formatMoneyChartCurrency(
            point.gainAmount.toFixed(2),
            currency,
          )}
        />
        <TooltipMetric
          color="var(--color-gainRate)"
          label="Gain en %"
          value={formatGainRate(point.gainRate)}
        />
        <TooltipMetric
          label="Prix d'achat"
          value={formatMoneyChartCurrency(point.costBasis.toFixed(2), currency)}
        />
        <TooltipMetric
          label="Valeur actuelle"
          value={formatMoneyChartCurrency(
            point.currentValue.toFixed(2),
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
  color?: string;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className="flex items-center gap-2 text-muted-foreground">
        {color ? (
          <span
            aria-hidden="true"
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: color }}
          />
        ) : null}
        {label}
      </dt>
      <dd className="font-mono font-medium tabular-nums text-white">{value}</dd>
    </div>
  );
}

function UnrealizedGainEvolutionEmptyState({
  scope,
}: {
  scope: 'account' | 'portfolio';
}) {
  const copy = getUnrealizedGainEvolutionChartCopy(scope);

  return (
    <Card className="min-w-0 overflow-hidden px-6 py-8">
      <div className="max-w-2xl">
        <CardLabel size="md">{copy.label}</CardLabel>
        <CardTitle size="xl" className="mt-3">
          Plus-values indisponibles
        </CardTitle>
        <CardDescription size="lg" className="mt-3">
          Ajoutez des achats et des valorisations sur vos supports pour suivre
          l’évolution des plus-values latentes.
        </CardDescription>
      </div>
    </Card>
  );
}

function UnrealizedGainEvolutionLoadingState({
  scope,
}: {
  scope: 'account' | 'portfolio';
}) {
  const copy = getUnrealizedGainEvolutionChartCopy(scope);

  return (
    <Card className="min-w-0 overflow-hidden px-5 py-5 sm:px-6">
      <div className="space-y-5">
        <div className="space-y-3">
          <CardLabel size="md">{copy.label}</CardLabel>
          <Skeleton className="h-8 w-44 rounded-full" />
          <Skeleton className="h-4 w-full max-w-md rounded-full" />
        </div>
        <Skeleton className="h-[17.5rem] w-full rounded-xl" />
      </div>
    </Card>
  );
}

function UnrealizedGainEvolutionErrorState({
  message,
  scope,
}: {
  message: string;
  scope: 'account' | 'portfolio';
}) {
  const copy = getUnrealizedGainEvolutionChartCopy(scope);

  return (
    <Card className="min-w-0 overflow-hidden px-6 py-6">
      <div className="space-y-3">
        <CardLabel size="md">{copy.label}</CardLabel>
        <CardTitle size="lg">Graphique indisponible</CardTitle>
        <StatusAlert
          className="rounded-xl"
          description={message}
          variant="error"
        />
      </div>
    </Card>
  );
}

function getUnrealizedGainEvolutionChartData(
  timeline: readonly PortfolioInvestmentValueTimelinePoint[],
): UnrealizedGainEvolutionChartPoint[] {
  return timeline
    .map((point) => {
      const costBasis = Number(point.investedValue);
      const currentValue = Number(point.totalValue);
      const gainAmount = currentValue - costBasis;

      return {
        costBasis,
        currentValue,
        dateLabel: formatMoneyChartFullDate(point.valuedAt),
        gainAmount,
        gainRate: costBasis > 0 ? gainAmount / costBasis : null,
        valuedAt: point.valuedAt.getTime(),
      };
    })
    .filter((point) => point.costBasis > 0)
    .reverse();
}

function getUnrealizedGainEvolutionChartCopy(
  scope: UnrealizedGainEvolutionChartProps['scope'],
) {
  if (scope === 'account') {
    return {
      description:
        "Plus-value mesurable du compte. Le taux est calculé sur le prix d'achat et peut baisser après un nouvel achat, même si le gain en euros augmente.",
      label: 'Évolution des plus-values',
      rangeLabel: 'Période du graphique des plus-values du compte',
    };
  }

  return {
    description:
      "Plus-value mesurable du portefeuille. Le taux est calculé sur le prix d'achat et peut baisser après un nouvel achat, même si le gain en euros augmente.",
    label: 'Évolution des plus-values',
    rangeLabel: 'Période du graphique des plus-values du portefeuille',
  };
}

function formatGainRate(value: number | null) {
  if (value === null || !Number.isFinite(value)) {
    return '—';
  }

  return new Intl.NumberFormat('fr-FR', {
    maximumFractionDigits: 1,
    signDisplay: 'exceptZero',
    style: 'percent',
  }).format(value);
}
