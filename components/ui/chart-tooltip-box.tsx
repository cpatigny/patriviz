import type { ReactNode } from 'react';

type ChartTooltipBoxProps = {
  children: ReactNode;
  title: string;
};

type ChartTooltipMetricProps = {
  color: string;
  label: string;
  value: string;
};

/**
 * Shared tooltip surface for compact Recharts money charts.
 *
 * @param props Tooltip title and metric rows.
 * @returns Styled chart tooltip content.
 */
export function ChartTooltipBox({ children, title }: ChartTooltipBoxProps) {
  return (
    <div className="grid min-w-[15rem] gap-3 rounded-xl border border-border bg-card px-3 py-3 text-sm shadow-xl">
      <p className="font-medium text-white">{title}</p>
      <dl className="grid gap-2">{children}</dl>
    </div>
  );
}

/**
 * Renders one label/value row inside a chart tooltip.
 *
 * @param props Series color, label, and formatted value.
 * @returns Definition row for one tooltip metric.
 */
export function ChartTooltipMetric({
  color,
  label,
  value,
}: ChartTooltipMetricProps) {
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
