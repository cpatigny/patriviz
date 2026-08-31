import { supportsAccountFiscalCard } from '../_tax/account-fiscal-support';
import type { PortfolioAccountKind } from '@/lib/types/portfolio';

const ACCOUNT_DETAIL_TAB_VALUES = {
  fiscal: 'fiscal',
  positions: 'positions',
  transactions: 'transactions',
  valuations: 'valuations',
} as const;

const ACCOUNT_DETAIL_TAB_QUERY_KEY = 'tab';

type AccountDetailTabValue =
  (typeof ACCOUNT_DETAIL_TAB_VALUES)[keyof typeof ACCOUNT_DETAIL_TAB_VALUES];

/**
 * Parses an account-detail tab value from a trusted or untrusted URL source.
 *
 * @param tabValue Raw tab value from search params, hashes, or storage.
 * @returns A supported tab value, or null when the value is absent or invalid.
 */
function parseAccountDetailTabValue(tabValue: string | null | undefined) {
  if (!tabValue) {
    return null;
  }

  const tabs = Object.values(ACCOUNT_DETAIL_TAB_VALUES);

  return tabs.includes(tabValue as AccountDetailTabValue)
    ? (tabValue as AccountDetailTabValue)
    : null;
}

/**
 * Parses the server-readable account-detail tab search param.
 *
 * @param searchParams Raw Next.js page search params.
 * @returns The selected account-detail tab, defaulting to positions.
 */
function parseAccountDetailTabSearchParam(searchParams: {
  [key: string]: string | string[] | undefined;
}) {
  const tabValue = searchParams[ACCOUNT_DETAIL_TAB_QUERY_KEY];
  const firstTabValue = Array.isArray(tabValue) ? tabValue[0] : tabValue;

  return (
    parseAccountDetailTabValue(firstTabValue) ??
    ACCOUNT_DETAIL_TAB_VALUES.positions
  );
}

/**
 * Resolves a parsed detail destination against the account's fiscal support.
 *
 * @param requestedTab Parsed URL tab value.
 * @param accountKind Loaded account kind used for fiscal eligibility.
 * @returns The requested tab, or positions for unsupported fiscal URLs.
 */
function resolveAccountDetailTabForAccount(
  requestedTab: AccountDetailTabValue,
  accountKind: PortfolioAccountKind,
) {
  return requestedTab === ACCOUNT_DETAIL_TAB_VALUES.fiscal &&
    !supportsAccountFiscalCard(accountKind)
    ? ACCOUNT_DETAIL_TAB_VALUES.positions
    : requestedTab;
}

export {
  ACCOUNT_DETAIL_TAB_QUERY_KEY,
  ACCOUNT_DETAIL_TAB_VALUES,
  parseAccountDetailTabSearchParam,
  parseAccountDetailTabValue,
  resolveAccountDetailTabForAccount,
  type AccountDetailTabValue,
};
