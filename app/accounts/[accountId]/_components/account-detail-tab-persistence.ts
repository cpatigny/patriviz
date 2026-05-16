'use client';

import {
  ACCOUNT_DETAIL_TAB_VALUES,
  type AccountDetailTabValue,
} from './account-detail-tab-values';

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
  const activeTab =
    getAccountDetailTabFromHash(window.location.hash) ??
    readStoredAccountDetailTab();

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

  window.sessionStorage.removeItem(ACCOUNT_DETAIL_TAB_REFRESH_STORAGE_KEY);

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
  storeAccountDetailTab(tab);

  const nextHash = getAccountDetailTabHash(tab);
  const nextUrl = `${window.location.pathname}${window.location.search}${nextHash}`;

  window.history.replaceState(window.history.state, '', nextUrl);
}

/**
 * Resolves the best account-detail tab available in the browser.
 */
export function resolveBrowserAccountDetailTab() {
  return (
    getAccountDetailTabFromHash(window.location.hash) ??
    consumePreservedAccountDetailTab() ??
    readStoredAccountDetailTab() ??
    ACCOUNT_DETAIL_TAB_VALUES.positions
  );
}

function readStoredAccountDetailTab() {
  if (typeof window === 'undefined') {
    return null;
  }

  const tabValue = window.sessionStorage.getItem(
    ACCOUNT_DETAIL_TAB_REFRESH_STORAGE_KEY,
  );

  return parseAccountDetailTabValue(tabValue);
}

function storeAccountDetailTab(tab: AccountDetailTabValue) {
  window.sessionStorage.setItem(ACCOUNT_DETAIL_TAB_REFRESH_STORAGE_KEY, tab);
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
