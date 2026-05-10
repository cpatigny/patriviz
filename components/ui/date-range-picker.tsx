'use client';

/**
 * @fileoverview Shared date range picker built on the app Calendar primitive.
 */

import { format } from 'date-fns';
import { CalendarIcon, X } from 'lucide-react';
import { type DateRange } from 'react-day-picker';

import { cn } from '@/lib/utils';

import { Button } from './button';
import { Calendar } from './calendar';
import { Popover, PopoverContent, PopoverTrigger } from './popover';

type DateRangePickerProps = {
  align?: 'center' | 'end' | 'start';
  ariaLabel: string;
  buttonClassName?: string;
  clearLabel?: string;
  onSelect: (range: DateRange | undefined) => void;
  placeholder?: string;
  selected: DateRange | undefined;
};

/**
 * Renders a reusable popover date range picker with French date labels.
 *
 * @param align Popover alignment relative to the trigger.
 * @param ariaLabel Accessible trigger label prefix.
 * @param buttonClassName Optional classes applied to the trigger button.
 * @param clearLabel Label for the clear range action.
 * @param onSelect Called with the selected range.
 * @param placeholder Label shown when no range is selected.
 * @param selected Current selected date range.
 * @returns A popover-triggered range calendar.
 */
export function DateRangePicker({
  align = 'start',
  ariaLabel,
  buttonClassName,
  clearLabel = 'Effacer la période',
  onSelect,
  placeholder = 'Toutes les dates',
  selected,
}: DateRangePickerProps) {
  const label = getDateRangePickerLabel(selected, placeholder);
  const calendarProps = selected?.from ? { defaultMonth: selected.from } : {};

  return (
    <Popover>
      <PopoverTrigger
        render={
          <button
            type="button"
            aria-label={`${ariaLabel} : ${label}`}
            className={cn(
              'inline-flex items-center gap-1.5 text-left font-normal outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50',
              buttonClassName,
            )}
          >
            <CalendarIcon data-icon="inline-start" className="size-4" />
            <span className="truncate">{label}</span>
          </button>
        }
      />
      <PopoverContent className="w-auto p-0" align={align}>
        <Calendar
          mode="range"
          selected={selected}
          onSelect={onSelect}
          numberOfMonths={2}
          {...calendarProps}
        />
        {selected?.from || selected?.to ? (
          <div className="border-t border-border p-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-full justify-center text-muted-foreground hover:text-white"
              onClick={() => onSelect(undefined)}
            >
              <X className="size-3.5" />
              {clearLabel}
            </Button>
          </div>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}

/**
 * Formats a date range for compact trigger labels.
 *
 * @param range Current date range.
 * @param placeholder Text shown without selected dates.
 * @returns A French date range label.
 */
export function getDateRangePickerLabel(
  range: DateRange | undefined,
  placeholder = 'Toutes les dates',
) {
  if (!range?.from) {
    return placeholder;
  }

  if (!range.to) {
    return format(range.from, 'dd/MM/yyyy');
  }

  return `${format(range.from, 'dd/MM/yyyy')} - ${format(
    range.to,
    'dd/MM/yyyy',
  )}`;
}
