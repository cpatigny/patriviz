'use client';

/**
 * @fileoverview Portfolio date-field adapter used by account transaction and
 * valuation forms.
 */

import type { RefObject } from 'react';

import {
  DatePickerField,
  formatDateInputValue,
  getDateFromInputValue,
} from '@/components/ui/date-picker-field';

type PortfolioDateFieldProps = {
  ariaLabel: string;
  buttonRef?: RefObject<HTMLInputElement | null>;
  describedBy?: string | undefined;
  disabled?: boolean;
  error?: string | undefined;
  hiddenInputName?: string;
  invalid?: boolean | undefined;
  label: string;
  max?: string;
  placeholder?: string;
  required?: boolean;
  startYearOffset?: number;
  value: string;
  onChange: (nextValue: string) => void;
};

/**
 * Renders a portfolio date field with manual French input and a calendar.
 *
 * @param props Date field props.
 * @returns A portfolio-compatible date field storing `yyyy-MM-dd` values.
 */
export function PortfolioDateField({
  ariaLabel,
  buttonRef,
  describedBy,
  disabled = false,
  error,
  hiddenInputName,
  invalid,
  label,
  max,
  placeholder = 'jj/mm/aaaa',
  required = true,
  startYearOffset = 30,
  value,
  onChange,
}: PortfolioDateFieldProps) {
  return (
    <DatePickerField
      ariaLabel={ariaLabel}
      describedBy={describedBy}
      disabled={disabled}
      error={error}
      hiddenInputName={hiddenInputName}
      inputRef={buttonRef}
      invalid={invalid}
      label={label}
      max={max}
      placeholder={placeholder}
      required={required}
      startYearOffset={startYearOffset}
      value={value}
      onChange={onChange}
    />
  );
}

/**
 * Returns today's date formatted for portfolio date form fields.
 *
 * @returns Current local date in yyyy-mm-dd format.
 */
export function getTodayDateInputValue() {
  return formatDateInputValue(new Date());
}

const ACCOUNT_HISTORY_BEFORE_OPENED_MESSAGE =
  'La date ne peut pas être antérieure à l’ouverture du compte.';
const FUTURE_HISTORY_DATE_MESSAGE = 'La date ne peut pas être dans le futur.';
/**
 * Checks the inclusive history window once a form date is complete.
 *
 * @param input ISO form date, optional account opening date and local current day.
 * @returns The date restriction to show, or null while editing or inside the window.
 */
export function getPortfolioHistoryDateBoundaryError({
  value,
  accountOpenedAt,
  todayDateInputValue,
}: {
  value: string;
  accountOpenedAt: string | undefined;
  todayDateInputValue: string;
}) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  if (accountOpenedAt && value < accountOpenedAt)
    return ACCOUNT_HISTORY_BEFORE_OPENED_MESSAGE;
  if (todayDateInputValue && value > todayDateInputValue)
    return FUTURE_HISTORY_DATE_MESSAGE;
  return null;
}

export { formatDateInputValue, getDateFromInputValue };
