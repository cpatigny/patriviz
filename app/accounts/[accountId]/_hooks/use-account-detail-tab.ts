'use client';

import { useEffect, useState } from 'react';

import type { AccountDetailTabValue } from '../_components/account-detail-tab-values';
import {
  replaceAccountDetailTabHash,
  resolveBrowserAccountDetailTab,
} from '../_components/account-detail-tab-persistence';

/**
 * Synchronizes the account-detail tab with the URL hash and refresh
 * persistence storage.
 *
 * @returns The active tab and a setter that updates both React state and the
 * URL hash.
 */
export function useAccountDetailTab() {
  const [activeTab, setActiveTab] = useState<AccountDetailTabValue | null>(
    null,
  );

  useEffect(() => {
    function syncTabWithHash() {
      setActiveTab(resolveBrowserAccountDetailTab());
    }

    syncTabWithHash();
    window.addEventListener('hashchange', syncTabWithHash);

    return () => {
      window.removeEventListener('hashchange', syncTabWithHash);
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
