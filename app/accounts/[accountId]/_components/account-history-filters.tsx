'use client';

/**
 * @fileoverview Shared local filters for account-detail history tables.
 */

import { CalendarIcon, RotateCcw, Search, X } from 'lucide-react';
import dynamic from 'next/dynamic';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  type ReactNode,
  useDeferredValue,
  useId,
  useMemo,
  useState,
} from 'react';
import type { DateRange } from 'react-day-picker';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PaginationControl } from '@/components/ui/pagination';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';

import { getDateKey } from './account-detail-formatters';
import {
  ACCOUNT_DETAIL_TAB_QUERY_KEY,
  type AccountDetailTabValue,
} from './account-detail-tab-values';
import {
  ALL_FILTER_VALUES,
  type AccountHistoryFilterOption,
  type AccountHistoryFilterState,
  type AccountHistoryQueryKeys,
} from './account-history-query';

export type {
  AccountHistoryFilterOption,
  AccountHistoryFilterState,
} from './account-history-query';

const HISTORY_FILTER_CONTROL_CLASS =
  'rounded-xl border border-border bg-app-surface-raised py-[0.6875rem] text-sm leading-5 text-zinc-200 hover:border-app-border-hover hover:bg-[var(--app-surface-active)] hover:text-white dark:border-border dark:bg-app-surface-raised dark:hover:border-app-border-hover dark:hover:bg-[var(--app-surface-active)]';

const DeferredCalendar = dynamic(
  () => import('@/components/ui/calendar').then((module) => module.Calendar),
  {
    loading: () => (
      <div className="h-[19rem] w-[38rem] max-w-[calc(100vw-2rem)] rounded-xl bg-muted/20" />
    ),
  },
);

type HistoryDateRange = DateRange;

type UseAccountHistoryFiltersInput<TItem> = {
  getDate: (item: TItem) => Date;
  getOptionValue?: ((item: TItem) => string | null) | undefined;
  getSearchText: (item: TItem) => string;
  items: readonly TItem[];
};

type UseAccountHistoryPaginationInput<TItem> = {
  items: readonly TItem[];
  pageSize: number;
  resetKey: string;
};

type UseAccountHistoryUrlControlsInput = {
  activeTab: AccountDetailTabValue;
  filters: AccountHistoryFilterState;
  keys: AccountHistoryQueryKeys;
};

type AccountHistoryHandlers = {
  resetFilters: () => void;
  setCurrentPage: (page: number) => void;
  setFilters: (filters: AccountHistoryFilterState) => void;
};

/**
 * Chooses URL-backed history handlers when a server history is active,
 * otherwise falls back to local client state handlers.
 *
 * @param input Local handlers and optional server URL controls.
 * @returns The handlers that should drive the visible history table.
 */
export function resolveAccountHistoryHandlers(input: {
  local: AccountHistoryHandlers;
  serverControls?: AccountHistoryHandlers | undefined;
  serverHistory?: unknown;
}) {
  if (input.serverControls && input.serverHistory) {
    return input.serverControls;
  }

  return input.local;
}

/**
 * Filters account history rows by free-text query, UTC date range, and an
 * optional categorical value while keeping the filter contract reusable across
 * operations and valuations.
 *
 * @param input History rows and row accessors.
 * @returns Filter state, filtered rows, and reset helpers.
 */
export function useAccountHistoryFilters<TItem>({
  getDate,
  getOptionValue,
  getSearchText,
  items,
}: UseAccountHistoryFiltersInput<TItem>) {
  const [filters, setFilters] = useState<AccountHistoryFilterState>({
    endDate: '',
    optionValue: ALL_FILTER_VALUES,
    query: '',
    startDate: '',
  });
  const deferredQuery = useDeferredValue(filters.query);
  const normalizedQuery = normalizeHistoryFilterText(deferredQuery);

  const filteredItems = useMemo(
    () =>
      getAccountHistoryFilteredItems({
        filters: {
          ...filters,
          query: normalizedQuery,
        },
        getDate,
        getOptionValue,
        getSearchText,
        items,
      }),
    [filters, getDate, getOptionValue, getSearchText, items, normalizedQuery],
  );

  const hasActiveFilters = hasAccountHistoryActiveFilters(filters);

  return {
    filteredItems,
    filters,
    hasActiveFilters,
    resetFilters: () => setFilters(getEmptyAccountHistoryFilters()),
    setFilters,
  };
}

/**
 * Applies account-history filters to visible rows. Server-paginated tables use
 * this for optimistic filtering while the URL-backed render catches up.
 *
 * @param input History rows, filter values, and row accessors.
 * @returns Rows matching the current filter state.
 */
export function getAccountHistoryFilteredItems<TItem>({
  filters,
  getDate,
  getOptionValue,
  getSearchText,
  items,
}: UseAccountHistoryFiltersInput<TItem> & {
  filters: AccountHistoryFilterState;
}) {
  const normalizedFilters = {
    ...filters,
    query: normalizeHistoryFilterText(filters.query),
  };

  return items.filter((item) =>
    matchesAccountHistoryFilters({
      filters: normalizedFilters,
      getDate,
      getOptionValue,
      getSearchText,
      item,
    }),
  );
}

/**
 * Paginates already-filtered account history rows or groups.
 *
 * @param input Items to paginate and the number of items per page.
 * @returns Current page metadata and the visible page items.
 */
export function useAccountHistoryPagination<TItem>({
  items,
  pageSize,
  resetKey,
}: UseAccountHistoryPaginationInput<TItem>) {
  const [paginationState, setPaginationState] = useState({
    currentPage: 1,
    resetKey,
  });
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
  const currentPage = Math.min(
    paginationState.resetKey === resetKey ? paginationState.currentPage : 1,
    pageCount,
  );

  const paginatedItems = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;

    return items.slice(startIndex, startIndex + pageSize);
  }, [currentPage, items, pageSize]);

  const setCurrentPage = (page: number) =>
    setPaginationState({
      currentPage: Math.min(Math.max(1, page), pageCount),
      resetKey,
    });

  return {
    currentPage,
    pageCount,
    paginatedItems,
    setCurrentPage,
  };
}

/**
 * Creates URL-backed handlers for server-paginated account history tables.
 *
 * @param input Current filter values, query param keys, and tab hash.
 * @returns Handlers compatible with the shared filter and pagination controls.
 */
export function useAccountHistoryUrlControls({
  activeTab,
  filters,
  keys,
}: UseAccountHistoryUrlControlsInput) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const filtersKey = getAccountHistoryPaginationResetKey(filters);
  const [optimisticState, setOptimisticState] = useState({
    baseKey: filtersKey,
    filters,
  });
  const visibleFilters =
    optimisticState.baseKey === filtersKey ? optimisticState.filters : filters;

  function navigateWithParams(nextParams: URLSearchParams) {
    nextParams.set(ACCOUNT_DETAIL_TAB_QUERY_KEY, activeTab);

    const query = nextParams.toString();

    router.replace(`${pathname}${query ? `?${query}` : ''}`, {
      scroll: false,
    });
  }

  function setFilters(nextFilters: AccountHistoryFilterState) {
    const nextParams = new URLSearchParams(searchParams.toString());
    setOptimisticState({
      baseKey: filtersKey,
      filters: nextFilters,
    });

    setOptionalSearchParam(nextParams, keys.query, nextFilters.query);
    setOptionalSearchParam(nextParams, keys.startDate, nextFilters.startDate);
    setOptionalSearchParam(nextParams, keys.endDate, nextFilters.endDate);
    setOptionalSearchParam(
      nextParams,
      keys.optionValue,
      nextFilters.optionValue === ALL_FILTER_VALUES
        ? ''
        : nextFilters.optionValue,
    );
    nextParams.delete(keys.page);
    navigateWithParams(nextParams);
  }

  function resetFilters() {
    setFilters(getEmptyAccountHistoryFilters());
  }

  function setCurrentPage(page: number) {
    const nextParams = new URLSearchParams(searchParams.toString());

    if (page <= 1) {
      nextParams.delete(keys.page);
    } else {
      nextParams.set(keys.page, String(page));
    }

    navigateWithParams(nextParams);
  }

  return {
    filters: visibleFilters,
    resetFilters,
    setCurrentPage,
    setFilters,
  };
}

type AccountHistoryFiltersBarProps = {
  action?: ReactNode;
  className?: string;
  filters: AccountHistoryFilterState;
  optionLabel?: string | undefined;
  optionPlaceholder?: string | undefined;
  options?: readonly AccountHistoryFilterOption[] | undefined;
  searchLabel: string;
  searchPlaceholder: string;
  onFiltersChange: (filters: AccountHistoryFilterState) => void;
  onReset: () => void;
};

type AccountHistoryPaginationFooterProps = {
  currentPage: number;
  itemLabelPlural?: string;
  itemLabelSingular?: string;
  onPageChange: (page: number) => void;
  pageCount: number;
  totalCount: number;
};

/**
 * Renders the shared account-history filter controls.
 *
 * @param props Current filters, labels, options, and change handlers.
 * @returns Responsive search/date/filter controls.
 */
export function AccountHistoryFiltersBar({
  action,
  className,
  filters,
  optionLabel,
  optionPlaceholder = 'Tous',
  options,
  searchLabel,
  searchPlaceholder,
  onFiltersChange,
  onReset,
}: AccountHistoryFiltersBarProps) {
  const instanceId = useId();
  const hasOptions = Boolean(options?.length);
  const hasActiveFilters = hasAccountHistoryActiveFilters(filters);
  const searchInputId = getAccountHistoryFilterInputId(searchLabel, instanceId);

  return (
    <div className={cn('space-y-2', className)}>
      <div className="flex flex-wrap items-start gap-2">
        <HistoryFilterField
          className="basis-full min-[36rem]:min-w-[16rem] min-[36rem]:basis-[18rem] min-[36rem]:grow"
          label={searchLabel}
        >
          <div className="relative">
            <Input
              aria-label={searchLabel}
              id={searchInputId}
              type="search"
              value={filters.query}
              placeholder={searchPlaceholder}
              className={cn(HISTORY_FILTER_CONTROL_CLASS, 'pr-3 pl-9')}
              onChange={(event) =>
                onFiltersChange({
                  ...filters,
                  query: event.target.value,
                })
              }
            />
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          </div>
        </HistoryFilterField>

        <HistoryFilterField
          className="min-w-[13.5rem] flex-1 basis-[13.5rem] min-[36rem]:grow-0 min-[36rem]:basis-[15rem]"
          label="Période"
        >
          <HistoryDateRangePicker
            ariaLabel="Période"
            endDate={filters.endDate}
            startDate={filters.startDate}
            onChange={(range) =>
              onFiltersChange({
                ...filters,
                endDate: range.endDate,
                startDate: range.startDate,
              })
            }
          />
        </HistoryFilterField>

        <div
          className={cn(
            'flex gap-2',
            hasOptions
              ? 'min-w-[13.75rem] flex-1 basis-[13.75rem] min-[36rem]:grow-0 min-[36rem]:basis-[15.25rem]'
              : 'shrink-0',
          )}
        >
          {hasOptions ? (
            <HistoryFilterField className="min-w-0 flex-1" label={optionLabel}>
              <Select
                value={filters.optionValue}
                onValueChange={(value) =>
                  onFiltersChange({
                    ...filters,
                    optionValue: value ?? ALL_FILTER_VALUES,
                  })
                }
              >
                <SelectTrigger
                  aria-label={optionLabel}
                  className={cn(
                    HISTORY_FILTER_CONTROL_CLASS,
                    'w-full px-3 data-[size=default]:py-[0.6875rem] [&_[data-slot=select-value]]:leading-5',
                  )}
                >
                  <SelectValue placeholder={optionPlaceholder}>
                    {getSelectedFilterOptionLabel({
                      optionPlaceholder,
                      options,
                      value: filters.optionValue,
                    })}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className="rounded-xl border-border bg-card text-white">
                  <SelectItem value={ALL_FILTER_VALUES}>
                    {optionPlaceholder}
                  </SelectItem>
                  {options?.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </HistoryFilterField>
          ) : null}

          <Button
            type="button"
            aria-label="Réinitialiser les filtres"
            title="Réinitialiser les filtres"
            variant="outline"
            size="sm"
            className={cn(
              'rounded-xl !border !border-border bg-app-surface-raised p-[0.8125rem] text-zinc-200 hover:!border-app-border-hover hover:bg-[var(--app-surface-active)] hover:text-white dark:!border-border dark:bg-app-surface-raised dark:hover:!border-app-border-hover dark:hover:bg-[var(--app-surface-active)]',
            )}
            onClick={onReset}
            disabled={!hasActiveFilters}
          >
            <RotateCcw className="size-4" />
          </Button>
        </div>

        {action ? <div className="min-w-fit shrink-0">{action}</div> : null}
      </div>
    </div>
  );
}

/**
 * Renders account-history result count and page navigation.
 *
 * @param props Pagination state and localized result labels.
 * @returns Footer row for a paginated account history table.
 */
export function AccountHistoryPaginationFooter({
  currentPage,
  itemLabelPlural = 'résultats',
  itemLabelSingular = 'résultat',
  onPageChange,
  pageCount,
  totalCount,
}: AccountHistoryPaginationFooterProps) {
  return (
    <div className="flex flex-col gap-3 pt-1 min-[36rem]:flex-row min-[36rem]:items-center min-[36rem]:justify-between">
      <p className="text-center text-sm whitespace-nowrap text-muted-foreground min-[36rem]:text-left">
        {totalCount.toLocaleString('fr-FR')}{' '}
        {totalCount > 1 ? itemLabelPlural : itemLabelSingular}
      </p>

      <PaginationControl
        currentPage={currentPage}
        pageCount={pageCount}
        onPageChange={onPageChange}
      />
    </div>
  );
}

/**
 * Builds a stable key that resets pagination only when filter values change.
 *
 * @param filters Account-history filter state.
 * @returns Stable pagination reset key.
 */
export function getAccountHistoryPaginationResetKey(
  filters: AccountHistoryFilterState,
) {
  return [
    filters.query,
    filters.startDate,
    filters.endDate,
    filters.optionValue,
  ].join('|');
}

function HistoryFilterField({
  children,
  className,
  label,
}: {
  children: ReactNode;
  className?: string;
  label: ReactNode;
}) {
  return (
    <div className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

function HistoryDateRangePicker({
  ariaLabel,
  endDate,
  startDate,
  onChange,
}: {
  ariaLabel: string;
  endDate: string;
  startDate: string;
  onChange: (range: { endDate: string; startDate: string }) => void;
}) {
  const [open, setOpen] = useState(false);
  const selectedRange = getDateRangeFromFilterValues(startDate, endDate);
  const label = getDateRangeButtonLabel(selectedRange);
  const calendarProps = selectedRange?.from
    ? { defaultMonth: selectedRange.from }
    : {};

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <button
            type="button"
            aria-label={`${ariaLabel} : ${label}`}
            className={cn(
              HISTORY_FILTER_CONTROL_CLASS,
              'inline-flex w-full items-center gap-1.5 px-3 text-left font-normal outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50',
            )}
          >
            <CalendarIcon data-icon="inline-start" className="size-4" />
            <span className="truncate">{label}</span>
          </button>
        }
      />
      <PopoverContent className="w-auto p-0" align="start">
        {open ? (
          <DeferredCalendar
            mode="range"
            selected={selectedRange}
            onSelect={(range) =>
              onChange({
                endDate: formatDateRangeValue(range?.to),
                startDate: formatDateRangeValue(range?.from),
              })
            }
            numberOfMonths={2}
            {...calendarProps}
          />
        ) : null}
        {startDate || endDate ? (
          <div className="border-t border-border p-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-full justify-center text-muted-foreground hover:text-white"
              onClick={() => onChange({ endDate: '', startDate: '' })}
            >
              <X className="size-3.5" />
              Effacer la période
            </Button>
          </div>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}

function matchesAccountHistoryFilters<TItem>({
  filters,
  getDate,
  getOptionValue,
  getSearchText,
  item,
}: {
  filters: AccountHistoryFilterState;
  getDate: (item: TItem) => Date;
  getOptionValue?: ((item: TItem) => string | null) | undefined;
  getSearchText: (item: TItem) => string;
  item: TItem;
}) {
  const itemDateKey = getDateKey(getDate(item));

  if (filters.startDate && itemDateKey < filters.startDate) {
    return false;
  }

  if (filters.endDate && itemDateKey > filters.endDate) {
    return false;
  }

  if (
    filters.optionValue !== ALL_FILTER_VALUES &&
    getOptionValue?.(item) !== filters.optionValue
  ) {
    return false;
  }

  if (!filters.query) {
    return true;
  }

  return normalizeHistoryFilterText(getSearchText(item)).includes(
    filters.query,
  );
}

function getSelectedFilterOptionLabel({
  optionPlaceholder,
  options,
  value,
}: {
  optionPlaceholder: string;
  options: readonly AccountHistoryFilterOption[] | undefined;
  value: string;
}) {
  if (value === ALL_FILTER_VALUES) {
    return optionPlaceholder;
  }

  return (
    options?.find((option) => option.value === value)?.label ??
    optionPlaceholder
  );
}

function getDateRangeFromFilterValues(
  startDate: string,
  endDate: string,
): HistoryDateRange | undefined {
  const from = parseDateRangeValue(startDate);
  const to = parseDateRangeValue(endDate);

  if (!from) {
    return undefined;
  }

  return { from, to };
}

function parseDateRangeValue(value: string) {
  if (!value) {
    return undefined;
  }

  const [year, month, day] = value.split('-').map(Number);

  if (!year || !month || !day) {
    return undefined;
  }

  return new Date(year, month - 1, day);
}

function formatDateRangeValue(value: Date | undefined) {
  if (!value) {
    return '';
  }

  const year = String(value.getFullYear()).padStart(4, '0');
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const day = String(value.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

function getDateRangeButtonLabel(range: HistoryDateRange | undefined) {
  if (!range?.from) {
    return 'Toutes les dates';
  }

  if (!range.to) {
    return formatDisplayDate(range.from);
  }

  return `${formatDisplayDate(range.from)} - ${formatDisplayDate(range.to)}`;
}

function formatDisplayDate(value: Date) {
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(value);
}

function getEmptyAccountHistoryFilters(): AccountHistoryFilterState {
  return {
    endDate: '',
    optionValue: ALL_FILTER_VALUES,
    query: '',
    startDate: '',
  };
}

function setOptionalSearchParam(
  params: URLSearchParams,
  key: string,
  value: string,
) {
  const normalizedValue = value.trim();

  if (normalizedValue) {
    params.set(key, normalizedValue);
    return;
  }

  params.delete(key);
}

export function hasAccountHistoryActiveFilters(
  filters: AccountHistoryFilterState,
) {
  return (
    filters.query.trim() !== '' ||
    filters.startDate !== '' ||
    filters.endDate !== '' ||
    filters.optionValue !== ALL_FILTER_VALUES
  );
}

function normalizeHistoryFilterText(value: string) {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
}

function getAccountHistoryFilterInputId(label: string, instanceId: string) {
  return `account-history-filter-${normalizeHistoryFilterText(label).replace(
    /[^a-z0-9]+/g,
    '-',
  )}-${normalizeHistoryFilterText(instanceId).replace(/[^a-z0-9]+/g, '')}`;
}
