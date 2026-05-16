/**
 * @fileoverview URL query contract for account-detail history pagination.
 */

export const ALL_FILTER_VALUES = '__all__';

export const ACCOUNT_TRANSACTIONS_PAGE_SIZE = 10;
export const VALUATION_GROUPS_PAGE_SIZE = 3;

export const ACCOUNT_HISTORY_QUERY_KEYS = {
  transactions: {
    endDate: 'opEnd',
    optionValue: 'opKind',
    page: 'opPage',
    query: 'opQuery',
    startDate: 'opStart',
  },
  valuations: {
    endDate: 'valEnd',
    optionValue: 'valPosition',
    page: 'valPage',
    query: 'valQuery',
    startDate: 'valStart',
  },
} as const;

export type AccountHistoryQueryKeys =
  (typeof ACCOUNT_HISTORY_QUERY_KEYS)[keyof typeof ACCOUNT_HISTORY_QUERY_KEYS];

export type AccountHistoryQueryState = {
  currentPage: number;
  filters: AccountHistoryFilterState;
};

export type AccountHistoryFilterState = {
  endDate: string;
  optionValue: string;
  query: string;
  startDate: string;
};

export type AccountHistoryFilterOption = {
  label: string;
  value: string;
};

/**
 * Parses operation and valuation history query params from the account page.
 *
 * @param searchParams Raw Next.js page search params.
 * @returns Validated query state for each paginated history table.
 */
export function parseAccountHistoryQueryStates(searchParams: {
  [key: string]: string | string[] | undefined;
}) {
  return {
    transactions: parseAccountHistoryQueryState(
      searchParams,
      ACCOUNT_HISTORY_QUERY_KEYS.transactions,
    ),
    valuations: parseAccountHistoryQueryState(
      searchParams,
      ACCOUNT_HISTORY_QUERY_KEYS.valuations,
    ),
  };
}

function parseAccountHistoryQueryState(
  searchParams: {
    [key: string]: string | string[] | undefined;
  },
  keys: AccountHistoryQueryKeys,
): AccountHistoryQueryState {
  return {
    currentPage: parsePositiveIntegerSearchParam(
      getSingleSearchParamValue(searchParams[keys.page]),
    ),
    filters: {
      endDate: parseDateSearchParam(
        getSingleSearchParamValue(searchParams[keys.endDate]),
      ),
      optionValue:
        getSingleSearchParamValue(searchParams[keys.optionValue]) ??
        ALL_FILTER_VALUES,
      query: getSingleSearchParamValue(searchParams[keys.query]) ?? '',
      startDate: parseDateSearchParam(
        getSingleSearchParamValue(searchParams[keys.startDate]),
      ),
    },
  };
}

function getSingleSearchParamValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function parsePositiveIntegerSearchParam(value: string | undefined) {
  if (!value) {
    return 1;
  }

  const parsedValue = Number(value);

  return Number.isInteger(parsedValue) && parsedValue > 0 ? parsedValue : 1;
}

function parseDateSearchParam(value: string | undefined) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return '';
  }

  return value;
}
