'use client';

import { useEffect, useState } from 'react';

import { type AccountDetailTabValue } from '../_components/account-detail-tab-values';
import {
  replaceAccountDetailTabUrl,
  resolveBrowserAccountDetailTab,
} from '../_components/account-detail-tab-persistence';
import { getBrowserWindow } from '@/lib/browser/browser-apis';

/**
 * Synchronizes the account-detail tab with the URL query and refresh
 * persistence storage.
 *
 * @param initialTab Server-rendered tab used before browser reconciliation.
 * @returns The active tab and a setter that updates both React state and the
 * URL tab state.
 */
export function useAccountDetailTab(initialTab: AccountDetailTabValue) {
  const [activeTab, setActiveTab] = useState<AccountDetailTabValue>(initialTab);

  useEffect(() => {
    const browserWindow = getBrowserWindow();

    if (!browserWindow) {
      return;
    }

    function syncTabWithUrl() {
      const nextTab = resolveBrowserAccountDetailTab(initialTab);

      setActiveTab(nextTab);

      if (nextTab !== initialTab) {
        replaceAccountDetailTabUrl(nextTab);
      }
    }

    syncTabWithUrl();
    browserWindow.addEventListener('hashchange', syncTabWithUrl);

    return () => {
      browserWindow.removeEventListener('hashchange', syncTabWithUrl);
    };
  }, [initialTab]);

  function selectTab(nextTab: AccountDetailTabValue) {
    setActiveTab(nextTab);
    replaceAccountDetailTabUrl(nextTab);
  }

  return {
    activeTab,
    selectTab,
  };
}
