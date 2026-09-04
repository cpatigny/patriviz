'use client';

import { Cell, Pie, PieChart } from 'recharts';

import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { ChartContainer, type ChartConfig } from '@/components/ui/chart';
import { formatMoneyCurrency } from '@/lib/formatters/money';
import type {
  PortfolioAccountKind,
  PortfolioAccountValuationTimelinePoint,
} from '@/lib/types/portfolio';

import { createAccountSupportAllocation } from './account-support-allocation';

const ALLOCATION_COLORS = [
  'var(--accent)',
  '#60a5fa',
  '#f97316',
  '#8b5cf6',
  '#ec4899',
  '#94a3b8',
  '#34d399',
] as const;

function getAllocationColor(index: number) {
  return ALLOCATION_COLORS[index] ?? '#94a3b8';
}

/** Shows the latest positive support allocation for a multi-support account. */
export function AccountSupportAllocationCard({
  accountKind,
  currency,
  point,
}: {
  accountKind: PortfolioAccountKind;
  currency: string;
  point: PortfolioAccountValuationTimelinePoint;
}) {
  const allocation = createAccountSupportAllocation({
    accountKind,
    cashBalance: point.cashBalance,
    positions: point.positions,
  });

  if (!allocation) {
    return null;
  }

  const config = Object.fromEntries(
    allocation.rows.map((row, index) => [
      row.key,
      { label: row.label, color: getAllocationColor(index) },
    ]),
  ) satisfies ChartConfig;

  return (
    <Card className="flex flex-col px-5 py-5 sm:px-6">
      <div className="space-y-2">
        <CardLabel size="md">Composition actuelle</CardLabel>
        <CardTitle size="lg">Répartition du compte</CardTitle>
        <CardDescription>
          Dernières valeurs connues des supports et liquidités positives.
        </CardDescription>
      </div>

      <div className="mt-5 grid flex-1 items-center gap-5 sm:grid-cols-[9rem_minmax(0,1fr)] xl:grid-cols-1 2xl:grid-cols-[9rem_minmax(0,1fr)]">
        <ChartContainer
          aria-label="Répartition des supports du compte"
          className="mx-auto aspect-square h-36 w-36"
          config={config}
          role="img"
        >
          <PieChart>
            <Pie
              data={allocation.rows}
              dataKey="value"
              innerRadius="62%"
              nameKey="label"
              outerRadius="92%"
              paddingAngle={allocation.rows.length > 1 ? 1 : 0}
              strokeWidth={0}
            >
              {allocation.rows.map((row, index) => (
                <Cell key={row.key} fill={getAllocationColor(index)} />
              ))}
            </Pie>
          </PieChart>
        </ChartContainer>

        <div
          aria-label="Supports dans la répartition"
          className="space-y-2"
          role="list"
        >
          {allocation.rows.map((row, index) => (
            <div
              className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 text-sm"
              key={row.key}
              role="listitem"
            >
              <span
                aria-hidden="true"
                className="size-2.5 rounded-full"
                style={{ backgroundColor: getAllocationColor(index) }}
              />
              <span className="min-w-0 truncate text-foreground">
                {row.label}
              </span>
              <span className="text-right">
                <span className="font-mono tabular-nums text-foreground">
                  {row.percentage.toLocaleString('fr-FR', {
                    maximumFractionDigits: 1,
                  })}{' '}
                  %
                </span>
                <span className="block text-xs text-muted-foreground">
                  {formatMoneyCurrency(row.value.toFixed(2), currency)}
                </span>
              </span>
            </div>
          ))}
        </div>
      </div>

      {!point.valuationCoverage.isComplete ? (
        <p className="mt-4 text-xs leading-5 text-amber-700 dark:text-amber-200">
          Répartition partielle · {point.valuationCoverage.valuedPositionsCount}
          /{point.valuationCoverage.totalPositionsCount} supports valorisés.
        </p>
      ) : null}
      {allocation.hasNegativeCash ? (
        <p className="mt-2 text-xs leading-5 text-muted-foreground">
          Les liquidités négatives sont signalées dans la synthèse et restent
          hors du graphique.
        </p>
      ) : null}
    </Card>
  );
}
