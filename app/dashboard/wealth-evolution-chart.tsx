'use client';

/**
 * @fileoverview Consolidated wealth evolution chart for the private dashboard.
 */

import {
  CartesianGrid,
  Line,
  LineChart,
  XAxis,
  YAxis,
  type TooltipContentProps,
  type TooltipValueType,
} from 'recharts';

import { ActionLink } from '@/components/ui/action';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import {
  ChartContainer,
  ChartTooltip,
  type ChartConfig,
} from '@/components/ui/chart';
import { APP_ROUTES } from '@/lib/constants/routes';
import type { PortfolioWealthValuationTimelinePoint } from '@/lib/types/portfolio';

const WEALTH_CHART_CONFIG = {
  totalValue: {
    label: 'Patrimoine total',
    color: 'var(--accent)',
  },
} satisfies ChartConfig;

type WealthEvolutionChartProps = {
  currency: string;
  timeline: PortfolioWealthValuationTimelinePoint[];
};

type WealthEvolutionChartPoint = {
  accounts: PortfolioWealthValuationTimelinePoint['accounts'];
  dateLabel: string;
  totalValue: number;
  valuedAt: number;
};

/**
 * Renders the consolidated portfolio value over time.
 *
 * @param currency Currency used by account valuations.
 * @param timeline Consolidated wealth timeline sorted newest first.
 * @returns A dashboard chart card or an empty-state card.
 */
export function WealthEvolutionChart({
  currency,
  timeline,
}: WealthEvolutionChartProps) {
  const chartData = getWealthEvolutionChartData(timeline);
  const latestPoint = chartData.at(-1);

  if (!latestPoint) {
    return <WealthEvolutionEmptyState />;
  }

  return (
    <Card className="px-5 py-5 sm:px-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <CardLabel size="md">Évolution du patrimoine</CardLabel>
          <CardTitle size="xl">
            {formatCurrency(latestPoint.totalValue.toFixed(2), currency)}
          </CardTitle>
          <CardDescription>
            Dernier point : {latestPoint.dateLabel}
          </CardDescription>
        </div>
        <span className="inline-flex w-fit rounded-full border border-app-divider-accent-soft bg-app-accent-muted px-3 py-1 text-xs font-medium text-accent">
          {latestPoint.accounts.length} compte
          {latestPoint.accounts.length > 1 ? 's' : ''} valorisé
          {latestPoint.accounts.length > 1 ? 's' : ''}
        </span>
      </div>

      <ChartContainer
        config={WEALTH_CHART_CONFIG}
        className="mt-5 h-[280px] w-full"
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
            domain={['dataMin', 'dataMax']}
            minTickGap={28}
            tickFormatter={(value) => formatChartDate(Number(value))}
            tickLine={false}
            type="number"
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
          <ChartTooltip
            cursor={{ stroke: 'var(--border)', strokeDasharray: '4 6' }}
            content={(props) => (
              <WealthEvolutionTooltip {...props} currency={currency} />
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
            type="linear"
          />
        </LineChart>
      </ChartContainer>
    </Card>
  );
}

function WealthEvolutionEmptyState() {
  return (
    <Card className="px-6 py-8">
      <div className="max-w-2xl">
        <CardLabel size="md">Évolution du patrimoine</CardLabel>
        <CardTitle size="xl" className="mt-3">
          Aucune valorisation consolidée
        </CardTitle>
        <CardDescription size="lg" className="mt-3">
          Ajoutez des valorisations sur vos comptes pour suivre l’évolution
          globale de votre patrimoine.
        </CardDescription>
        <div className="mt-6">
          <ActionLink href={APP_ROUTES.dashboardAccounts}>
            Voir les comptes
          </ActionLink>
        </div>
      </div>
    </Card>
  );
}

function WealthEvolutionTooltip({
  active,
  currency,
  payload,
}: TooltipContentProps<TooltipValueType> & {
  currency: string;
}) {
  const point = payload?.[0]?.payload as WealthEvolutionChartPoint | undefined;

  if (!active || !point) {
    return null;
  }

  return (
    <div className="grid min-w-[16rem] gap-3 rounded-xl border border-border bg-card px-3 py-3 text-sm shadow-xl">
      <div>
        <p className="font-medium text-white">{point.dateLabel}</p>
        <p className="mt-1 text-xs text-muted-foreground">
          {point.accounts.length} compte
          {point.accounts.length > 1 ? 's' : ''} inclus
        </p>
      </div>
      <dl className="grid gap-2">
        <TooltipMetric
          label="Patrimoine total"
          value={formatCurrency(point.totalValue.toFixed(2), currency)}
        />
        {point.accounts.map((account) => (
          <TooltipMetric
            key={account.accountId}
            label={account.accountName}
            muted
            value={formatCurrency(account.totalValue, currency)}
          />
        ))}
      </dl>
    </div>
  );
}

function TooltipMetric({
  label,
  muted = false,
  value,
}: {
  label: string;
  muted?: boolean;
  value: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className={muted ? 'text-muted-foreground' : 'text-white'}>
        {label}
      </dt>
      <dd className="font-mono text-xs font-medium tabular-nums text-white">
        {value}
      </dd>
    </div>
  );
}

function getWealthEvolutionChartData(
  timeline: readonly PortfolioWealthValuationTimelinePoint[],
): WealthEvolutionChartPoint[] {
  return [...timeline].reverse().map((point) => ({
    accounts: point.accounts,
    dateLabel: formatDate(point.valuedAt),
    totalValue: Number(point.totalValue),
    valuedAt: point.valuedAt.getTime(),
  }));
}

function formatDate(value: Date) {
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(value);
}

function formatChartDate(timestamp: number) {
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    timeZone: 'UTC',
  }).format(new Date(timestamp));
}

function formatCurrency(amount: string, currency: string) {
  return new Intl.NumberFormat('fr-FR', {
    currency,
    style: 'currency',
  }).format(Number(amount));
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
