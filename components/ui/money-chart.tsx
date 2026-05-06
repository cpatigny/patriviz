'use client';

/**
 * @fileoverview Shared presentation helpers for money-based charts.
 */

import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

/**
 * Shared palette for optional money-chart lines that can be selected by users.
 *
 * The first five colors are intentionally distinct because selectable charts
 * cap visible optional series at five lines.
 */
export const SELECTABLE_MONEY_CHART_SERIES_COLORS = [
  '#1f8f70',
  '#d1a85f',
  '#7c9fda',
  '#d07a8f',
  '#a8a29e',
] as const;

/**
 * Formats a dated chart tick with the French short day/month display.
 *
 * @param timestamp UTC timestamp in milliseconds.
 * @returns Localized day/month label.
 */
export function formatMoneyChartDate(timestamp: number) {
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    timeZone: 'UTC',
  }).format(new Date(timestamp));
}

/**
 * Formats a full UTC date for chart headings and tooltips.
 *
 * @param value Date to format.
 * @returns Localized day/month/year label.
 */
export function formatMoneyChartFullDate(value: Date) {
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(value);
}

/**
 * Formats a money amount with the requested account currency.
 *
 * @param amount Decimal string or number to format.
 * @param currency ISO currency code.
 * @returns Localized currency amount.
 */
export function formatMoneyChartCurrency(
  amount: number | string,
  currency: string,
) {
  return new Intl.NumberFormat('fr-FR', {
    currency,
    style: 'currency',
  }).format(Number(amount));
}

/**
 * Formats a compact money amount for chart axes.
 *
 * @param value Numeric money value.
 * @param currency ISO currency code.
 * @returns Localized compact currency amount.
 */
export function formatMoneyChartCompactCurrency(
  value: number,
  currency: string,
) {
  return new Intl.NumberFormat('fr-FR', {
    compactDisplay: 'short',
    currency,
    maximumFractionDigits: 1,
    notation: 'compact',
    style: 'currency',
  }).format(value);
}

/**
 * Shared legend row for money charts.
 *
 * @param props Legend item color, label, and stroke style.
 * @returns A compact legend label with a matching line sample.
 */
export function MoneyChartLegend({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-zinc-200',
        className,
      )}
    >
      {children}
    </div>
  );
}

/**
 * One item inside a money chart legend.
 *
 * @param props Line sample color, label, and optional dashed style.
 * @returns A labeled line sample.
 */
export function MoneyChartLegendItem({
  color,
  dashed = false,
  label,
}: {
  color: string;
  dashed?: boolean;
  label: string;
}) {
  return (
    <span className="inline-flex items-center gap-2">
      <span
        aria-hidden="true"
        className={cn('h-0.5 w-8 rounded-full', dashed && 'bg-transparent')}
        style={
          dashed
            ? {
                backgroundImage: `repeating-linear-gradient(to right, ${color} 0 0.3125rem, transparent 0.3125rem 0.5625rem)`,
              }
            : { backgroundColor: color }
        }
      />
      <span>{label}</span>
    </span>
  );
}
