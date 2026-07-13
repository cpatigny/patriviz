'use client';

/**
 * @fileoverview Compact account-level breakdown rows for dashboard metric cards.
 */

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { formatMoneyCurrency } from '@/lib/formatters/money';
import { ArrowRight, CircleQuestionMark } from 'lucide-react';
import { MetricShareBar } from './metric-share-bar';

const METRIC_SHARE_PERCENTAGE_FORMATTER = new Intl.NumberFormat('fr-FR', {
  maximumFractionDigits: 1,
  minimumFractionDigits: 0,
  style: 'percent',
});

/**
 * One account contribution to a dashboard metric.
 */
export type DashboardAccountMetricBreakdownRow = {
  accountId: string;
  accountName: string;
  secondaryLabel: string;
  status?: 'complete' | 'not_computable' | 'partial';
  value: string | null;
};

type AccountMetricBreakdownProps = {
  currency: string;
  rows: readonly DashboardAccountMetricBreakdownRow[];
  title: string;
  triggerVariant?: 'action' | 'icon';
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
  triggerVariant = 'action',
}: AccountMetricBreakdownProps) {
  if (rows.length === 0) {
    return null;
  }

  const isIconTrigger = triggerVariant === 'icon';

  return (
    <div
      className={isIconTrigger ? undefined : 'border-t border-border/70 pt-3'}
    >
      <Dialog>
        <DialogTrigger
          render={
            <Button
              aria-label={`Voir le détail : ${title}`}
              size={isIconTrigger ? 'icon-xs' : 'default'}
              type="button"
              variant="ghost"
              className={
                isIconTrigger
                  ? 'text-muted-foreground hover:text-foreground aria-expanded:text-foreground'
                  : 'w-full justify-between rounded-xl px-0 py-2 text-sm text-muted-foreground hover:bg-transparent hover:text-white aria-expanded:bg-transparent aria-expanded:text-white'
              }
            />
          }
        >
          {isIconTrigger ? (
            <CircleQuestionMark aria-hidden="true" className="size-3.5" />
          ) : (
            <>
              <span>{title}</span>
              <ArrowRight aria-hidden="true" className="size-4" />
            </>
          )}
        </DialogTrigger>
        <DialogContent className="w-[min(92vw,30rem)]">
          <DialogHeader className="mb-4">
            <DialogTitle className="text-lg font-semibold text-white">
              {title}
            </DialogTitle>
          </DialogHeader>
          <AccountMetricBreakdownRows currency={currency} rows={rows} />
        </DialogContent>
      </Dialog>
    </div>
  );
}

function AccountMetricBreakdownRows({
  currency,
  rows,
}: {
  currency: string;
  rows: readonly DashboardAccountMetricBreakdownRow[];
}) {
  const totalAbsoluteValue = rows.reduce(
    (total, row) => total + Math.abs(Number(row.value ?? 0)),
    0,
  );

  return (
    <dl className="grid gap-3 text-sm">
      {rows.map((row) => (
        <AccountMetricBreakdownRow
          currency={currency}
          key={row.accountId}
          row={row}
          totalAbsoluteValue={totalAbsoluteValue}
        />
      ))}
    </dl>
  );
}

function AccountMetricBreakdownRow({
  currency,
  row,
  totalAbsoluteValue,
}: {
  currency: string;
  row: DashboardAccountMetricBreakdownRow;
  totalAbsoluteValue: number;
}) {
  const value = Number(row.value ?? 0);
  const percentage =
    totalAbsoluteValue > 0 ? (Math.abs(value) / totalAbsoluteValue) * 100 : 0;
  const nonComputable = row.status === 'not_computable' || row.value === null;
  const formattedValue =
    row.value === null
      ? 'Non calculable'
      : formatMoneyCurrency(row.value, currency);

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4">
        <dt className="min-w-0">
          <span className="block truncate text-white">{row.accountName}</span>
          <span className="block text-xs text-muted-foreground">
            {row.secondaryLabel}
          </span>
        </dt>
        <dd className="text-right">
          <span className="block font-mono text-xs font-medium tabular-nums text-white">
            {formattedValue}
          </span>
          {nonComputable ? null : (
            <span className="block text-xs tabular-nums text-muted-foreground">
              {row.status === 'partial'
                ? 'Estimation partielle'
                : formatMetricSharePercentage(percentage)}
            </span>
          )}
        </dd>
      </div>
      {nonComputable ? null : (
        <MetricShareBar
          label={`Part relative de ${row.accountName}`}
          percentage={percentage}
          tone={value < 0 ? 'negative' : 'positive'}
        />
      )}
    </div>
  );
}

function formatMetricSharePercentage(value: number) {
  return METRIC_SHARE_PERCENTAGE_FORMATTER.format(value / 100);
}
