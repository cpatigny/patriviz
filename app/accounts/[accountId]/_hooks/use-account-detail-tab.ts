'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useState, useTransition } from 'react';

import {
  ACCOUNT_DETAIL_TAB_QUERY_KEY,
  type AccountDetailTabValue,
} from '../_components/account-detail-tab-values';

/**
 * Synchronizes the account-detail tab with the URL query.
 *
 * @param initialTab Server-rendered tab used before browser reconciliation.
 * @returns The active tab and a setter that updates both React state and the
 * URL tab state through Next.js navigation.
 */
export function useAccountDetailTab(initialTab: AccountDetailTabValue) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [optimisticTab, setOptimisticTab] = useState({
    sourceTab: initialTab,
    tab: initialTab,
  });
  const activeTab =
    optimisticTab.sourceTab === initialTab ? optimisticTab.tab : initialTab;

  function selectTab(nextTab: AccountDetailTabValue) {
    setOptimisticTab({ sourceTab: initialTab, tab: nextTab });
    startTransition(() => {
      const nextSearchParams = new URLSearchParams(searchParams.toString());

      nextSearchParams.set(ACCOUNT_DETAIL_TAB_QUERY_KEY, nextTab);

      router.replace(`${pathname}?${nextSearchParams.toString()}`, {
        scroll: false,
      });
    });
  }

  return {
    activeTab,
    pending,
    selectTab,
  };
}
