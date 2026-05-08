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
import {
  formatMoneyChartCompactCurrency,
  formatMoneyChartCurrency,
  formatMoneyChartDate,
  formatMoneyChartFullDate,
  MONEY_LINE_CHART_MARGIN,
  MONEY_LINE_CHART_Y_AXIS_TICK_MARGIN,
  MONEY_LINE_CHART_Y_AXIS_WIDTH,
  MoneyChartLegend,
  MoneyChartLegendItem,
} from '@/components/ui/money-chart';
import { StatusAlert } from '@/components/ui/status-alert';
import { useChartLineHover } from '@/components/ui/use-chart-line-hover';
import { isSingleBalancePortfolioAccountKind } from '@/lib/portfolio/portfolio-account-behavior';
import type {
  PortfolioAccountKind,
  PortfolioAccountValuationTimelinePoint,
} from '@/lib/types/portfolio';
import { cn } from '@/lib/utils';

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
  accountKind: PortfolioAccountKind;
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
  accountKind,
  currency,
  timeline,
}: AccountValuationChartProps) {
  const { getLineHoverProps } = useChartLineHover();
  const chartData = getAccountValuationChartData(timeline);
  const latestPoint = chartData.at(-1);
  const singleBalance = isSingleBalancePortfolioAccountKind(accountKind);
  const hasIncompleteCoverage = chartData.some(
    (point) => !point.valuationCoverage.isComplete,
  );

  if (!latestPoint) {
    return <AccountValuationEmptyState />;
  }

  return (
    <Card className="px-5 py-5 sm:px-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <CardLabel size="md">
            {singleBalance ? 'Évolution du solde' : 'Évolution du compte'}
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
        {singleBalance ? null : (
          <ValuationCoverageBadge
            coverage={latestPoint.valuationCoverage}
            className="sm:mt-1"
          />
        )}
      </div>

      {hasIncompleteCoverage && !singleBalance ? (
        <StatusAlert
          className="mt-4 rounded-xl"
          variant="warning"
          title="Valorisations partielles"
          description="Certains points ne couvrent pas toutes les positions suivies. La courbe reste continue avec les dernières valeurs connues, mais ces dates doivent être lues comme des estimations partielles."
        />
      ) : null}

      <ChartContainer
        config={accountValuationChartConfig}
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
            minTickGap={28}
            tickFormatter={(value) => formatMoneyChartDate(Number(value))}
            tickLine={false}
            type="number"
            domain={['dataMin', 'dataMax']}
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
              <AccountValuationTooltip
                {...props}
                currency={currency}
                singleBalance={singleBalance}
              />
            )}
          />
          {singleBalance ? null : (
            <>
              <Line
                activeDot={{ r: 5 }}
                dataKey="positionValueTotal"
                dot={false}
                {...getLineHoverProps('positionValueTotal')}
                isAnimationActive={false}
                name="Positions"
                stroke="var(--color-positionValueTotal)"
                strokeDasharray="4 6"
                type="linear"
              />
              <Line
                activeDot={{ r: 5 }}
                dataKey="cashBalance"
                dot={false}
                {...getLineHoverProps('cashBalance')}
                isAnimationActive={false}
                name="Liquidités"
                stroke="var(--color-cashBalance)"
                strokeDasharray="2 6"
                type="linear"
              />
            </>
          )}
          <Line
            activeDot={{
              r: 6,
            }}
            dataKey="totalValue"
            dot={{
              fill: 'var(--color-totalValue)',
            }}
            isAnimationActive={false}
            name={singleBalance ? 'Solde' : 'Total du compte'}
            stroke="var(--color-totalValue)"
            strokeWidth={2}
            type="linear"
          />
        </LineChart>
      </ChartContainer>
      <AccountValuationChartLegend singleBalance={singleBalance} />
    </Card>
  );
}

function AccountValuationEmptyState() {
  return (
    <Card className="px-5 py-5 sm:px-6">
      <div className="space-y-2">
        <CardLabel size="md">Évolution du compte</CardLabel>
        <CardTitle size="xl">Aucune donnée à afficher</CardTitle>
        <CardDescription>
          Ajoutez une valorisation pour commencer à suivre l’évolution de ce
          compte.
        </CardDescription>
      </div>
      <div className="mt-5 flex min-h-[16.25rem] items-center justify-center rounded-2xl border border-dashed border-border bg-background/40 px-6 text-center text-sm text-muted-foreground">
        Le graphique apparaîtra dès qu’un premier point de valorisation sera
        disponible.
      </div>
    </Card>
  );
}

function AccountValuationChartLegend({
  singleBalance,
}: {
  singleBalance: boolean;
}) {
  return (
    <MoneyChartLegend>
      <MoneyChartLegendItem
        color={TOTAL_VALUE_CHART_COLOR}
        label={singleBalance ? 'Solde' : 'Total du compte'}
      />
      {singleBalance ? null : (
        <>
          <MoneyChartLegendItem
            color={POSITION_VALUE_CHART_COLOR}
            label="Positions"
            dashed
          />
          <MoneyChartLegendItem
            color={CASH_BALANCE_CHART_COLOR}
            label="Liquidités"
            dashed
          />
        </>
      )}
    </MoneyChartLegend>
  );
}

function AccountValuationTooltip({
  active,
  currency,
  payload,
  singleBalance,
}: TooltipContentProps<TooltipValueType> & {
  currency: string;
  singleBalance: boolean;
}) {
  const point = payload?.[0]?.payload as AccountValuationChartPoint | undefined;

  if (!active || !point) {
    return null;
  }

  return (
    <div className="grid min-w-[15rem] gap-3 rounded-xl border border-border bg-card px-3 py-3 text-sm shadow-xl">
      <div>
        <p className="font-medium text-white">{point.dateLabel}</p>
        {singleBalance ? null : (
          <ValuationCoverageBadge
            coverage={point.valuationCoverage}
            className="mt-2"
          />
        )}
      </div>
      <dl className="grid gap-2">
        <TooltipMetric
          color="var(--color-totalValue)"
          label={singleBalance ? 'Solde' : 'Total du compte'}
          value={formatMoneyChartCurrency(
            point.totalValue.toFixed(2),
            currency,
          )}
        />
        {singleBalance ? null : (
          <>
            <TooltipMetric
              color="var(--color-positionValueTotal)"
              label="Positions"
              value={formatMoneyChartCurrency(
                point.positionValueTotal.toFixed(2),
                currency,
              )}
            />
            <TooltipMetric
              color="var(--color-cashBalance)"
              label="Liquidités"
              value={formatMoneyChartCurrency(
                point.cashBalance.toFixed(2),
                currency,
              )}
            />
          </>
        )}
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
    dateLabel: formatMoneyChartFullDate(point.valuedAt),
    positionValueTotal: Number(point.positionValueTotal),
    totalValue: Number(point.totalValue),
    valuedAt: point.valuedAt.getTime(),
    valuationCoverage: point.valuationCoverage,
  }));
}
