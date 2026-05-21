'use client';

/**
 * @fileoverview Dialog showing annual performance and charts for one
 * position/support.
 */

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useTransition,
  type ReactNode,
} from 'react';
import type { DateRange } from 'react-day-picker';

import { ChartNoAxesCombined } from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  XAxis,
  YAxis,
  type TooltipContentProps,
  type TooltipValueType,
} from 'recharts';

import { AnnualPerformanceSection } from '@/components/portfolio/annual-performance-section';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import {
  ChartContainer,
  ChartTooltip,
  type ChartConfig,
} from '@/components/ui/chart';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import {
  DEFAULT_MONEY_CHART_TIME_RANGE,
  filterMoneyChartTimelineByRange,
  MoneyChartNoDataInSelectedRange,
  MoneyChartTimeRangeSelector,
  type MoneyChartTimeRange,
} from '@/components/ui/money-chart';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { PORTFOLIO_TRANSACTION_KINDS } from '@/lib/constants/portfolio';
import {
  formatCompactMoneyCurrency,
  formatFullUtcDate,
  formatMoneyCurrency,
  formatSignedMoneyCurrency,
} from '@/lib/formatters/money';
import type {
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';
import { cn } from '@/lib/utils';

import {
  loadPortfolioPositionAnalysisAction,
  type PortfolioPositionAnalysisActionResult,
} from '../_actions/position-analysis-actions';

export type PositionAnnualPerformanceDialogProps = {
  accountId: string;
  currency: string;
  initialOpen?: boolean;
  positionId: string;
  positionLabel: string;
  triggerVariant?: 'icon' | 'text';
};

type PositionValueChartPoint = {
  dateLabel: string;
  investedValue: number;
  totalValue: number;
  valuedAt: Date;
  valuedAtTimestamp: number;
};

const POSITION_VALUE_CHART_CONFIG = {
  investedValue: {
    color: '#38bdf8',
    label: 'Capital net investi',
  },
  totalValue: {
    color: 'var(--accent)',
    label: 'Valorisation',
  },
} satisfies ChartConfig;

const COMPACT_DATE_FORMATTER = new Intl.DateTimeFormat('fr-FR', {
  day: '2-digit',
  month: '2-digit',
  timeZone: 'UTC',
  year: '2-digit',
});

/**
 * Renders the graph icon trigger and annual performance dialog for a position.
 *
 * @param props Position label, currency, rows, and source history.
 * @returns An accessible icon trigger plus dialog content.
 */
export function PositionAnnualPerformanceDialog({
  accountId,
  currency,
  initialOpen = false,
  positionId,
  positionLabel,
  triggerVariant = 'icon',
}: PositionAnnualPerformanceDialogProps) {
  const triggerLabel = `Analyse de ${positionLabel}`;
  const [open, setOpen] = useState(initialOpen);
  const [analysis, setAnalysis] =
    useState<PortfolioPositionAnalysisActionResult | null>(null);
  const [isPending, startTransition] = useTransition();
  const rows = analysis?.status === 'success' ? analysis.rows : [];
  const valueChartData = useMemo(
    () =>
      analysis?.status === 'success'
        ? getPositionValueChartData(
            analysis.valuationSnapshots,
            analysis.transactions,
          )
        : [],
    [analysis],
  );
  const [selectedTimeRange, setSelectedTimeRange] =
    useState<MoneyChartTimeRange>(DEFAULT_MONEY_CHART_TIME_RANGE);
  const [customTimeRange, setCustomTimeRange] = useState<
    DateRange | undefined
  >();
  const loadAnalysis = useCallback(() => {
    if (analysis || isPending) {
      return;
    }

    startTransition(() => {
      void loadPortfolioPositionAnalysisAction({
        accountId,
        positionId,
      }).then(setAnalysis);
    });
  }, [accountId, analysis, isPending, positionId]);
  const filteredValueChartData = useMemo(
    () =>
      filterMoneyChartTimelineByRange(
        valueChartData,
        selectedTimeRange,
        customTimeRange,
      ),
    [customTimeRange, selectedTimeRange, valueChartData],
  );
  const rangeSelectorProps = {
    customRange: customTimeRange,
    onCustomRangeChange: setCustomTimeRange,
    onRangeChange: setSelectedTimeRange,
    range: selectedTimeRange,
  } satisfies PositionChartRangeSelectorProps;

  useEffect(() => {
    if (open) {
      loadAnalysis();
    }
  }, [loadAnalysis, open]);

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <PositionAnalysisDialogTrigger
        label={triggerLabel}
        variant={triggerVariant}
      />

      <DialogContent className="w-[min(92vw,56rem)]">
        <div className="space-y-5 pr-9">
          <header className="space-y-2">
            <p className="text-accent text-xs font-medium uppercase tracking-[0.14em]">
              Analyse
            </p>
            <div className="space-y-1">
              <h2 className="text-xl font-semibold tracking-tight text-white">
                {positionLabel}
              </h2>
              <p className="text-sm leading-6 text-muted-foreground">
                Valorisation, capital net investi et performance annuelle de
                cette ligne.
              </p>
            </div>
          </header>

          {analysis?.status === 'error' ? (
            <PositionAnalysisError message={analysis.message} />
          ) : null}

          <AnnualPerformanceSection
            cardLabel="Performance annuelle"
            currency={currency}
            description="Synthèse par année civile : performance estimée, gain ou perte en euros, et flux nets propres à cette ligne."
            loading={isPending && !analysis}
            rows={rows}
            scope="position"
            title="Synthèse par année"
          />
          <PositionValuationChart
            currency={currency}
            data={filteredValueChartData}
            hasSourceData={valueChartData.length > 0}
            loading={isPending && !analysis}
            rangeSelectorProps={rangeSelectorProps}
          />
          <PositionValueAndInvestmentChart
            currency={currency}
            data={filteredValueChartData}
            hasSourceData={valueChartData.length > 0}
            loading={isPending && !analysis}
            rangeSelectorProps={rangeSelectorProps}
          />
        </div>
      </DialogContent>
    </Dialog>
  );

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);

    if (nextOpen) {
      loadAnalysis();
    }
  }
}

function PositionAnalysisDialogTrigger({
  label,
  variant,
}: {
  label: string;
  variant: 'icon' | 'text';
}) {
  if (variant === 'text') {
    return (
      <DialogTrigger
        aria-label={label}
        className={cn(
          buttonVariants({ size: 'sm', variant: 'surfaceGhost' }),
          'border border-app-accent/30 bg-app-accent-muted/35 text-app-accent-soft hover:border-app-accent/55 hover:bg-app-accent-muted/65 hover:text-white',
        )}
      >
        <ChartNoAxesCombined aria-hidden="true" data-icon="inline-start" />
        Voir l&apos;analyse
      </DialogTrigger>
    );
  }

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <DialogTrigger
            className={cn(
              'inline-flex h-7 w-7 items-center justify-center rounded-md border border-app-accent/40 bg-app-accent-muted/45 text-app-accent-soft transition-colors hover:border-app-accent/70 hover:bg-app-accent-muted/70 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40',
            )}
            aria-label={label}
          >
            <ChartNoAxesCombined aria-hidden="true" className="h-3.5 w-3.5" />
          </DialogTrigger>
        }
      />
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

type PositionChartRangeSelectorProps = {
  customRange?: DateRange | undefined;
  onCustomRangeChange: (range: DateRange | undefined) => void;
  onRangeChange: (range: MoneyChartTimeRange) => void;
  range: MoneyChartTimeRange;
};

function PositionValuationChart({
  currency,
  data,
  hasSourceData,
  loading,
  rangeSelectorProps,
}: {
  currency: string;
  data: readonly PositionValueChartPoint[];
  hasSourceData: boolean;
  loading: boolean;
  rangeSelectorProps: PositionChartRangeSelectorProps;
}) {
  return (
    <Card className="px-5 py-5 sm:px-6">
      <ChartHeader
        rangeSelectorLabel="Période du graphique de valorisation"
        rangeSelectorProps={rangeSelectorProps}
        label="Valorisation"
        title="Évolution de la valorisation"
        description="Suit la valeur enregistrée de cette position ou de ce support dans le temps."
      />
      {loading ? (
        <PositionValueChartLoadingState />
      ) : data.length > 0 ? (
        <PositionMoneyLineChart
          config={POSITION_VALUE_CHART_CONFIG}
          currency={currency}
          data={data}
        >
          <ChartTooltip
            cursor={MONEY_CHART_TOOLTIP_CURSOR}
            content={(props) => (
              <PositionValuationTooltip {...props} currency={currency} />
            )}
          />
          <Line
            activeDot={{ r: 6 }}
            dataKey="totalValue"
            dot={{ fill: 'var(--color-totalValue)' }}
            isAnimationActive={false}
            name="Valorisation"
            stroke="var(--color-totalValue)"
            strokeWidth={2}
            type="monotone"
          />
        </PositionMoneyLineChart>
      ) : (
        <PositionValueChartEmptyState hasSourceData={hasSourceData} />
      )}
    </Card>
  );
}

function PositionValueAndInvestmentChart({
  currency,
  data,
  hasSourceData,
  loading,
  rangeSelectorProps,
}: {
  currency: string;
  data: readonly PositionValueChartPoint[];
  hasSourceData: boolean;
  loading: boolean;
  rangeSelectorProps: PositionChartRangeSelectorProps;
}) {
  return (
    <Card className="px-5 py-5 sm:px-6">
      <ChartHeader
        rangeSelectorLabel="Période du graphique capital investi"
        rangeSelectorProps={rangeSelectorProps}
        label="Investi vs valeur"
        title="Capital net investi vs valorisation"
        description="Compare la somme nette investie dans cette ligne avec sa valeur enregistrée."
      />
      {loading ? (
        <PositionValueChartLoadingState />
      ) : data.length > 0 ? (
        <>
          <PositionMoneyLineChart
            config={POSITION_VALUE_CHART_CONFIG}
            currency={currency}
            data={data}
          >
            <ChartTooltip
              cursor={MONEY_CHART_TOOLTIP_CURSOR}
              content={(props) => (
                <PositionValueTooltip {...props} currency={currency} />
              )}
            />
            <Line
              activeDot={{ r: 6 }}
              dataKey="totalValue"
              dot={{ fill: 'var(--color-totalValue)' }}
              isAnimationActive={false}
              name="Valorisation"
              stroke="var(--color-totalValue)"
              strokeWidth={2}
              type="monotone"
            />
            <Line
              activeDot={{ r: 5 }}
              dataKey="investedValue"
              dot={false}
              isAnimationActive={false}
              name="Capital net investi"
              stroke="var(--color-investedValue)"
              strokeDasharray="4 6"
              strokeWidth={1.75}
              type="monotone"
            />
          </PositionMoneyLineChart>
          <ChartLegend
            items={[
              { color: 'var(--accent)', label: 'Valorisation' },
              {
                color: '#38bdf8',
                dashed: true,
                label: 'Capital net investi',
              },
            ]}
          />
        </>
      ) : (
        <PositionValueChartEmptyState hasSourceData={hasSourceData} />
      )}
    </Card>
  );
}

const MONEY_CHART_TOOLTIP_CURSOR = {
  stroke: 'var(--border)',
  strokeDasharray: '4 6',
} as const;

function PositionMoneyLineChart({
  children,
  config,
  currency,
  data,
}: {
  children: ReactNode;
  config: ChartConfig;
  currency: string;
  data: readonly PositionValueChartPoint[];
}) {
  return (
    <ChartContainer config={config} className="mt-5 h-[16.25rem] w-full">
      <LineChart
        accessibilityLayer
        data={data}
        margin={{ bottom: 4, left: 0, right: 12, top: 12 }}
      >
        <CartesianGrid vertical={false} strokeDasharray="4 6" />
        <XAxis
          axisLine={false}
          dataKey="valuedAtTimestamp"
          domain={['dataMin', 'dataMax']}
          minTickGap={28}
          tickFormatter={(value) =>
            COMPACT_DATE_FORMATTER.format(new Date(Number(value)))
          }
          tickLine={false}
          type="number"
        />
        <YAxis
          axisLine={false}
          tickFormatter={(value) =>
            formatCompactMoneyCurrency(Number(value), currency)
          }
          tickLine={false}
          width={58}
        />
        {children}
      </LineChart>
    </ChartContainer>
  );
}

function ChartHeader({
  description,
  label,
  rangeSelectorLabel,
  rangeSelectorProps,
  title,
}: {
  description: string;
  label: string;
  rangeSelectorLabel: string;
  rangeSelectorProps: PositionChartRangeSelectorProps;
  title: string;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="space-y-2">
        <CardLabel>{label}</CardLabel>
        <CardTitle size="xl">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </div>
      <MoneyChartTimeRangeSelector
        customRange={rangeSelectorProps.customRange}
        label={rangeSelectorLabel}
        onCustomRangeChange={rangeSelectorProps.onCustomRangeChange}
        onRangeChange={rangeSelectorProps.onRangeChange}
        range={rangeSelectorProps.range}
      />
    </div>
  );
}

function PositionValueChartEmptyState({
  hasSourceData,
}: {
  hasSourceData: boolean;
}) {
  if (hasSourceData) {
    return <MoneyChartNoDataInSelectedRange className="min-h-[13.75rem]" />;
  }

  return (
    <div className="mt-5 flex min-h-[13.75rem] items-center justify-center rounded-2xl border border-dashed border-border bg-background/40 px-6 text-center text-sm text-muted-foreground">
      Ajoutez au moins une valorisation pour afficher ce graphique.
    </div>
  );
}

function PositionAnalysisError({ message }: { message: string }) {
  return (
    <div className="rounded-2xl border border-border bg-background/40 px-5 py-5 text-sm text-muted-foreground">
      {message}
    </div>
  );
}

function PositionValueChartLoadingState() {
  return (
    <div className="mt-5 flex min-h-[13.75rem] animate-pulse items-center justify-center rounded-2xl border border-border bg-muted/30 px-6 text-center text-sm text-muted-foreground">
      Chargement de l&apos;analyse...
    </div>
  );
}

function ChartLegend({
  items,
}: {
  items: { color: string; dashed?: boolean; label: string }[];
}) {
  return (
    <div className="mt-4 flex flex-wrap gap-3 text-xs text-muted-foreground">
      {items.map((item) => (
        <div key={item.label} className="inline-flex items-center gap-2">
          <span
            aria-hidden="true"
            className={cn(
              'h-0.5 w-5 rounded-full',
              item.dashed && 'border-t border-dashed bg-transparent',
            )}
            style={{
              backgroundColor: item.dashed ? undefined : item.color,
              borderColor: item.dashed ? item.color : undefined,
            }}
          />
          <span>{item.label}</span>
        </div>
      ))}
    </div>
  );
}

function PositionValueTooltip({
  active,
  currency,
  payload,
}: TooltipContentProps<TooltipValueType> & {
  currency: string;
}) {
  const point = payload?.[0]?.payload as PositionValueChartPoint | undefined;

  if (!active || !point) {
    return null;
  }

  return (
    <ChartTooltipBox title={point.dateLabel}>
      <TooltipMetric
        color="var(--color-totalValue)"
        label="Valorisation"
        value={formatMoneyCurrency(point.totalValue.toFixed(2), currency)}
      />
      <TooltipMetric
        color="var(--color-investedValue)"
        label="Capital net investi"
        value={formatMoneyCurrency(point.investedValue.toFixed(2), currency)}
      />
      <TooltipMetric
        color="var(--accent)"
        label="Écart"
        value={formatSignedMoneyCurrency(
          point.totalValue - point.investedValue,
          currency,
        )}
      />
    </ChartTooltipBox>
  );
}

function PositionValuationTooltip({
  active,
  currency,
  payload,
}: TooltipContentProps<TooltipValueType> & {
  currency: string;
}) {
  const point = payload?.[0]?.payload as PositionValueChartPoint | undefined;

  if (!active || !point) {
    return null;
  }

  return (
    <ChartTooltipBox title={point.dateLabel}>
      <TooltipMetric
        color="var(--color-totalValue)"
        label="Valorisation"
        value={formatMoneyCurrency(point.totalValue.toFixed(2), currency)}
      />
    </ChartTooltipBox>
  );
}

function ChartTooltipBox({
  children,
  title,
}: {
  children: ReactNode;
  title: string;
}) {
  return (
    <div className="grid min-w-[15rem] gap-3 rounded-xl border border-border bg-card px-3 py-3 text-sm shadow-xl">
      <p className="font-medium text-white">{title}</p>
      <dl className="grid gap-2">{children}</dl>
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

function getPositionValueChartData(
  valuationSnapshots: readonly PortfolioValuationSnapshotSummary[],
  transactions: readonly PortfolioTransactionSummary[],
): PositionValueChartPoint[] {
  return [...valuationSnapshots]
    .sort((left, right) => left.valuedAt.getTime() - right.valuedAt.getTime())
    .map((snapshot) => {
      const investedValue = transactions
        .filter(
          (transaction) =>
            transaction.executedAt.getTime() <= snapshot.valuedAt.getTime(),
        )
        .reduce(
          (total, transaction) =>
            total + getPositionInvestmentFlowAmount(transaction),
          0,
        );

      return {
        dateLabel: formatFullUtcDate(snapshot.valuedAt),
        investedValue,
        totalValue: Number(snapshot.value),
        valuedAt: snapshot.valuedAt,
        valuedAtTimestamp: snapshot.valuedAt.getTime(),
      };
    });
}

function getPositionInvestmentFlowAmount(
  transaction: PortfolioTransactionSummary,
) {
  if (
    transaction.kind === PORTFOLIO_TRANSACTION_KINDS.positionOpening ||
    transaction.kind === PORTFOLIO_TRANSACTION_KINDS.buy ||
    transaction.kind === PORTFOLIO_TRANSACTION_KINDS.arbitrageIn ||
    transaction.kind === PORTFOLIO_TRANSACTION_KINDS.fee
  ) {
    return Number(transaction.amount);
  }

  if (
    transaction.kind === PORTFOLIO_TRANSACTION_KINDS.sell ||
    transaction.kind === PORTFOLIO_TRANSACTION_KINDS.arbitrageOut ||
    transaction.kind === PORTFOLIO_TRANSACTION_KINDS.dividend
  ) {
    return -Number(transaction.amount);
  }

  return 0;
}
