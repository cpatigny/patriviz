'use client';

import {
  ACCOUNT_DETAIL_TAB_QUERY_KEY,
  parseAccountDetailTabValue,
  type AccountDetailTabValue,
} from './account-detail-tab-values';
import {
  getBrowserLocation,
  replaceBrowserHistoryState,
} from '@/lib/browser/browser-apis';

/**
 * Returns the account detail tab encoded in the URL search params.
 *
 * @param search Raw browser location search string.
 * @returns The selected tab, or null when no supported tab is present.
 */
export function getAccountDetailTabFromSearch(search: string) {
  return parseAccountDetailTabValue(
    new URLSearchParams(search).get(ACCOUNT_DETAIL_TAB_QUERY_KEY),
  );
}

/**
 * Replaces the current URL query with the selected account-detail tab.
 */
export function replaceAccountDetailTabUrl(tab: AccountDetailTabValue) {
  const location = getBrowserLocation();

  if (!location) {
    return;
  }

  const nextSearchParams = new URLSearchParams(location.search);
  nextSearchParams.set(ACCOUNT_DETAIL_TAB_QUERY_KEY, tab);
  const nextSearch = nextSearchParams.toString();
  const nextUrl = `${location.pathname}${nextSearch ? `?${nextSearch}` : ''}`;

  replaceBrowserHistoryState(nextUrl);
}

/**
 * Resolves the best account-detail tab available in the browser.
 *
 * @param initialTab Server-rendered tab to use when the browser has no
 * stronger URL query state.
 * @returns The tab that should be active in the client shell.
 */
export function resolveBrowserAccountDetailTab(
  initialTab: AccountDetailTabValue,
) {
  const location = getBrowserLocation();

  return (
    (location ? getAccountDetailTabFromSearch(location.search) : null) ??
    initialTab
  );
}
