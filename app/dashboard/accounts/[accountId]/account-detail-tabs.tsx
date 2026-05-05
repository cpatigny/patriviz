'use client';

import { useEffect, useState, type ReactNode } from 'react';

import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

import {
  ACCOUNT_DETAIL_TAB_VALUES,
  type AccountDetailTabValue,
} from './account-detail-tab-values';
import {
  replaceAccountDetailTabHash,
  resolveBrowserAccountDetailTab,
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

  if (!activeTab) {
    return <AccountDetailTabsSkeleton />;
  }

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

function AccountDetailTabsSkeleton() {
  return (
    <div className="space-y-6" aria-hidden="true">
      <div>
        <div className="inline-flex w-full flex-nowrap justify-start gap-0.5 rounded-lg border border-border bg-card px-0.5 py-1 min-[450px]:gap-1 min-[450px]:rounded-xl min-[450px]:p-1 sm:w-fit sm:gap-1.5 sm:rounded-2xl sm:p-1.5">
          <Skeleton className="h-5 w-[3.8rem] min-[450px]:h-7 min-[450px]:w-[5rem] min-[450px]:rounded-lg sm:h-10 sm:w-[5.8rem] sm:rounded-xl" />
          <Skeleton className="h-5 w-[4.5rem] min-[450px]:h-7 min-[450px]:w-[5.7rem] min-[450px]:rounded-lg sm:h-10 sm:w-[6.8rem] sm:rounded-xl" />
          <Skeleton className="h-5 w-[4.8rem] min-[450px]:h-7 min-[450px]:w-[6.4rem] min-[450px]:rounded-lg sm:h-10 sm:w-[7.2rem] sm:rounded-xl" />
        </div>
      </div>
      <div className="space-y-4 rounded-[24px] border border-border bg-card p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-2">
            <Skeleton className="h-7 w-20 rounded-md" />
            <Skeleton className="h-7 w-24 rounded-md" />
          </div>
          <Skeleton className="h-10 w-40 rounded-xl" />
        </div>
        <div className="space-y-3">
          {Array.from({ length: 3 }, (_, index) => (
            <div
              key={index}
              className="grid gap-3 border-t border-border pt-4 md:grid-cols-[minmax(0,1fr)_7rem_5rem]"
            >
              <Skeleton className="h-5 w-48 max-w-full rounded-full" />
              <Skeleton className="h-4 w-24 rounded-full" />
              <Skeleton className="h-4 w-20 rounded-full md:justify-self-end" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
