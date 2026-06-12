'use client';

/**
 * @fileoverview Account valuation chart for the account detail Valorisations
 * tab.
 */

import { useMemo } from 'react';
import {
  Line,
  ReferenceLine,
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
import { StatusAlert } from '@/components/ui/status-alert';
import { Skeleton } from '@/components/ui/skeleton';
import { useChartLineHover } from '@/components/ui/use-chart-line-hover';
import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import type {
  PortfolioAccountKind,
  PortfolioAccountValuationTimelinePoint,
} from '@/lib/types/portfolio';
import { getPortfolioAccountBehavior } from '@/lib/portfolio/portfolio-account-behavior';
import { cn } from '@/lib/utils';

import { getAccountDetailSubjectCopy } from './account-detail-copy';

const TOTAL_VALUE_CHART_COLOR = 'var(--accent)';
const POSITION_VALUE_CHART_COLOR = '#1f8f70';
const CASH_BALANCE_CHART_COLOR = 'var(--muted-foreground)';
const PLAN_VALUATION_ACCOUNT_KINDS = new Set<PortfolioAccountKind>([
  PORTFOLIO_ACCOUNT_KINDS.pea,
  PORTFOLIO_ACCOUNT_KINDS.peaPme,
  PORTFOLIO_ACCOUNT_KINDS.per,
  PORTFOLIO_ACCOUNT_KINDS.pee,
  PORTFOLIO_ACCOUNT_KINDS.perco,
  PORTFOLIO_ACCOUNT_KINDS.pel,
]);

const accountValuationChartConfig = {
  totalValue: {
    label: 'Total du compte',
    color: TOTAL_VALUE_CHART_COLOR,
  },
  positionValueTotal: {
    label: 'Supports',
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
  timelineError?: string | null | undefined;
  timelineLoading?: boolean | undefined;
};

type AccountValuationChartPoint = {
  cashBalance: number;
  dateLabel: string;
  positionValueTotal: number;
  totalValue: number;
  valuedAt: number;
  valuationCoverage: PortfolioAccountValuationTimelinePoint['valuationCoverage'];
};
type AccountValuationChartCopy = ReturnType<
  typeof getAccountValuationChartCopy
>;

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
  timelineError,
  timelineLoading = false,
}: AccountValuationChartProps) {
  const { getLineHoverProps } = useChartLineHover();
  const {
    customTimeRange,
    filteredTimeline,
    selectedTimeRange,
    setCustomTimeRange,
    setSelectedTimeRange,
  } = useMoneyChartRange(timeline);
  const chartData = useMemo(
    () => getAccountValuationChartData(filteredTimeline),
    [filteredTimeline],
  );
  const latestPoint = chartData.at(-1);
  const latestUnfilteredPoint = timeline.at(0);
  const chartCopy = getAccountValuationChartCopy(accountKind);
  const chartConfig = getAccountValuationChartConfig(chartCopy);
  const hasIncompleteCoverage = chartData.some(
    (point) => !point.valuationCoverage.isComplete,
  );

  if (timelineLoading) {
    return <AccountValuationLoadingState accountKind={accountKind} />;
  }

  if (timelineError) {
    return (
      <AccountValuationErrorState
        accountKind={accountKind}
        message={timelineError}
      />
    );
  }

  if (!latestUnfilteredPoint) {
    return <AccountValuationEmptyState accountKind={accountKind} />;
  }
  const headerPoint =
    latestPoint ??
    getAccountValuationChartData([latestUnfilteredPoint]).at(-1)!;

  return (
    <Card className="px-5 py-5 sm:px-6">
      <AccountValuationChartHeader
        accountKind={accountKind}
        chartCopy={chartCopy}
        currency={currency}
        customTimeRange={customTimeRange}
        headerPoint={headerPoint}
        selectedTimeRange={selectedTimeRange}
        onCustomTimeRangeChange={setCustomTimeRange}
        onTimeRangeChange={setSelectedTimeRange}
      />

      <AccountValuationCoverageAlert
        chartCopy={chartCopy}
        hasIncompleteCoverage={hasIncompleteCoverage}
      />

      <AccountValuationChartBody
        accountKind={accountKind}
        chartConfig={chartConfig}
        chartCopy={chartCopy}
        chartData={chartData}
        currency={currency}
        getLineHoverProps={getLineHoverProps}
        latestPoint={latestPoint}
      />
      <AccountValuationChartLegend accountKind={accountKind} />
    </Card>
  );
}

function AccountValuationLoadingState({
  accountKind,
}: {
  accountKind: PortfolioAccountKind;
}) {
  const chartCopy = getAccountValuationChartCopy(accountKind);

  return (
    <Card className="px-5 py-5 sm:px-6">
      <div className="space-y-5">
        <div className="space-y-3">
          <CardLabel size="md">{chartCopy.title}</CardLabel>
          <Skeleton className="h-8 w-44" />
          <Skeleton className="h-4 w-full max-w-md" />
        </div>
        <Skeleton className="h-[17.5rem] w-full rounded-xl" />
      </div>
    </Card>
  );
}

function AccountValuationChartHeader({
  accountKind,
  chartCopy,
  currency,
  customTimeRange,
  headerPoint,
  selectedTimeRange,
  onCustomTimeRangeChange,
  onTimeRangeChange,
}: {
  accountKind: PortfolioAccountKind;
  chartCopy: AccountValuationChartCopy;
  currency: string;
  customTimeRange: Parameters<
    typeof MoneyChartTimeRangeSelector
  >[0]['customRange'];
  headerPoint: AccountValuationChartPoint;
  selectedTimeRange: Parameters<typeof MoneyChartTimeRangeSelector>[0]['range'];
  onCustomTimeRangeChange: NonNullable<
    Parameters<typeof MoneyChartTimeRangeSelector>[0]['onCustomRangeChange']
  >;
  onTimeRangeChange: Parameters<
    typeof MoneyChartTimeRangeSelector
  >[0]['onRangeChange'];
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="space-y-2">
        <CardLabel size="md">{chartCopy.title}</CardLabel>
        <CardTitle size="xl" className="font-mono tabular-nums">
          {formatMoneyChartCurrency(
            headerPoint.totalValue.toFixed(2),
            currency,
          )}
        </CardTitle>
        <CardDescription>
          Dernier point : {headerPoint.dateLabel}
        </CardDescription>
      </div>
      <div className="flex flex-col items-start gap-3 sm:items-end">
        <MoneyChartTimeRangeSelector
          customRange={customTimeRange}
          label="Période du graphique de valorisation"
          onCustomRangeChange={onCustomTimeRangeChange}
          onRangeChange={onTimeRangeChange}
          range={selectedTimeRange}
        />
        {chartCopy.showsBreakdown ? (
          <ValuationCoverageBadge
            accountKind={accountKind}
            coverage={headerPoint.valuationCoverage}
          />
        ) : null}
      </div>
    </div>
  );
}

function AccountValuationCoverageAlert({
  chartCopy,
  hasIncompleteCoverage,
}: {
  chartCopy: AccountValuationChartCopy;
  hasIncompleteCoverage: boolean;
}) {
  if (!hasIncompleteCoverage || !chartCopy.showsBreakdown) {
    return null;
  }

  return (
    <StatusAlert
      className="mt-4 rounded-xl"
      variant="warning"
      title="Valorisations partielles"
      description={chartCopy.incompleteCoverageDescription}
    />
  );
}

function AccountValuationChartBody({
  accountKind,
  chartConfig,
  chartCopy,
  chartData,
  currency,
  getLineHoverProps,
  latestPoint,
}: {
  accountKind: PortfolioAccountKind;
  chartConfig: ChartConfig;
  chartCopy: AccountValuationChartCopy;
  chartData: AccountValuationChartPoint[];
  currency: string;
  getLineHoverProps: ReturnType<typeof useChartLineHover>['getLineHoverProps'];
  latestPoint: AccountValuationChartPoint | undefined;
}) {
  if (!latestPoint) {
    return <MoneyChartNoDataInSelectedRange />;
  }

  return (
    <MoneyLineChartFrame
      config={chartConfig}
      currency={currency}
      data={chartData}
    >
      {chartData.length === 1 ? (
        <ReferenceLine
          y={latestPoint.totalValue}
          stroke="var(--color-totalValue)"
          strokeDasharray="4 6"
        />
      ) : null}
      <ChartTooltip
        cursor={MONEY_LINE_CHART_TOOLTIP_CURSOR}
        content={(props) => (
          <AccountValuationTooltip
            {...props}
            currency={currency}
            accountKind={accountKind}
          />
        )}
      />
      {chartCopy.showsBreakdown ? (
        <>
          <Line
            activeDot={{ r: 5 }}
            dataKey="positionValueTotal"
            dot={false}
            {...getLineHoverProps('positionValueTotal')}
            isAnimationActive={false}
            name={chartCopy.breakdownLabel}
            stroke="var(--color-positionValueTotal)"
            strokeDasharray="4 6"
            type={MONEY_LINE_CHART_LINE_TYPE}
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
            type={MONEY_LINE_CHART_LINE_TYPE}
          />
        </>
      ) : null}
      <Line
        activeDot={{
          r: 6,
        }}
        dataKey="totalValue"
        dot={{
          fill: 'var(--color-totalValue)',
        }}
        isAnimationActive={false}
        name={chartCopy.totalLabel}
        stroke="var(--color-totalValue)"
        strokeWidth={2}
        type={MONEY_LINE_CHART_LINE_TYPE}
      />
    </MoneyLineChartFrame>
  );
}

function AccountValuationErrorState({
  accountKind,
  message,
}: {
  accountKind: PortfolioAccountKind;
  message: string;
}) {
  const chartCopy = getAccountValuationChartCopy(accountKind);

  return (
    <Card className="px-5 py-5 sm:px-6">
      <div className="space-y-2">
        <CardLabel size="md">{chartCopy.title}</CardLabel>
        <CardTitle size="lg">Graphique indisponible</CardTitle>
        <CardDescription>{message}</CardDescription>
      </div>
    </Card>
  );
}

function AccountValuationEmptyState({
  accountKind,
}: {
  accountKind: PortfolioAccountKind;
}) {
  const chartCopy = getAccountValuationChartCopy(accountKind);

  return (
    <Card className="px-5 py-5 sm:px-6">
      <div className="space-y-2">
        <CardLabel size="md">{chartCopy.title}</CardLabel>
        <CardTitle size="xl">Aucune donnée à afficher</CardTitle>
        <CardDescription>{chartCopy.emptyDescription}</CardDescription>
      </div>
      <div className="mt-5 flex min-h-[16.25rem] items-center justify-center rounded-2xl border border-dashed border-border bg-background/40 px-6 text-center text-sm text-muted-foreground">
        {chartCopy.emptyChartDescription}
      </div>
    </Card>
  );
}

function AccountValuationChartLegend({
  accountKind,
}: {
  accountKind: PortfolioAccountKind;
}) {
  const chartCopy = getAccountValuationChartCopy(accountKind);

  return (
    <MoneyChartLegend>
      <MoneyChartLegendItem
        color={TOTAL_VALUE_CHART_COLOR}
        label={chartCopy.totalLabel}
      />
      {chartCopy.showsBreakdown ? (
        <>
          <MoneyChartLegendItem
            color={POSITION_VALUE_CHART_COLOR}
            label={chartCopy.breakdownLabel}
            dashed
          />
          <MoneyChartLegendItem
            color={CASH_BALANCE_CHART_COLOR}
            label="Liquidités"
            dashed
          />
        </>
      ) : null}
    </MoneyChartLegend>
  );
}

function AccountValuationTooltip({
  active,
  accountKind,
  currency,
  payload,
}: TooltipContentProps<TooltipValueType> & {
  accountKind: PortfolioAccountKind;
  currency: string;
}) {
  const point = payload?.[0]?.payload as AccountValuationChartPoint | undefined;
  const chartCopy = getAccountValuationChartCopy(accountKind);

  if (!active || !point) {
    return null;
  }

  return (
    <div className="grid min-w-[15rem] gap-3 rounded-xl border border-border bg-card px-3 py-3 text-sm shadow-xl">
      <div>
        <p className="font-medium text-white">{point.dateLabel}</p>
        {chartCopy.showsBreakdown ? (
          <ValuationCoverageBadge
            accountKind={accountKind}
            coverage={point.valuationCoverage}
            className="mt-2"
          />
        ) : null}
      </div>
      <dl className="grid gap-2">
        <TooltipMetric
          color="var(--color-totalValue)"
          label={chartCopy.totalLabel}
          value={formatMoneyChartCurrency(
            point.totalValue.toFixed(2),
            currency,
          )}
        />
        {chartCopy.showsBreakdown ? (
          <>
            <TooltipMetric
              color="var(--color-positionValueTotal)"
              label={chartCopy.breakdownLabel}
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
        ) : null}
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
  accountKind,
  className,
  coverage,
}: {
  accountKind: PortfolioAccountKind;
  className?: string;
  coverage: PortfolioAccountValuationTimelinePoint['valuationCoverage'];
}) {
  const subjectCopy = getAccountDetailSubjectCopy(accountKind);
  const text = coverage.isComplete
    ? 'Couverture complète'
    : `${coverage.valuedPositionsCount}/${coverage.totalPositionsCount} ${formatValuedSubject(subjectCopy.singular, coverage.totalPositionsCount)}`;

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

function formatValuedSubject(subject: string, count: number) {
  return `${subject}${count > 1 ? 's' : ''} valorisé${count > 1 ? 's' : ''}`;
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

function getAccountValuationChartCopy(accountKind: PortfolioAccountKind) {
  const subjectCopy = getAccountDetailSubjectCopy(accountKind);
  const behavior = getPortfolioAccountBehavior(accountKind);
  const valuationSubject = getAccountValuationSubject(accountKind);

  if (valuationSubject === 'solde') {
    return {
      breakdownLabel: subjectCopy.capitalizedPlural,
      emptyChartDescription:
        'Le graphique apparaîtra dès qu’un premier solde sera disponible.',
      emptyDescription:
        'Enregistrez un premier solde pour commencer à suivre l’évolution de ce compte.',
      incompleteCoverageDescription: '',
      showsBreakdown: false,
      title: 'Évolution du solde',
      totalLabel: 'Solde',
    };
  }

  if (
    valuationSubject === 'contrat' ||
    valuationSubject === 'plan' ||
    behavior.presentationFamily === 'support'
  ) {
    return {
      breakdownLabel: subjectCopy.capitalizedPlural,
      emptyChartDescription:
        'Le graphique apparaîtra dès qu’un premier point de valorisation sera disponible.',
      emptyDescription: `Ajoutez une valorisation pour commencer à suivre l’évolution de ce ${valuationSubject}.`,
      incompleteCoverageDescription:
        'Certains points ne couvrent pas tous les supports suivis. La courbe reste continue avec les dernières valeurs connues, mais ces dates doivent être lues comme des estimations partielles.',
      showsBreakdown: subjectCopy.singular !== 'solde',
      title: `Évolution du ${valuationSubject}`,
      totalLabel: `Total du ${valuationSubject}`,
    };
  }

  return {
    breakdownLabel: subjectCopy.capitalizedPlural,
    emptyChartDescription:
      'Le graphique apparaîtra dès qu’un premier point de valorisation sera disponible.',
    emptyDescription:
      'Ajoutez une valorisation pour commencer à suivre l’évolution de ce compte.',
    incompleteCoverageDescription:
      'Certains points ne couvrent pas tous les supports suivis. La courbe reste continue avec les dernières valeurs connues, mais ces dates doivent être lues comme des estimations partielles.',
    showsBreakdown: true,
    title: 'Évolution du compte',
    totalLabel: 'Total du compte',
  };
}

function getAccountValuationSubject(accountKind: PortfolioAccountKind) {
  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.lifeInsurance) {
    return 'contrat';
  }

  if (PLAN_VALUATION_ACCOUNT_KINDS.has(accountKind)) {
    return 'plan';
  }

  const subjectCopy = getAccountDetailSubjectCopy(accountKind);

  return subjectCopy.singular === 'solde' ? 'solde' : 'compte';
}

function getAccountValuationChartConfig(
  chartCopy: ReturnType<typeof getAccountValuationChartCopy>,
) {
  return {
    ...accountValuationChartConfig,
    totalValue: {
      ...accountValuationChartConfig.totalValue,
      label: chartCopy.totalLabel,
    },
    positionValueTotal: {
      ...accountValuationChartConfig.positionValueTotal,
      label: chartCopy.breakdownLabel,
    },
  } satisfies ChartConfig;
}
