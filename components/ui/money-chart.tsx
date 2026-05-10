'use client';

/**
 * @fileoverview Shared presentation helpers for money-based charts.
 */

import type { ReactNode } from 'react';

import {
  formatCompactMoneyCurrency,
  formatFullUtcDate,
  formatMoneyCurrency,
  formatUtcDayMonth,
} from '@/lib/formatters/money';
import { cn } from '@/lib/utils';

/**
 * Shared palette for optional money-chart lines that can be selected by users.
 *
 * The first five colors are intentionally distinct because selectable charts
 * cap visible optional series at five lines.
 */
export const SELECTABLE_MONEY_CHART_SERIES_COLORS = [
  '#f97316',
  '#38bdf8',
  '#e879f9',
  '#facc15',
  '#fb7185',
] as const;

/**
 * Shared palette for fixed allocation charts where more than five categories
 * can be visible at once.
 */
export const MONEY_ALLOCATION_CHART_COLORS = [
  '#2dd4bf',
  '#f97316',
  '#38bdf8',
  '#a78bfa',
  '#facc15',
  '#fb7185',
  '#84cc16',
  '#f472b6',
] as const;

/**
 * Shared inner spacing for money line charts.
 */
export const MONEY_LINE_CHART_MARGIN = {
  bottom: 4,
  left: 0,
  right: 12,
  top: 12,
} as const;

/**
 * Shared Y axis spacing for compact money labels.
 */
export const MONEY_LINE_CHART_Y_AXIS_WIDTH = 58;
export const MONEY_LINE_CHART_Y_AXIS_TICK_MARGIN = 8;

/**
 * Formats a dated chart tick with the French short day/month display.
 *
 * @param timestamp UTC timestamp in milliseconds.
 * @returns Localized day/month label.
 */
export function formatMoneyChartDate(timestamp: number) {
  return formatUtcDayMonth(timestamp);
}

/**
 * Formats a full UTC date for chart headings and tooltips.
 *
 * @param value Date to format.
 * @returns Localized day/month/year label.
 */
export function formatMoneyChartFullDate(value: Date) {
  return formatFullUtcDate(value);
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
  return formatMoneyCurrency(amount, currency);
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
  return formatCompactMoneyCurrency(value, currency);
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
