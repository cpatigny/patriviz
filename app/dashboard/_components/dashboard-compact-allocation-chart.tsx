'use client';

import { Cell, Pie, PieChart } from 'recharts';

import {
  ChartContainer,
  ChartTooltip,
  type ChartConfig,
} from '@/components/ui/chart';
import { formatMoneyCurrency } from '@/lib/formatters/money';

type AllocationFamily = {
  family: string;
  label: string;
  percentage: number;
  totalValue: string;
};

/** Compact, interactive allocation donut used in the dashboard cockpit. */
export function DashboardCompactAllocationChart({
  colors,
  currency,
  families,
}: {
  colors: Record<string, string>;
  currency: string;
  families: AllocationFamily[];
}) {
  const fallbackColor = colors.other ?? '#94a3b8';
  const config = Object.fromEntries(
    families.map((family) => [
      family.family,
      { color: colors[family.family] ?? fallbackColor, label: family.label },
    ]),
  ) satisfies ChartConfig;

  return (
    <ChartContainer
      aria-label="Répartition du patrimoine"
      className="mx-auto aspect-square h-32 w-32 sm:h-36 sm:w-36"
      config={config}
      role="img"
    >
      <PieChart>
        <Pie
          data={families}
          dataKey="percentage"
          innerRadius="62%"
          nameKey="label"
          outerRadius="92%"
          paddingAngle={1}
          strokeWidth={0}
        >
          {families.map((family) => (
            <Cell
              key={family.family}
              fill={colors[family.family] ?? fallbackColor}
            />
          ))}
        </Pie>
        <ChartTooltip
          cursor={false}
          content={({ active, payload }) => {
            const family = payload?.[0]?.payload as
              | AllocationFamily
              | undefined;

            if (!active || !family) {
              return null;
            }

            return (
              <div className="min-w-40 rounded-xl border border-border bg-card px-3 py-2 text-xs shadow-xl">
                <p className="font-medium text-foreground">{family.label}</p>
                <div className="mt-1 flex items-baseline justify-between gap-4">
                  <span className="text-muted-foreground">
                    {family.percentage.toLocaleString('fr-FR', {
                      maximumFractionDigits: 1,
                    })}{' '}
                    %
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-foreground">
                    {formatMoneyCurrency(family.totalValue, currency)}
                  </span>
                </div>
              </div>
            );
          }}
        />
      </PieChart>
    </ChartContainer>
  );
}
