'use client';

/**
 * @fileoverview Shared single-date picker field built on the app Calendar
 * primitive and Base UI popover.
 */

import { format } from 'date-fns';
import { CalendarDays } from 'lucide-react';
import { useId, useState, type RefObject } from 'react';
import type { Matcher } from 'react-day-picker';

import { appFormControlClassName } from '@/lib/styles/form-controls';
import { cn } from '@/lib/utils';

import { Button } from './button';
import { Calendar } from './calendar';
import { DateInput, parseFrenchDateInputText } from './date-input';
import { FormFieldLabel } from './form-field-label';
import { Popover, PopoverContent, PopoverTrigger } from './popover';

type DatePickerFieldProps = {
  ariaLabel?: string;
  className?: string;
  describedBy?: string | undefined;
  description?: string | undefined;
  disabled?: boolean;
  error?: string | undefined;
  hiddenInputName?: string | undefined;
  inputRef?: RefObject<HTMLInputElement | null> | undefined;
  invalid?: boolean | undefined;
  label: string;
  max?: string | undefined;
  min?: string | undefined;
  onChange: (nextValue: string) => void;
  /** Reports whether the displayed draft is committed and valid (blank is allowed). */
  onDraftValidityChange?: ((valid: boolean) => void) | undefined;
  placeholder?: string;
  readOnly?: boolean;
  reserveDescriptionSpace?: boolean;
  required?: boolean;
  startYearOffset?: number | undefined;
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
  describedBy,
  description,
  disabled = false,
  error,
  hiddenInputName,
  inputRef,
  invalid,
  label,
  max,
  min,
  onChange,
  onDraftValidityChange,
  placeholder = 'jj/mm/aaaa',
  readOnly = false,
  reserveDescriptionSpace = false,
  required = false,
  startYearOffset,
  value,
}: DatePickerFieldProps) {
  const fieldId = useId();
  const descriptionId = `${fieldId}-description`;
  const errorId = `${fieldId}-error`;
  const selectedDate = getDateFromInputValue(value);
  const combinedDescribedBy = getDatePickerFieldDescribedBy({
    describedBy,
    description,
    descriptionId,
    error,
    errorId,
  });

  return (
    <div
      className={cn(
        'grid min-w-0 self-start gap-1.5 text-sm font-medium text-foreground dark:text-white',
        className,
      )}
    >
      <FormFieldLabel htmlFor={fieldId} required={required}>
        {label}
      </FormFieldLabel>
      <DatePickerHiddenInput name={hiddenInputName} value={value} />
      <DatePickerControl
        ariaDescribedBy={combinedDescribedBy || undefined}
        ariaLabel={ariaLabel ?? label}
        disabled={disabled}
        inputRef={inputRef}
        invalid={invalid || Boolean(error)}
        inputId={fieldId}
        max={max}
        min={min}
        onChange={onChange}
        onDraftValidityChange={onDraftValidityChange}
        placeholder={placeholder}
        readOnly={readOnly}
        required={required}
        selectedDate={selectedDate}
        startYearOffset={startYearOffset}
      />
      <DatePickerFieldDescription
        description={description}
        id={descriptionId}
        reserveSpace={reserveDescriptionSpace}
      />
      <DatePickerFieldError id={errorId} message={error} />
    </div>
  );
}

function getDatePickerFieldDescribedBy({
  describedBy,
  description,
  descriptionId,
  error,
  errorId,
}: {
  describedBy: string | undefined;
  description: string | undefined;
  descriptionId: string;
  error: string | undefined;
  errorId: string;
}) {
  return [
    describedBy,
    description ? descriptionId : undefined,
    error ? errorId : undefined,
  ]
    .filter(Boolean)
    .join(' ');
}

function DatePickerFieldDescription({
  description,
  id,
  reserveSpace,
}: {
  description: string | undefined;
  id: string;
  reserveSpace: boolean;
}) {
  if (description) {
    return (
      <span id={id} className="text-xs leading-5 text-muted-foreground">
        {description}
      </span>
    );
  }

  if (reserveSpace) {
    return (
      <span aria-hidden="true" className="text-xs leading-5 opacity-0">
        Alignement du champ
      </span>
    );
  }

  return null;
}

function DatePickerFieldError({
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
    <span id={id} className="text-xs leading-5 text-destructive">
      {message}
    </span>
  );
}

function DatePickerHiddenInput({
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

function DatePickerControl({
  ariaDescribedBy,
  ariaLabel,
  disabled,
  inputRef,
  invalid,
  inputId,
  max,
  min,
  onChange,
  onDraftValidityChange,
  placeholder,
  readOnly,
  required,
  selectedDate,
  startYearOffset,
}: {
  ariaDescribedBy: string | undefined;
  ariaLabel: string;
  disabled: boolean;
  inputRef: RefObject<HTMLInputElement | null> | undefined;
  invalid: boolean;
  inputId: string;
  max: string | undefined;
  min: string | undefined;
  onChange: (nextValue: string) => void;
  /** Reports whether the displayed draft is committed and valid (blank is allowed). */
  onDraftValidityChange?: ((valid: boolean) => void) | undefined;
  placeholder: string;
  readOnly: boolean;
  required: boolean;
  selectedDate: Date | null;
  startYearOffset: number | undefined;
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
      disabled={disabled}
      inputRef={inputRef}
      invalid={invalid}
      inputId={inputId}
      key={selectedDate ? formatDateInputValue(selectedDate) : 'empty-date'}
      max={max}
      min={min}
      onChange={onChange}
      onDraftValidityChange={onDraftValidityChange}
      placeholder={placeholder}
      required={required}
      selectedDate={selectedDate}
      startYearOffset={startYearOffset}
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
  disabled,
  inputRef,
  invalid,
  inputId,
  max,
  min,
  onChange,
  onDraftValidityChange,
  placeholder,
  required,
  selectedDate,
  startYearOffset,
}: {
  ariaDescribedBy: string | undefined;
  ariaLabel: string;
  disabled: boolean;
  inputRef: RefObject<HTMLInputElement | null> | undefined;
  invalid: boolean;
  inputId: string;
  max: string | undefined;
  min: string | undefined;
  onChange: (nextValue: string) => void;
  /** Reports whether the displayed draft is committed and valid (blank is allowed). */
  onDraftValidityChange?: ((valid: boolean) => void) | undefined;
  placeholder: string;
  required: boolean;
  selectedDate: Date | null;
  startYearOffset: number | undefined;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [draftValue, setDraftValue] = useState(() =>
    formatDatePickerDraftValue(selectedDate),
  );
  const [draftError, setDraftError] = useState<string | null>(null);
  const [displayMonth, setDisplayMonth] = useState<Date>(
    () => selectedDate ?? new Date(),
  );
  const calendarBounds = getDatePickerCalendarBounds(min, max, startYearOffset);
  const disabledMatchers = getDatePickerDisabledMatchers(min, max);
  const combinedDescribedBy = [
    ariaDescribedBy,
    draftError ? `${inputId}-draft-error` : undefined,
  ]
    .filter(Boolean)
    .join(' ');

  function commitDraftValue() {
    const result = parseFrenchDateInputText(draftValue);

    if (result.status === 'empty') {
      onChange('');
      onDraftValidityChange?.(true);
      setDraftError(null);
      return;
    }

    if (result.status === 'invalid') {
      onDraftValidityChange?.(false);
      setDraftError('Saisissez une date au format jj/mm/aaaa.');
      return;
    }

    onChange(formatDateInputValue(result.date));
    onDraftValidityChange?.(true);
    setDisplayMonth(result.date);
    setDraftValue(formatDatePickerDraftValue(result.date));
    setDraftError(null);
  }

  return (
    <>
      <div className="relative">
        <DateInput
          ref={inputRef}
          id={inputId}
          aria-label={ariaLabel}
          aria-describedby={combinedDescribedBy || undefined}
          aria-invalid={draftError || invalid ? 'true' : undefined}
          aria-required={required ? 'true' : undefined}
          autoComplete="off"
          className={cn(
            'h-11 min-h-0 w-full pr-11',
            !draftValue && 'text-app-text-subtle',
          )}
          disabled={disabled}
          placeholder={placeholder}
          required={required}
          value={draftValue}
          onBlur={commitDraftValue}
          onValueChange={(nextValue) => {
            setDraftValue(nextValue);
            const parsedDraft = parseFrenchDateInputText(nextValue);
            const isCommitted =
              parsedDraft.status === 'empty'
                ? selectedDate === null
                : parsedDraft.status === 'valid' &&
                  selectedDate !== null &&
                  formatDateInputValue(parsedDraft.date) ===
                    formatDateInputValue(selectedDate);
            onDraftValidityChange?.(isCommitted);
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
                disabled={disabled}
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
                onDraftValidityChange?.(true);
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
          id={`${inputId}-draft-error`}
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
  startYearOffset: number | undefined,
) {
  const startMonth = getDateFromInputValue(min ?? '');
  const endMonth = getDateFromInputValue(max ?? '');
  const fallbackStartMonth =
    startYearOffset === undefined
      ? null
      : new Date(new Date().getFullYear() - startYearOffset, 0, 1);

  return {
    ...(startMonth || fallbackStartMonth
      ? { startMonth: startMonth ?? fallbackStartMonth ?? undefined }
      : {}),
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
