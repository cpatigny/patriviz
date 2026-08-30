import type { ReactNode } from 'react';

type AccountSummaryStripProps = {
  children: ReactNode;
};

type AccountSummaryMetricProps = {
  detail?: ReactNode;
  label: ReactNode;
  status?: ReactNode;
  value: ReactNode;
};

/**
 * Financial-statement layout for the account summary. Metric count is driven
 * by its children so account families never render empty KPI placeholders.
 */
export function AccountSummaryStrip({ children }: AccountSummaryStripProps) {
  return (
    <section
      aria-label="Résumé financier du compte"
      className="grid grid-cols-1 divide-y divide-border border-y border-border sm:grid-cols-2 xl:grid-flow-col xl:auto-cols-fr xl:grid-rows-1 xl:divide-x xl:divide-y-0"
    >
      {children}
    </section>
  );
}

/**
 * One financial metric in the adaptive account summary. Values use the
 * existing numeric treatment while details and status stay adjacent to the
 * value they qualify.
 */
export function AccountSummaryMetric({
  detail,
  label,
  status,
  value,
}: AccountSummaryMetricProps) {
  return (
    <div
      className="min-w-0 py-5 sm:px-5 sm:first:pl-0 xl:first:pl-0"
      data-testid="account-summary-metric"
    >
      <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </div>
      <div className="mt-2 font-mono text-xl font-semibold tabular-nums text-foreground dark:text-white sm:text-2xl">
        {value}
      </div>
      {detail ? (
        <div className="mt-2 text-sm leading-6 text-muted-foreground">
          {detail}
        </div>
      ) : null}
      {status}
    </div>
  );
}
