/**
 * @fileoverview Shared dashboard allocation list card for ranked breakdowns.
 */

import type { ReactNode } from 'react';

import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { formatMoneyCurrency } from '@/lib/formatters/money';

import { MetricShareBar } from './metric-share-bar';

const ALLOCATION_PERCENTAGE_FORMATTER = new Intl.NumberFormat('fr-FR', {
  maximumFractionDigits: 1,
  minimumFractionDigits: 0,
  style: 'percent',
});

export type DashboardAllocationListRow = {
  detail: string;
  id: string;
  label: string;
  percentage: number;
  totalValue: number;
};

type DashboardAllocationListCardProps = {
  cardLabel?: string;
  currency: string;
  description: ReactNode;
  emptyAction?: ReactNode;
  emptyDescription: string;
  hasUnavailableData?: boolean;
  listLabel: string;
  rows: readonly DashboardAllocationListRow[];
  title: ReactNode;
  totalLabel: string;
  totalValue: number;
  unavailableDescription?: string;
  unavailableTitle?: string;
};

const ALLOCATION_LIST_MAX_HEIGHT_CLASS = 'max-h-[28rem]';

/**
 * Renders a reusable ranked allocation card with percentages and share bars.
 *
 * @param cardLabel Short uppercase card category label.
 * @param currency Currency used to display row and total values.
 * @param description Header description shown below the title.
 * @param emptyAction Optional action rendered in the empty state.
 * @param emptyDescription Explanation shown when no allocation row exists.
 * @param hasUnavailableData Whether unavailable copy should replace empty copy.
 * @param listLabel Accessible label for the row list.
 * @param rows Ranked allocation rows to display.
 * @param title Card title.
 * @param totalLabel Label shown before the card total.
 * @param totalValue Total value represented by the rows.
 * @param unavailableDescription Explanation shown when percentages cannot be displayed.
 * @param unavailableTitle Title shown when percentages cannot be displayed.
 * @returns A dashboard allocation card with consistent list styling.
 */
export function DashboardAllocationListCard({
  cardLabel = 'Répartition',
  currency,
  description,
  emptyAction,
  emptyDescription,
  hasUnavailableData = false,
  listLabel,
  rows,
  title,
  totalLabel,
  totalValue,
  unavailableDescription,
  unavailableTitle = 'Répartition indisponible',
}: DashboardAllocationListCardProps) {
  return (
    <Card className="px-6 py-6">
      <div className="space-y-5">
        <div className="space-y-2">
          <CardLabel>{cardLabel}</CardLabel>
          {typeof title === 'string' ? (
            <CardTitle size="lg">{title}</CardTitle>
          ) : (
            title
          )}
          <CardDescription>{description}</CardDescription>
        </div>

        {rows.length > 0 ? (
          <AllocationRows
            currency={currency}
            listLabel={listLabel}
            rows={rows}
            totalLabel={totalLabel}
            totalValue={totalValue}
          />
        ) : hasUnavailableData && unavailableDescription ? (
          <AllocationUnavailableState
            description={unavailableDescription}
            title={unavailableTitle}
          />
        ) : (
          <AllocationEmptyState
            action={emptyAction}
            description={emptyDescription}
          />
        )}
      </div>
    </Card>
  );
}

function AllocationRows({
  currency,
  listLabel,
  rows,
  totalLabel,
  totalValue,
}: {
  currency: string;
  listLabel: string;
  rows: readonly DashboardAllocationListRow[];
  totalLabel: string;
  totalValue: number;
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-4">
        <p className="text-sm text-muted-foreground">{totalLabel}</p>
        <p className="text-right font-mono text-xl font-semibold tabular-nums text-white">
          {formatMoneyCurrency(totalValue.toFixed(2), currency)}
        </p>
      </div>
      <ScrollArea
        className={`${ALLOCATION_LIST_MAX_HEIGHT_CLASS} after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:h-8 after:bg-gradient-to-t after:from-card after:to-transparent after:opacity-0 data-[overflow-y-end]:after:opacity-100`}
        contentClassName="min-w-0"
        viewportClassName="pr-5"
      >
        <div aria-label={listLabel} className="space-y-4" role="list">
          {rows.map((row) => (
            <AllocationListItem key={row.id} currency={currency} row={row} />
          ))}
        </div>
        <ScrollBar />
      </ScrollArea>
    </div>
  );
}

function AllocationListItem({
  currency,
  row,
}: {
  currency: string;
  row: DashboardAllocationListRow;
}) {
  return (
    <article className="min-w-0 space-y-2" role="listitem">
      <div className="flex min-w-0 items-start justify-between gap-3 text-sm">
        <div className="min-w-0 flex-1 overflow-hidden">
          <p className="break-words font-medium text-white">{row.label}</p>
          <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
            <span className="max-w-full min-w-0 break-words">{row.detail}</span>
            <span aria-hidden="true">·</span>
            <span className="shrink-0 font-mono tabular-nums">
              {formatMoneyCurrency(row.totalValue.toFixed(2), currency)}
            </span>
          </div>
        </div>
        <p className="shrink-0 whitespace-nowrap font-mono text-sm font-medium tabular-nums text-zinc-300">
          {formatAllocationPercentage(row.percentage)}
        </p>
      </div>
      <MetricShareBar
        label={`Part de ${row.label} dans la répartition`}
        percentage={row.percentage}
      />
    </article>
  );
}

function AllocationEmptyState({
  action,
  description,
}: {
  action?: ReactNode;
  description: string;
}) {
  return (
    <div className="space-y-4">
      <p className="text-sm leading-6 text-muted-foreground">{description}</p>
      {action}
    </div>
  );
}

function AllocationUnavailableState({
  description,
  title,
}: {
  description: string;
  title: string;
}) {
  return (
    <div className="space-y-2 rounded-2xl border border-border bg-background/40 px-4 py-4">
      <p className="text-sm font-medium text-white">{title}</p>
      <p className="text-sm leading-6 text-muted-foreground">{description}</p>
    </div>
  );
}

function formatAllocationPercentage(value: number) {
  return ALLOCATION_PERCENTAGE_FORMATTER.format(value / 100);
}
