'use client';

import { useEffect, useState, type ReactNode } from 'react';

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

import {
  ACCOUNT_DETAIL_TAB_VALUES,
  type AccountDetailTabValue,
} from './account-detail-tab-values';
import {
  consumePreservedAccountDetailTab,
  getAccountDetailTabFromHash,
  replaceAccountDetailTabHash,
  resolveInitialAccountDetailTab,
} from './account-detail-tab-persistence';

type AccountDetailTabsProps = {
  positions: ReactNode;
  transactions: ReactNode;
  valuations: ReactNode;
};

/**
 * Client-side tab shell for the account detail page content areas.
 *
 * @param positions Full positions table/list panel.
 * @param transactions Full transaction table/list panel.
 * @param valuations Full valuation history panel.
 * @returns Accessible account detail tabs with server-rendered panel content.
 */
export function AccountDetailTabs({
  positions,
  transactions,
  valuations,
}: AccountDetailTabsProps) {
  const [activeTab, setActiveTab] = useState<AccountDetailTabValue>(
    resolveInitialAccountDetailTab,
  );

  useEffect(() => {
    function syncTabWithHash() {
      const tabFromHash = getAccountDetailTabFromHash(window.location.hash);
      const resolvedTab =
        tabFromHash ??
        consumePreservedAccountDetailTab() ??
        ACCOUNT_DETAIL_TAB_VALUES.positions;

      setActiveTab(resolvedTab);
    }

    syncTabWithHash();
    window.addEventListener('hashchange', syncTabWithHash);

    return () => {
      window.removeEventListener('hashchange', syncTabWithHash);
    };
  }, []);

  return (
    <Tabs
      value={activeTab}
      onValueChange={(value) => {
        const nextTab = value as AccountDetailTabValue;

        setActiveTab(nextTab);
        replaceAccountDetailTabHash(nextTab);
      }}
      className="gap-6"
    >
      <div>
        <TabsList variant="accent" aria-label="Sections du compte">
          <TabsTrigger
            value={ACCOUNT_DETAIL_TAB_VALUES.positions}
            data-account-detail-tab={ACCOUNT_DETAIL_TAB_VALUES.positions}
          >
            Positions
          </TabsTrigger>
          <TabsTrigger
            value={ACCOUNT_DETAIL_TAB_VALUES.transactions}
            data-account-detail-tab={ACCOUNT_DETAIL_TAB_VALUES.transactions}
          >
            Opérations
          </TabsTrigger>
          <TabsTrigger
            value={ACCOUNT_DETAIL_TAB_VALUES.valuations}
            data-account-detail-tab={ACCOUNT_DETAIL_TAB_VALUES.valuations}
          >
            Valorisations
          </TabsTrigger>
        </TabsList>
      </div>

      <TabsContent keepMounted value={ACCOUNT_DETAIL_TAB_VALUES.positions}>
        {positions}
      </TabsContent>
      <TabsContent keepMounted value={ACCOUNT_DETAIL_TAB_VALUES.transactions}>
        {transactions}
      </TabsContent>
      <TabsContent keepMounted value={ACCOUNT_DETAIL_TAB_VALUES.valuations}>
        {valuations}
      </TabsContent>
    </Tabs>
  );
}
