'use client';

import { useEffect, useState, type ReactNode } from 'react';

import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

import {
  ACCOUNT_DETAIL_TAB_VALUES,
  type AccountDetailTabValue,
} from './account-detail-tab-values';

const ACCOUNT_DETAIL_TAB_LABELS = {
  [ACCOUNT_DETAIL_TAB_VALUES.positions]: 'Positions',
  [ACCOUNT_DETAIL_TAB_VALUES.transactions]: 'Opérations',
  [ACCOUNT_DETAIL_TAB_VALUES.valuations]: 'Valorisations',
} as const;

const accountDetailTabTriggerClass =
  'rounded-md px-1.5 py-1 text-[0.72rem] text-zinc-300 hover:bg-muted hover:text-white data-active:border-transparent data-active:bg-app-accent-muted data-active:text-app-accent-soft data-active:shadow-none data-active:hover:bg-[rgb(53_215_164_/_0.18)] data-active:hover:text-white min-[450px]:rounded-lg min-[450px]:px-3 min-[450px]:py-1.5 min-[450px]:text-xs sm:rounded-xl sm:px-4 sm:py-2.5 sm:text-sm';

const ACCOUNT_DETAIL_TAB_HASH_PREFIX = '#account-tab-';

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
  const [hasResolvedInitialTab, setHasResolvedInitialTab] = useState(false);

  useEffect(() => {
    function syncTabWithHash() {
      const tabFromHash = getAccountDetailTabFromHash(window.location.hash);
      const resolvedTab = tabFromHash ?? ACCOUNT_DETAIL_TAB_VALUES.positions;

      setActiveTab(resolvedTab);

      if (tabFromHash) {
        activateAccountDetailTab(tabFromHash);
      }

      setHasResolvedInitialTab(true);
    }

    syncTabWithHash();
    window.addEventListener('hashchange', syncTabWithHash);

    return () => {
      window.removeEventListener('hashchange', syncTabWithHash);
    };
  }, []);

  if (!hasResolvedInitialTab) {
    return (
      <div className="flex flex-col gap-6">
        <AccountDetailTabListSkeleton />
        <AccountDetailTabLoadingState />
      </div>
    );
  }

  return (
    <Tabs
      value={activeTab ?? ACCOUNT_DETAIL_TAB_VALUES.positions}
      onValueChange={(value) => setActiveTab(value as AccountDetailTabValue)}
      className="gap-6"
    >
      <div>
        <TabsList
          className="flex w-full flex-nowrap justify-start gap-0.5 rounded-lg border border-border bg-card px-0.5 py-1 min-[450px]:gap-1 min-[450px]:rounded-xl min-[450px]:p-1 sm:w-fit sm:gap-1.5 sm:rounded-2xl sm:p-1.5"
          aria-label="Sections du compte"
        >
          <TabsTrigger
            value={ACCOUNT_DETAIL_TAB_VALUES.positions}
            data-account-detail-tab={ACCOUNT_DETAIL_TAB_VALUES.positions}
            className={accountDetailTabTriggerClass}
          >
            Positions
          </TabsTrigger>
          <TabsTrigger
            value={ACCOUNT_DETAIL_TAB_VALUES.transactions}
            data-account-detail-tab={ACCOUNT_DETAIL_TAB_VALUES.transactions}
            className={accountDetailTabTriggerClass}
          >
            Opérations
          </TabsTrigger>
          <TabsTrigger
            value={ACCOUNT_DETAIL_TAB_VALUES.valuations}
            data-account-detail-tab={ACCOUNT_DETAIL_TAB_VALUES.valuations}
            className={accountDetailTabTriggerClass}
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

function AccountDetailTabListSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex w-full flex-nowrap justify-start gap-0.5 rounded-lg border border-border bg-card px-0.5 py-1 min-[450px]:gap-1 min-[450px]:rounded-xl min-[450px]:p-1 sm:w-fit sm:gap-1.5 sm:rounded-2xl sm:p-1.5"
    >
      <Skeleton className="h-5 w-[3.8rem] min-[450px]:h-7 min-[450px]:w-[5rem] min-[450px]:rounded-lg sm:h-10 sm:w-[5.8rem] sm:rounded-xl" />
      <Skeleton className="h-5 w-[4.5rem] min-[450px]:h-7 min-[450px]:w-[5.7rem] min-[450px]:rounded-lg sm:h-10 sm:w-[6.8rem] sm:rounded-xl" />
      <Skeleton className="h-5 w-[4.8rem] min-[450px]:h-7 min-[450px]:w-[6.4rem] min-[450px]:rounded-lg sm:h-10 sm:w-[7.2rem] sm:rounded-xl" />
    </div>
  );
}

function AccountDetailTabLoadingState() {
  return (
    <Card className="px-6 py-6" aria-live="polite">
      <div className="space-y-4">
        <Skeleton className="h-4 w-36 rounded-full" />
        <Skeleton className="h-7 w-56 max-w-full rounded-full" />
        <div className="grid gap-3 sm:grid-cols-3">
          <Skeleton className="h-24 rounded-xl" />
          <Skeleton className="h-24 rounded-xl" />
          <Skeleton className="h-24 rounded-xl" />
        </div>
      </div>
    </Card>
  );
}

function getAccountDetailTabFromHash(hash: string) {
  if (!hash.startsWith(ACCOUNT_DETAIL_TAB_HASH_PREFIX)) {
    return null;
  }

  const tabValue = hash.slice(ACCOUNT_DETAIL_TAB_HASH_PREFIX.length);
  const tabs = Object.values(ACCOUNT_DETAIL_TAB_VALUES);

  return tabs.includes(tabValue as AccountDetailTabValue)
    ? (tabValue as AccountDetailTabValue)
    : null;
}

function activateAccountDetailTab(target: AccountDetailTabValue) {
  const tabByValue = document.querySelector<HTMLButtonElement>(
    `[data-account-detail-tab="${target}"]`,
  );

  if (tabByValue) {
    tabByValue.click();
    return true;
  }

  const expectedLabel = ACCOUNT_DETAIL_TAB_LABELS[target];
  const tabByLabel = Array.from(
    document.querySelectorAll<HTMLButtonElement>('[role="tab"]'),
  ).find((tab) => tab.textContent?.trim() === expectedLabel);

  tabByLabel?.click();

  return Boolean(tabByLabel);
}
