'use client';

import {
  ACCOUNT_DETAIL_TAB_VALUES,
  type AccountDetailTabValue,
} from './account-detail-tab-values';
import {
  getBrowserLocation,
  getBrowserSessionStorage,
  replaceBrowserHistoryState,
} from '@/lib/browser/browser-apis';

const ACCOUNT_DETAIL_TAB_HASH_PREFIX = '#account-tab-';
const ACCOUNT_DETAIL_TAB_REFRESH_STORAGE_KEY =
  'patriviz:account-detail-tab-before-refresh';

/**
 * Returns the account detail tab encoded in a URL hash.
 */
export function getAccountDetailTabFromHash(hash: string) {
  if (!hash.startsWith(ACCOUNT_DETAIL_TAB_HASH_PREFIX)) {
    return null;
  }

  return parseAccountDetailTabValue(
    hash.slice(ACCOUNT_DETAIL_TAB_HASH_PREFIX.length),
  );
}

/**
 * Stores the current account-detail tab before a client refresh so the tab
 * shell can restore it even if the hash is not available during remount.
 */
export function preserveAccountDetailTabBeforeRefresh() {
  const location = getBrowserLocation();

  if (!location) {
    return;
  }

  const activeTab =
    getAccountDetailTabFromHash(location.hash) ?? readStoredAccountDetailTab();

  if (!activeTab) {
    return;
  }

  storeAccountDetailTab(activeTab);
}

/**
 * Reads and clears the tab saved for one refresh reconciliation.
 */
export function consumePreservedAccountDetailTab() {
  const tabValue = readStoredAccountDetailTab();
  const sessionStorage = getBrowserSessionStorage();

  sessionStorage?.removeItem(ACCOUNT_DETAIL_TAB_REFRESH_STORAGE_KEY);

  if (!tabValue) {
    return null;
  }

  return parseAccountDetailTabValue(tabValue);
}

/**
 * Returns the URL hash used to select an account-detail tab.
 */
export function getAccountDetailTabHash(tab: AccountDetailTabValue) {
  return `${ACCOUNT_DETAIL_TAB_HASH_PREFIX}${tab}`;
}

/**
 * Replaces the current URL hash with the selected account-detail tab.
 */
export function replaceAccountDetailTabHash(tab: AccountDetailTabValue) {
  const location = getBrowserLocation();

  if (!location) {
    return;
  }

  storeAccountDetailTab(tab);

  const nextHash = getAccountDetailTabHash(tab);
  const nextUrl = `${location.pathname}${location.search}${nextHash}`;

  replaceBrowserHistoryState(nextUrl);
}

/**
 * Resolves the best account-detail tab available in the browser.
 */
export function resolveBrowserAccountDetailTab() {
  const location = getBrowserLocation();

  return (
    (location ? getAccountDetailTabFromHash(location.hash) : null) ??
    consumePreservedAccountDetailTab() ??
    readStoredAccountDetailTab() ??
    ACCOUNT_DETAIL_TAB_VALUES.positions
  );
}

function readStoredAccountDetailTab() {
  const sessionStorage = getBrowserSessionStorage();

  if (!sessionStorage) {
    return null;
  }

  const tabValue = sessionStorage.getItem(
    ACCOUNT_DETAIL_TAB_REFRESH_STORAGE_KEY,
  );

  return parseAccountDetailTabValue(tabValue);
}

function storeAccountDetailTab(tab: AccountDetailTabValue) {
  getBrowserSessionStorage()?.setItem(
    ACCOUNT_DETAIL_TAB_REFRESH_STORAGE_KEY,
    tab,
  );
}

function parseAccountDetailTabValue(tabValue: string | null) {
  if (!tabValue) {
    return null;
  }

  const tabs = Object.values(ACCOUNT_DETAIL_TAB_VALUES);

  return tabs.includes(tabValue as AccountDetailTabValue)
    ? (tabValue as AccountDetailTabValue)
    : null;
}
