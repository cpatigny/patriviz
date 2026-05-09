/**
 * @fileoverview Compact account-level breakdown rows for dashboard metric cards.
 */

import { formatMoneyCurrency } from '@/lib/formatters/money';

/**
 * One account contribution to a dashboard metric.
 */
export type DashboardAccountMetricBreakdownRow = {
  accountId: string;
  accountName: string;
  secondaryLabel: string;
  value: string;
};

type AccountMetricBreakdownProps = {
  currency: string;
  rows: readonly DashboardAccountMetricBreakdownRow[];
  title: string;
};

/**
 * Renders a compact per-account explanation for a dashboard metric total.
 *
 * @param currency Currency used to format row values.
 * @param rows Non-zero account rows contributing to the metric.
 * @param title Accessible label shown above the rows.
 * @returns A definition list explaining where one metric total comes from.
 */
export function AccountMetricBreakdown({
  currency,
  rows,
  title,
}: AccountMetricBreakdownProps) {
  if (rows.length === 0) {
    return null;
  }

  return (
    <div className="border-t border-border/70 pt-3">
      <p className="mb-2 text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
        {title}
      </p>
      <dl className="grid gap-2 text-sm">
        {rows.map((row) => (
          <div
            className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4"
            key={row.accountId}
          >
            <dt className="min-w-0">
              <span className="block truncate text-white">
                {row.accountName}
              </span>
              <span className="block text-xs text-muted-foreground">
                {row.secondaryLabel}
              </span>
            </dt>
            <dd className="font-mono text-xs font-medium tabular-nums text-white">
              {formatMoneyCurrency(row.value, currency)}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
