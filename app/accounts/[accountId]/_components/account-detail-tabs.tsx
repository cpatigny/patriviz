'use client';

import { type ReactNode } from 'react';

import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { PortfolioAccountKind } from '@/lib/types/portfolio';

import { getAccountDetailSubjectCopy } from './account-detail-copy';
import {
  ACCOUNT_DETAIL_TAB_VALUES,
  type AccountDetailTabValue,
} from './account-detail-tab-values';
import { useAccountDetailTab } from '../_hooks/use-account-detail-tab';

type AccountDetailTabsProps = {
  accountKind: PortfolioAccountKind;
  positions: ReactNode;
  transactions: ReactNode;
  valuations: ReactNode;
};

/**
 * Client-side tab shell for the account detail page content areas.
 *
 * @param accountKind Account kind used to adapt position/support labels.
 * @param positions Full positions table/list panel.
 * @param transactions Full transaction table/list panel.
 * @param valuations Full valuation history panel.
 * @returns Accessible account detail tabs with server-rendered panel content.
 */
export function AccountDetailTabs({
  accountKind,
  positions,
  transactions,
  valuations,
}: AccountDetailTabsProps) {
  const { activeTab, selectTab } = useAccountDetailTab();
  const subjectCopy = getAccountDetailSubjectCopy(accountKind);

  if (!activeTab) {
    return <AccountDetailTabsSkeleton />;
  }

  return (
    <Tabs
      value={activeTab}
      onValueChange={(value) => {
        selectTab(value as AccountDetailTabValue);
      }}
      className="gap-6"
    >
      <div>
        <TabsList variant="accent" aria-label="Sections du compte">
          <TabsTrigger
            value={ACCOUNT_DETAIL_TAB_VALUES.positions}
            data-account-detail-tab={ACCOUNT_DETAIL_TAB_VALUES.positions}
          >
            {subjectCopy.capitalizedPlural}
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
        <div className="inline-flex w-full flex-nowrap justify-start gap-0.5 rounded-lg border border-border bg-card px-0.5 py-1 min-[28.125rem]:gap-1 min-[28.125rem]:rounded-xl min-[28.125rem]:p-1 sm:w-fit sm:gap-1.5 sm:rounded-2xl sm:p-1.5">
          <Skeleton className="h-5 w-[3.8rem] min-[28.125rem]:h-7 min-[28.125rem]:w-[5rem] min-[28.125rem]:rounded-lg sm:h-10 sm:w-[5.8rem] sm:rounded-xl" />
          <Skeleton className="h-5 w-[4.5rem] min-[28.125rem]:h-7 min-[28.125rem]:w-[5.7rem] min-[28.125rem]:rounded-lg sm:h-10 sm:w-[6.8rem] sm:rounded-xl" />
          <Skeleton className="h-5 w-[4.8rem] min-[28.125rem]:h-7 min-[28.125rem]:w-[6.4rem] min-[28.125rem]:rounded-lg sm:h-10 sm:w-[7.2rem] sm:rounded-xl" />
        </div>
      </div>
      <div className="space-y-4">
        <div className="rounded-[1.5rem] border border-border bg-card p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-2">
              <Skeleton className="h-4 w-40 rounded-full" />
              <Skeleton className="h-8 w-36 rounded-full" />
              <Skeleton className="h-4 w-32 rounded-full" />
            </div>
            <Skeleton className="h-7 w-36 rounded-full" />
          </div>
          <div className="mt-5 h-[16.25rem] w-full rounded-xl border border-border/70 p-4">
            <div className="flex h-full items-end gap-3">
              <Skeleton className="h-1/3 flex-1 rounded-t-md" />
              <Skeleton className="h-2/5 flex-1 rounded-t-md" />
              <Skeleton className="h-1/2 flex-1 rounded-t-md" />
              <Skeleton className="h-3/5 flex-1 rounded-t-md" />
              <Skeleton className="h-4/5 flex-1 rounded-t-md" />
              <Skeleton className="h-3/4 flex-1 rounded-t-md" />
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
            <Skeleton className="h-4 w-28 rounded-full" />
            <Skeleton className="h-4 w-20 rounded-full" />
            <Skeleton className="h-4 w-24 rounded-full" />
          </div>
        </div>

        <div className="rounded-[1.5rem] border border-border bg-card p-5">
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
    </div>
  );
}
