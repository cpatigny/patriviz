'use client';

/**
 * @fileoverview Account-level gross and estimated net unrealized gain details.
 */

import { ArrowRight, CircleQuestionMark } from 'lucide-react';
import { useSyncExternalStore } from 'react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { formatMoneyCurrency } from '@/lib/formatters/money';
import { centsToMoneyAmount } from '@/lib/portfolio/tax/estimates/portfolio-tax-estimates';
import { cn } from '@/lib/utils';

import { MetricShareBar } from './metric-share-bar';

const METRIC_SHARE_PERCENTAGE_FORMATTER = new Intl.NumberFormat('fr-FR', {
  maximumFractionDigits: 1,
  minimumFractionDigits: 0,
  style: 'percent',
});

/**
 * One account contribution to the unrealized gain/loss dashboard metric.
 */
export type DashboardUnrealizedGainLossBreakdownRow = {
  accountId: string;
  accountName: string;
  afterTaxGainCents: number | null;
  grossValue: string;
  secondaryLabel: string;
  status: 'estimated' | 'partial' | 'exempt' | 'not_estimable';
};

type UnrealizedGainLossAccountBreakdownProps = {
  currency: string;
  rows: readonly DashboardUnrealizedGainLossBreakdownRow[];
  showDivider?: boolean | undefined;
  triggerLabel?: string | undefined;
  triggerVariant?: 'action' | 'icon';
};

const UNREALIZED_GAIN_LOSS_ACCOUNT_BREAKDOWN_TITLE = 'Plus-value par compte';

/**
 * Renders per-account gross and estimated net unrealized gain/loss amounts.
 *
 * @param currency Currency used to format row values.
 * @param rows Non-zero account rows contributing to unrealized gain/loss.
 * @param triggerVariant Visual trigger variant used by the parent card.
 * @returns A dialog trigger and account-level detail dialog.
 */
export function UnrealizedGainLossAccountBreakdown({
  currency,
  rows,
  showDivider = true,
  triggerLabel = UNREALIZED_GAIN_LOSS_ACCOUNT_BREAKDOWN_TITLE,
  triggerVariant = 'action',
}: UnrealizedGainLossAccountBreakdownProps) {
  const hydrated = useSyncExternalStore(
    emptySubscribe,
    getClientSnapshot,
    getServerSnapshot,
  );

  if (rows.length === 0) {
    return null;
  }

  const isIconTrigger = triggerVariant === 'icon';

  return (
    <div
      className={
        !isIconTrigger && showDivider
          ? 'border-t border-border/70 pt-3'
          : undefined
      }
    >
      <Dialog>
        <DialogTrigger
          render={
            <Button
              aria-label={
                isIconTrigger ? `Voir le détail : ${triggerLabel}` : undefined
              }
              size={isIconTrigger ? 'icon-xs' : 'default'}
              disabled={!hydrated}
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
              <span>{triggerLabel}</span>
              <ArrowRight aria-hidden="true" className="size-4" />
            </>
          )}
        </DialogTrigger>
        <DialogContent className="w-[min(92vw,38rem)]">
          <DialogHeader className="mb-4">
            <DialogTitle className="text-lg font-semibold text-white">
              {UNREALIZED_GAIN_LOSS_ACCOUNT_BREAKDOWN_TITLE}
            </DialogTitle>
          </DialogHeader>
          <UnrealizedGainLossAccountBreakdownRows
            currency={currency}
            rows={rows}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}

function emptySubscribe() {
  return () => undefined;
}

function getClientSnapshot() {
  return true;
}

function getServerSnapshot() {
  return false;
}

function UnrealizedGainLossAccountBreakdownRows({
  currency,
  rows,
}: {
  currency: string;
  rows: readonly DashboardUnrealizedGainLossBreakdownRow[];
}) {
  const totalAbsoluteValue = rows.reduce(
    (total, row) => total + Math.abs(Number(row.grossValue)),
    0,
  );

  return (
    <dl className="grid gap-3 text-sm">
      {rows.map((row) => (
        <UnrealizedGainLossAccountBreakdownRow
          currency={currency}
          key={row.accountId}
          row={row}
          totalAbsoluteValue={totalAbsoluteValue}
        />
      ))}
    </dl>
  );
}

function UnrealizedGainLossAccountBreakdownRow({
  currency,
  row,
  totalAbsoluteValue,
}: {
  currency: string;
  row: DashboardUnrealizedGainLossBreakdownRow;
  totalAbsoluteValue: number;
}) {
  const grossValue = Number(row.grossValue);
  const percentage =
    totalAbsoluteValue > 0
      ? (Math.abs(grossValue) / totalAbsoluteValue) * 100
      : 0;
  const netDisplay = getEstimatedNetGainDisplay(row, currency);
  const grossToneClassName = getAmountToneClassName(grossValue);

  return (
    <div className="rounded-lg border border-border/70 bg-muted/40 px-3.5 py-3">
      <div className="grid gap-3">
        <div className="flex min-w-0 items-start justify-between gap-3">
          <dt className="min-w-0">
            <span className="block truncate font-medium text-white">
              {row.accountName}
            </span>
            <span className="block text-xs text-muted-foreground">
              {row.secondaryLabel}
            </span>
          </dt>
          <span
            className={cn(
              'shrink-0 rounded-full border px-2 py-0.5 text-xs font-medium',
              netDisplay.statusClassName,
            )}
          >
            {netDisplay.status}
          </span>
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          <dd className="rounded-md border border-border/60 bg-muted/25 px-3 py-2.5">
            <span className="block text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Brut
            </span>
            <span
              className={cn(
                'mt-1 block font-mono text-sm font-semibold tabular-nums',
                grossToneClassName,
              )}
            >
              {formatMoneyCurrency(row.grossValue, currency)}
            </span>
          </dd>
          <dd
            className={cn(
              'rounded-md border px-3 py-2.5',
              netDisplay.surfaceClassName,
            )}
          >
            <span className="block text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Net estimé
            </span>
            <span
              className={cn(
                'mt-1 block font-mono text-sm font-semibold tabular-nums',
                netDisplay.amountClassName,
              )}
            >
              {netDisplay.amount}
            </span>
          </dd>
        </div>

        <MetricShareBar
          label={`Part relative de ${row.accountName}`}
          percentage={percentage}
          tone={grossValue < 0 ? 'negative' : 'positive'}
        />
        <p className="text-xs font-medium tabular-nums text-muted-foreground">
          {formatMetricSharePercentage(percentage)}
        </p>
      </div>
    </div>
  );
}

function getEstimatedNetGainDisplay(
  row: DashboardUnrealizedGainLossBreakdownRow,
  currency: string,
) {
  if (row.afterTaxGainCents === null) {
    return {
      amount: formatMoneyCurrency(row.grossValue, currency),
      amountClassName: getAmountToneClassName(Number(row.grossValue)),
      status: 'Brut conservé',
      statusClassName: 'border-amber-500/25 bg-amber-500/10 text-amber-200',
      surfaceClassName: 'border-amber-500/25 bg-amber-500/5',
    };
  }

  const afterTaxGain = row.afterTaxGainCents / 100;

  return {
    amount: formatMoneyCurrency(
      centsToMoneyAmount(row.afterTaxGainCents),
      currency,
    ),
    amountClassName: getAmountToneClassName(afterTaxGain),
    status: getEstimatedNetGainStatus(row.status),
    statusClassName: getEstimatedNetGainStatusClassName(row.status),
    surfaceClassName: getEstimatedNetGainSurfaceClassName(row.status),
  };
}

function getAmountToneClassName(value: number) {
  if (value > 0) {
    return 'text-emerald-200';
  }

  if (value < 0) {
    return 'text-red-200';
  }

  return 'text-white';
}

function getEstimatedNetGainStatus(
  status: DashboardUnrealizedGainLossBreakdownRow['status'],
) {
  if (status === 'partial') {
    return 'Partiel';
  }

  if (status === 'exempt') {
    return 'Exonéré';
  }

  return 'Estimé';
}

function getEstimatedNetGainStatusClassName(
  status: DashboardUnrealizedGainLossBreakdownRow['status'],
) {
  if (status === 'partial') {
    return 'border-amber-500/25 bg-amber-500/10 text-amber-200';
  }

  if (status === 'exempt') {
    return 'border-sky-500/25 bg-sky-500/10 text-sky-200';
  }

  return 'border-emerald-500/25 bg-emerald-500/10 text-emerald-200';
}

function getEstimatedNetGainSurfaceClassName(
  status: DashboardUnrealizedGainLossBreakdownRow['status'],
) {
  if (status === 'partial') {
    return 'border-amber-500/25 bg-amber-500/5';
  }

  if (status === 'exempt') {
    return 'border-sky-500/25 bg-sky-500/5';
  }

  return 'border-emerald-500/25 bg-emerald-500/5';
}

function formatMetricSharePercentage(value: number) {
  return METRIC_SHARE_PERCENTAGE_FORMATTER.format(value / 100);
}
