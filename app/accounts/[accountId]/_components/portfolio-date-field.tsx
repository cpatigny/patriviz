'use client';

/**
 * @fileoverview Shared date picker field used by account transaction and
 * valuation forms.
 */

import { format } from 'date-fns';
import { CalendarDays } from 'lucide-react';
import { useId, useState, type RefObject } from 'react';

import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { FormFieldLabel } from '@/components/ui/form-field-label';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { appFormControlClassName } from '@/lib/styles/form-controls';
import { cn } from '@/lib/utils';

type PortfolioDateFieldProps = {
  ariaLabel: string;
  buttonRef?: RefObject<HTMLButtonElement | null>;
  disabled?: boolean;
  hiddenInputName?: string;
  label: string;
  max?: string;
  placeholder?: string;
  required?: boolean;
  startYearOffset?: number;
  value: string;
  describedBy?: string | undefined;
  error?: string | undefined;
  invalid?: boolean | undefined;
  onChange: (nextValue: string) => void;
};

/**
 * Shared date field with a calendar popover and normalized `yyyy-MM-dd`
 * output.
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
  placeholder = 'Sélectionnez une date',
  required = true,
  startYearOffset = 30,
  value,
  onChange,
}: PortfolioDateFieldProps) {
  const errorId = useId();
  const selectedDate = getDateFromInputValue(value);
  const [isOpen, setIsOpen] = useState(false);
  const [displayMonth, setDisplayMonth] = useState<Date>(
    () => selectedDate ?? new Date(),
  );
  const { endMonth, maxDate, startMonth } = getDateFieldCalendarBounds(
    max,
    startYearOffset,
  );
  const combinedDescribedBy = [describedBy, error ? errorId : undefined]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="space-y-2">
      <FormFieldLabel required={required} optional={!required}>
        {label}
      </FormFieldLabel>
      <PortfolioDateHiddenInput name={hiddenInputName} value={value} />
      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger
          render={
            <Button
              ref={buttonRef}
              type="button"
              variant="outline"
              size="lg"
              className={cn(
                appFormControlClassName,
                'h-11 w-full justify-between rounded-xl px-3.5 text-left font-normal hover:bg-app-fill-hover',
                getDateButtonMutedClassName(selectedDate),
              )}
              aria-label={ariaLabel}
              aria-describedby={combinedDescribedBy || undefined}
              aria-invalid={invalid || error ? 'true' : undefined}
              aria-required={required ? 'true' : undefined}
              disabled={disabled}
            >
              <PortfolioDateTriggerLabel
                placeholder={placeholder}
                selectedDate={selectedDate}
              />
              <CalendarDays
                aria-hidden="true"
                className="h-4 w-4 text-app-text-subtle"
              />
            </Button>
          }
        />
        <PopoverContent
          align="start"
          className="w-auto overflow-hidden rounded-xl border-border bg-card p-0"
        >
          <Calendar
            mode="single"
            selected={selectedDate ?? undefined}
            month={displayMonth}
            onMonthChange={setDisplayMonth}
            startMonth={startMonth}
            endMonth={endMonth}
            disabled={maxDate ? { after: maxDate } : undefined}
            onSelect={(date) => {
              if (!date) {
                return;
              }

              onChange(formatDateInputValue(date));
              setDisplayMonth(date);
              setIsOpen(false);
            }}
          />
        </PopoverContent>
      </Popover>
      <PortfolioDateFieldError id={errorId} message={error} />
    </div>
  );
}

function PortfolioDateHiddenInput({
  name,
  value,
}: {
  name: string | undefined;
  value: string;
}) {
  if (!name) {
    return null;
  }

  return <input type="hidden" name={name} value={value} />;
}

function PortfolioDateTriggerLabel({
  placeholder,
  selectedDate,
}: {
  placeholder: string;
  selectedDate: Date | null;
}) {
  return (
    <span>
      {selectedDate ? format(selectedDate, 'dd/MM/yyyy') : placeholder}
    </span>
  );
}

function PortfolioDateFieldError({
  id,
  message,
}: {
  id: string;
  message: string | undefined;
}) {
  if (!message) {
    return null;
  }

  return (
    <p id={id} className="text-sm text-red-300">
      {message}
    </p>
  );
}

function getDateButtonMutedClassName(selectedDate: Date | null) {
  return selectedDate ? undefined : 'text-app-text-subtle';
}

function getDateFieldCalendarBounds(
  max: string | undefined,
  startYearOffset: number,
) {
  const today = new Date();
  const maxDate = getDateFromInputValue(max ?? '');

  return {
    endMonth: maxDate ?? new Date(today.getFullYear() + 1, 11, 1),
    maxDate,
    startMonth: new Date(today.getFullYear() - startYearOffset, 0, 1),
  };
}

/**
 * Converts a yyyy-mm-dd form value into a local Date object for the calendar.
 *
 * @param value Raw date input value.
 * @returns Parsed local date or `null` when the value is incomplete.
 */
export function getDateFromInputValue(value: string) {
  if (!value) {
    return null;
  }

  const [year, month, day] = value.split('-').map(Number);

  if (!year || !month || !day) {
    return null;
  }

  return new Date(year, month - 1, day);
}

/**
 * Formats a Date object for native yyyy-mm-dd form fields.
 *
 * @param date Date to serialize.
 * @returns Date input value in yyyy-mm-dd format.
 */
export function formatDateInputValue(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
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
