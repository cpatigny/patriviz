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

/**
 * Returns whether one normalized form date is before a lower date boundary.
 *
 * @param value Candidate `yyyy-MM-dd` date value.
 * @param minimumDate Earliest allowed `yyyy-MM-dd` date value.
 * @returns Whether the candidate is complete and before the boundary.
 */
export function isDateInputBeforeMinimum(
  value: string,
  minimumDate: string | undefined,
) {
  return isNormalizedDateInputValue(value) && Boolean(minimumDate)
    ? value < minimumDate!
    : false;
}

/**
 * Returns whether one normalized form date is after an upper date boundary.
 *
 * @param value Candidate `yyyy-MM-dd` date value.
 * @param maximumDate Latest allowed `yyyy-MM-dd` date value.
 * @returns Whether the candidate is complete and after the boundary.
 */
export function isDateInputAfterMaximum(
  value: string,
  maximumDate: string | undefined,
) {
  return isNormalizedDateInputValue(value) && Boolean(maximumDate)
    ? value > maximumDate!
    : false;
}

function isNormalizedDateInputValue(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export { formatDateInputValue, getDateFromInputValue };
