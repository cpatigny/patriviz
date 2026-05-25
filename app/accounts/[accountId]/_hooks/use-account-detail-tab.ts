'use client';

import { useEffect, useState } from 'react';

import {
  ACCOUNT_DETAIL_TAB_VALUES,
  type AccountDetailTabValue,
} from '../_components/account-detail-tab-values';
import {
  replaceAccountDetailTabHash,
  resolveBrowserAccountDetailTab,
} from '../_components/account-detail-tab-persistence';
import { getBrowserWindow } from '@/lib/browser/browser-apis';

/**
 * Synchronizes the account-detail tab with the URL hash and refresh
 * persistence storage.
 *
 * @returns The active tab and a setter that updates both React state and the
 * URL hash.
 */
export function useAccountDetailTab() {
  const [activeTab, setActiveTab] = useState<AccountDetailTabValue>(
    ACCOUNT_DETAIL_TAB_VALUES.positions,
  );

  useEffect(() => {
    const browserWindow = getBrowserWindow();

    if (!browserWindow) {
      return;
    }

    function syncTabWithHash() {
      setActiveTab(resolveBrowserAccountDetailTab());
    }

    syncTabWithHash();
    browserWindow.addEventListener('hashchange', syncTabWithHash);

    return () => {
      browserWindow.removeEventListener('hashchange', syncTabWithHash);
    };
  }, []);

  function selectTab(nextTab: AccountDetailTabValue) {
    setActiveTab(nextTab);
    replaceAccountDetailTabHash(nextTab);
  }

  return {
    activeTab,
    selectTab,
  };
}
