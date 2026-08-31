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
      className="grid grid-cols-1 border-y border-border sm:grid-cols-2 xl:grid-cols-none xl:grid-flow-col xl:auto-cols-fr xl:grid-rows-1"
      data-testid="account-summary-strip"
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
      className="group/metric min-w-0 border-b border-border py-4 last:border-b-0 sm:border-b-0 sm:max-xl:odd:pr-5 sm:max-xl:even:border-l sm:max-xl:even:pl-5 sm:max-xl:only:pr-0 sm:max-xl:last:odd:col-span-2 sm:max-xl:[&:nth-child(3)]:border-t sm:max-xl:[&:nth-child(3)]:px-0 xl:border-l xl:px-5 xl:first:border-l-0 xl:first:pl-0 xl:last:pr-0"
      data-testid="account-summary-metric"
    >
      <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </div>
      <div className="mt-2 font-mono text-xl font-semibold tabular-nums text-foreground group-first/metric:text-3xl sm:text-2xl">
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
