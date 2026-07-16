'use client';

/**
 * @fileoverview Shared single-date picker field built on the app Calendar
 * primitive and Base UI popover.
 */

import { format } from 'date-fns';
import { CalendarDays } from 'lucide-react';
import { useId, useState } from 'react';
import type { Matcher } from 'react-day-picker';

import { appFormControlClassName } from '@/lib/styles/form-controls';
import { cn } from '@/lib/utils';

import { Button } from './button';
import { Calendar } from './calendar';
import { DateInput, parseFrenchDateInputText } from './date-input';
import { Popover, PopoverContent, PopoverTrigger } from './popover';

type DatePickerFieldProps = {
  ariaLabel?: string;
  className?: string;
  description?: string | undefined;
  label: string;
  max?: string | undefined;
  min?: string | undefined;
  onChange: (nextValue: string) => void;
  placeholder?: string;
  readOnly?: boolean;
  reserveDescriptionSpace?: boolean;
  value: string;
};

/**
 * Renders a labeled single-date picker that stores values as `yyyy-MM-dd`.
 *
 * @param props Date picker field props.
 * @returns A popover calendar date field.
 */
export function DatePickerField({
  ariaLabel,
  className,
  description,
  label,
  max,
  min,
  onChange,
  placeholder = 'jj/mm/aaaa',
  readOnly = false,
  reserveDescriptionSpace = false,
  value,
}: DatePickerFieldProps) {
  const fieldId = useId();
  const descriptionId = `${fieldId}-description`;
  const selectedDate = getDateFromInputValue(value);
  const hasDescription = Boolean(description);

  return (
    <div
      className={cn(
        'grid min-w-0 self-start gap-1.5 text-sm font-medium text-foreground dark:text-white',
        className,
      )}
    >
      <label htmlFor={fieldId}>{label}</label>
      <DatePickerControl
        ariaDescribedBy={hasDescription ? descriptionId : undefined}
        ariaLabel={ariaLabel ?? label}
        inputId={fieldId}
        max={max}
        min={min}
        onChange={onChange}
        placeholder={placeholder}
        readOnly={readOnly}
        selectedDate={selectedDate}
      />
      {description ? (
        <span
          id={descriptionId}
          className="text-xs leading-5 text-muted-foreground"
        >
          {description}
        </span>
      ) : reserveDescriptionSpace ? (
        <span aria-hidden="true" className="text-xs leading-5 opacity-0">
          Alignement du champ
        </span>
      ) : null}
    </div>
  );
}

function DatePickerControl({
  ariaDescribedBy,
  ariaLabel,
  inputId,
  max,
  min,
  onChange,
  placeholder,
  readOnly,
  selectedDate,
}: {
  ariaDescribedBy: string | undefined;
  ariaLabel: string;
  inputId: string;
  max: string | undefined;
  min: string | undefined;
  onChange: (nextValue: string) => void;
  placeholder: string;
  readOnly: boolean;
  selectedDate: Date | null;
}) {
  if (readOnly) {
    return (
      <ReadonlyDatePickerValue
        ariaDescribedBy={ariaDescribedBy}
        ariaLabel={ariaLabel}
        inputId={inputId}
        placeholder={placeholder}
        selectedDate={selectedDate}
      />
    );
  }

  return (
    <EditableDatePickerValue
      ariaDescribedBy={ariaDescribedBy}
      ariaLabel={ariaLabel}
      inputId={inputId}
      key={selectedDate ? formatDateInputValue(selectedDate) : 'empty-date'}
      max={max}
      min={min}
      onChange={onChange}
      placeholder={placeholder}
      selectedDate={selectedDate}
    />
  );
}

function ReadonlyDatePickerValue({
  ariaDescribedBy,
  ariaLabel,
  inputId,
  placeholder,
  selectedDate,
}: {
  ariaDescribedBy: string | undefined;
  ariaLabel: string;
  inputId: string;
  placeholder: string;
  selectedDate: Date | null;
}) {
  return (
    <div
      aria-label={ariaLabel}
      aria-describedby={ariaDescribedBy}
      aria-readonly="true"
      id={inputId}
      className={cn(
        appFormControlClassName,
        'flex h-11 min-h-0 w-full items-center justify-between rounded-xl px-3.5 text-left font-normal',
        !selectedDate && 'text-app-text-subtle',
      )}
    >
      <DatePickerFieldLabel
        placeholder={placeholder}
        selectedDate={selectedDate}
      />
      <CalendarDays
        aria-hidden="true"
        className="size-4 shrink-0 text-app-text-subtle"
      />
    </div>
  );
}

function EditableDatePickerValue({
  ariaDescribedBy,
  ariaLabel,
  inputId,
  max,
  min,
  onChange,
  placeholder,
  selectedDate,
}: {
  ariaDescribedBy: string | undefined;
  ariaLabel: string;
  inputId: string;
  max: string | undefined;
  min: string | undefined;
  onChange: (nextValue: string) => void;
  placeholder: string;
  selectedDate: Date | null;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [draftValue, setDraftValue] = useState(() =>
    formatDatePickerDraftValue(selectedDate),
  );
  const [draftError, setDraftError] = useState<string | null>(null);
  const [displayMonth, setDisplayMonth] = useState<Date>(
    () => selectedDate ?? new Date(),
  );
  const calendarBounds = getDatePickerCalendarBounds(min, max);
  const disabledMatchers = getDatePickerDisabledMatchers(min, max);
  const combinedDescribedBy = [
    ariaDescribedBy,
    draftError ? `${inputId}-error` : undefined,
  ]
    .filter(Boolean)
    .join(' ');

  function commitDraftValue() {
    const result = parseFrenchDateInputText(draftValue);

    if (result.status === 'empty') {
      onChange('');
      setDraftError(null);
      return;
    }

    if (result.status === 'invalid') {
      setDraftError('Saisissez une date au format jj/mm/aaaa.');
      return;
    }

    onChange(formatDateInputValue(result.date));
    setDisplayMonth(result.date);
    setDraftValue(formatDatePickerDraftValue(result.date));
    setDraftError(null);
  }

  return (
    <>
      <div className="relative">
        <DateInput
          id={inputId}
          aria-label={ariaLabel}
          aria-describedby={combinedDescribedBy || undefined}
          aria-invalid={draftError ? 'true' : undefined}
          autoComplete="off"
          className={cn(
            'h-11 min-h-0 w-full pr-11',
            !draftValue && 'text-app-text-subtle',
          )}
          placeholder={placeholder}
          value={draftValue}
          onBlur={commitDraftValue}
          onValueChange={(nextValue) => {
            setDraftValue(nextValue);
            setDraftError(null);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.currentTarget.blur();
            }
          }}
        />
        <Popover open={isOpen} onOpenChange={setIsOpen}>
          <PopoverTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Ouvrir le calendrier pour ${ariaLabel}`}
                className="absolute top-1/2 right-1.5 size-8 -translate-y-1/2 rounded-lg text-app-text-subtle hover:bg-app-fill-hover hover:text-foreground"
              >
                <CalendarDays aria-hidden="true" className="size-4" />
              </Button>
            }
          />
          <PopoverContent
            align="end"
            className={cn(
              'w-auto overflow-hidden rounded-xl border-border bg-card p-0',
            )}
          >
            <Calendar
              mode="single"
              selected={selectedDate ?? undefined}
              month={displayMonth}
              onMonthChange={setDisplayMonth}
              disabled={disabledMatchers}
              onSelect={(date) => {
                if (!date) {
                  return;
                }

                onChange(formatDateInputValue(date));
                setDraftValue(formatDatePickerDraftValue(date));
                setDraftError(null);
                setDisplayMonth(date);
                setIsOpen(false);
              }}
              {...calendarBounds}
            />
          </PopoverContent>
        </Popover>
      </div>
      {draftError ? (
        <span
          id={`${inputId}-error`}
          className="text-xs leading-5 text-destructive"
        >
          {draftError}
        </span>
      ) : null}
    </>
  );
}

function DatePickerFieldLabel({
  placeholder,
  selectedDate,
}: {
  placeholder: string;
  selectedDate: Date | null;
}) {
  return (
    <span className="min-w-0 truncate">
      {selectedDate ? format(selectedDate, 'dd/MM/yyyy') : placeholder}
    </span>
  );
}

function formatDatePickerDraftValue(date: Date | null) {
  return date ? format(date, 'dd/MM/yyyy') : '';
}

function getDatePickerCalendarBounds(
  min: string | undefined,
  max: string | undefined,
) {
  const startMonth = getDateFromInputValue(min ?? '');
  const endMonth = getDateFromInputValue(max ?? '');

  return {
    ...(startMonth ? { startMonth } : {}),
    ...(endMonth ? { endMonth } : {}),
  };
}

function getDatePickerDisabledMatchers(
  min: string | undefined,
  max: string | undefined,
): Matcher[] | undefined {
  const minDate = getDateFromInputValue(min ?? '');
  const maxDate = getDateFromInputValue(max ?? '');
  const matchers: Matcher[] = [];

  if (minDate) {
    matchers.push({ before: minDate });
  }

  if (maxDate) {
    matchers.push({ after: maxDate });
  }

  return matchers.length > 0 ? matchers : undefined;
}

/**
 * Converts a normalized date field value into a local Date object.
 *
 * @param value Raw `yyyy-MM-dd` value.
 * @returns Parsed local date or `null` when invalid or empty.
 */
export function getDateFromInputValue(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(value);

  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return date;
}

/**
 * Formats a Date object into the scenario-safe `yyyy-MM-dd` value.
 *
 * @param date Date selected from the calendar.
 * @returns Normalized date input value.
 */
export function formatDateInputValue(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}
