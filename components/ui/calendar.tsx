'use client';

import { fr } from 'date-fns/locale';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { type ComponentProps, useEffect, useMemo, useRef } from 'react';
import {
  type DateRange,
  type DayButton,
  DayPicker,
  type MonthCaptionProps,
  type NavProps,
  useDayPicker,
} from 'react-day-picker';

import { Button, buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const MONTH_LABEL_FORMATTER = new Intl.DateTimeFormat('fr-FR', {
  month: 'short',
});

/**
 * Shared calendar primitive used by date-picking popovers across the app shell.
 */
export function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  ...props
}: ComponentProps<typeof DayPicker>) {
  return (
    <DayPicker
      locale={fr}
      showOutsideDays={showOutsideDays}
      className={cn('bg-card px-2 py-2 [--cell-size:1.9rem]', className)}
      classNames={{
        root: 'w-fit',
        months: 'flex flex-col gap-4 sm:flex-row',
        month: 'flex w-full flex-col gap-3',
        month_caption: 'mb-0.5',
        month_grid: 'mx-auto w-auto border-collapse',
        weekdays: 'mx-auto flex w-fit',
        weekday:
          'size-(--cell-size) rounded-md p-0 text-center text-[0.8rem] font-normal text-app-text-subtle select-none',
        week: 'mx-auto mt-1 flex w-fit',
        day: 'group/day relative size-(--cell-size) p-0 text-center select-none',
        outside: 'text-app-text-subtle opacity-50 aria-selected:text-zinc-200',
        disabled: 'text-app-text-subtle opacity-40',
        hidden: 'invisible',
        selected:
          'has-[[data-range-single=true]]:bg-transparent [&_button[data-range-single=true]]:!mx-auto [&_button[data-range-single=true]]:!size-[calc(var(--cell-size)-0.125rem)] [&_button[data-range-single=true]]:!rounded-md',
        range_start:
          'rounded-l-md bg-[var(--app-calendar-range-surface)] first:rounded-l-md last:rounded-r-md has-[[data-range-single=true]]:rounded-md has-[[data-range-single=true]]:bg-transparent [&_button]:!mx-0 [&_button]:!size-(--cell-size) [&_button]:!rounded-l-md [&_button]:!rounded-r-none [&_button]:!bg-[var(--app-calendar-range-selected-surface)] [&_button]:!text-[var(--app-calendar-range-selected-text)] [&_button[data-range-single=true]]:!mx-auto [&_button[data-range-single=true]]:!size-[calc(var(--cell-size)-0.125rem)] [&_button[data-range-single=true]]:!rounded-md',
        range_middle:
          'bg-[var(--app-calendar-range-surface)] first:rounded-l-md last:rounded-r-md [&_button]:!mx-0 [&_button]:!size-(--cell-size) [&_button]:!rounded-none [&_button]:!bg-transparent [&_button]:!text-[var(--app-calendar-range-middle-text)]',
        range_end:
          'rounded-r-md bg-[var(--app-calendar-range-surface)] first:rounded-l-md last:rounded-r-md [&_button]:!mx-0 [&_button]:!size-(--cell-size) [&_button]:!rounded-l-none [&_button]:!rounded-r-md [&_button]:!bg-[var(--app-calendar-range-selected-surface)] [&_button]:!text-[var(--app-calendar-range-selected-text)]',
        ...classNames,
      }}
      components={{
        Nav: CalendarNav,
        MonthCaption: CalendarMonthCaption,
        DayButton: CalendarDayButton,
      }}
      {...props}
    />
  );
}

function CalendarMonthCaption({ calendarMonth }: MonthCaptionProps) {
  const { dayPickerProps, goToMonth, nextMonth, previousMonth } =
    useDayPicker();
  const currentMonth = calendarMonth.date;
  const monthOptions = useMemo(
    () =>
      Array.from({ length: 12 }, (_, monthIndex) => ({
        label: formatMonthLabel(monthIndex),
        value: monthIndex,
      })),
    [],
  );
  const yearOptions = useMemo(() => {
    const startMonth = dayPickerProps.startMonth ?? new Date(1920, 0, 1);
    const endMonth =
      dayPickerProps.endMonth ?? new Date(new Date().getFullYear() + 1, 11, 1);
    const startYear = startMonth.getFullYear();
    const endYear = endMonth.getFullYear();

    return Array.from({ length: endYear - startYear + 1 }, (_, index) => {
      const year = startYear + index;
      return { label: String(year), value: year };
    });
  }, [dayPickerProps.endMonth, dayPickerProps.startMonth]);

  const changeMonth = (nextMonthIndex: number) => {
    goToMonth(new Date(currentMonth.getFullYear(), nextMonthIndex, 1));
  };

  const changeYear = (nextYear: number) => {
    goToMonth(new Date(nextYear, currentMonth.getMonth(), 1));
  };

  return (
    <div className="flex h-(--cell-size) items-center justify-center gap-0">
      <CalendarNavButton
        direction="previous"
        disabled={!previousMonth}
        onClick={() => previousMonth && goToMonth(previousMonth)}
        className="mr-2"
      />
      <div className="flex items-center gap-0.5">
        <CalendarCaptionSelect
          ariaLabel="Choisir le mois"
          name="calendar-month"
          triggerClassName="w-[4rem]"
          value={currentMonth.getMonth()}
          onChange={(value) => changeMonth(Number(value))}
          options={monthOptions}
        />
        <CalendarCaptionSelect
          ariaLabel="Choisir l’année"
          name="calendar-year"
          triggerClassName="w-[4.2rem]"
          value={currentMonth.getFullYear()}
          onChange={(value) => changeYear(Number(value))}
          options={yearOptions}
        />
      </div>
      <CalendarNavButton
        direction="next"
        disabled={!nextMonth}
        onClick={() => nextMonth && goToMonth(nextMonth)}
        className="ml-2"
      />
    </div>
  );
}

function CalendarCaptionSelect({
  ariaLabel,
  name,
  onChange,
  options,
  triggerClassName,
  value,
}: {
  ariaLabel: string;
  name: string;
  onChange: (value: string) => void;
  options: Array<{ label: string; value: number }>;
  triggerClassName?: string;
  value: number;
}) {
  return (
    <div className="group relative">
      <select
        aria-label={ariaLabel}
        name={name}
        value={String(value)}
        onChange={(event) => onChange(event.target.value)}
        className={cn(
          'h-8 appearance-none rounded-md border border-transparent bg-transparent px-2 pr-5 text-sm font-medium text-white outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50',
          triggerClassName,
        )}
      >
        {options.map((option) => (
          <option
            key={option.value}
            value={option.value}
            className="bg-card text-white"
          >
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-1 size-4 -translate-y-1/2 text-app-text-subtle transition-colors group-hover:text-white" />
    </div>
  );
}

function CalendarNavButton({
  className,
  direction,
  disabled,
  onClick,
}: {
  className?: string;
  direction: 'next' | 'previous';
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        buttonVariants({ variant: 'ghost', size: 'icon-sm' }),
        'size-(--cell-size) rounded-md border-transparent p-0 text-zinc-300 hover:bg-muted hover:text-white disabled:opacity-50',
        className,
      )}
      aria-label={direction === 'previous' ? 'Mois précédent' : 'Mois suivant'}
    >
      {direction === 'previous' ? (
        <ChevronLeft className="size-4" />
      ) : (
        <ChevronRight className="size-4" />
      )}
    </Button>
  );
}

function CalendarNav(props: NavProps) {
  void props;
  return <></>;
}

function CalendarDayButton({
  className,
  day,
  modifiers,
  ...props
}: ComponentProps<typeof DayButton>) {
  const ref = useRef<HTMLButtonElement>(null);
  const { selected } = useDayPicker<{ mode: 'range' }>();
  const isPartialRangeSelection = isOpenRangeStartSelection(selected, day.date);

  useEffect(() => {
    if (modifiers.focused) {
      ref.current?.focus();
    }
  }, [modifiers.focused]);

  return (
    <Button
      ref={ref}
      variant="ghost"
      size="icon-sm"
      data-day={day.date.toLocaleDateString()}
      data-selected-single={
        modifiers.selected &&
        !modifiers.range_start &&
        !modifiers.range_end &&
        !modifiers.range_middle
      }
      data-today={modifiers.today}
      data-range-single={isPartialRangeSelection}
      className={cn(
        'mx-auto size-[calc(var(--cell-size)-0.125rem)] rounded-md border border-transparent p-0 font-normal text-white',
        'group-data-[focused=true]/day:relative group-data-[focused=true]/day:z-10 group-data-[focused=true]/day:border-app-border-hover group-data-[focused=true]/day:ring-3 group-data-[focused=true]/day:ring-ring/50',
        'data-[today=true]:border-transparent data-[today=true]:bg-white/10 data-[today=true]:text-white',
        'data-[selected-single=true]:!border-transparent data-[selected-single=true]:!bg-[var(--app-calendar-range-selected-surface)] data-[selected-single=true]:!text-[var(--app-calendar-range-selected-text)] data-[selected-single=true]:hover:!bg-app-action-primary-hover data-[selected-single=true]:hover:!text-[var(--app-calendar-range-selected-text)]',
        className,
        isPartialRangeSelection &&
          '!mx-auto !size-[calc(var(--cell-size)-0.125rem)] [[data-range-single=true]&&]:!rounded-md',
      )}
      {...props}
    />
  );
}

function formatMonthLabel(monthIndex: number) {
  return MONTH_LABEL_FORMATTER.format(new Date(2026, monthIndex, 1));
}

function isOpenRangeStartSelection(
  selected: DateRange | undefined,
  date: Date,
) {
  if (!selected?.from || !isSameCalendarDay(selected.from, date)) {
    return false;
  }

  return !selected.to || isSameCalendarDay(selected.to, date);
}

function isSameCalendarDay(left: Date, right: Date) {
  return (
    left.getFullYear() === right.getFullYear() &&
    left.getMonth() === right.getMonth() &&
    left.getDate() === right.getDate()
  );
}
