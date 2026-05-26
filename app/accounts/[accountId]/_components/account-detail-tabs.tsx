'use client';

import { type ReactNode } from 'react';

import { Card } from '@/components/ui/card';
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
  activePanel: ReactNode;
  accountKind: PortfolioAccountKind;
  initialTab: AccountDetailTabValue;
};

/**
 * Client-side tab shell for the account detail page content areas.
 *
 * @param activePanel Server-rendered panel for the selected account tab.
 * @param accountKind Account kind used to adapt position/support labels.
 * @param initialTab Server-rendered tab selected from the account URL.
 * @returns Accessible account detail tabs with server-rendered panel content.
 */
export function AccountDetailTabs({
  activePanel,
  accountKind,
  initialTab,
}: AccountDetailTabsProps) {
  const { activeTab, pending, selectTab } = useAccountDetailTab(initialTab);
  const subjectCopy = getAccountDetailSubjectCopy(accountKind);
  const showPendingPanel = pending || activeTab !== initialTab;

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

      <TabsContent value={activeTab}>
        {showPendingPanel ? <AccountDetailTabPanelSkeleton /> : activePanel}
      </TabsContent>
    </Tabs>
  );
}

function AccountDetailTabPanelSkeleton() {
  return (
    <Card className="px-6 py-6">
      <div className="space-y-4">
        <Skeleton className="h-4 w-24 rounded-full" />
        <Skeleton className="h-7 w-64 rounded-full" />
        <Skeleton className="h-4 w-full max-w-xl rounded-full" />
        <div className="space-y-2 pt-3">
          <Skeleton className="h-10 w-full rounded-xl" />
          <Skeleton className="h-10 w-full rounded-xl" />
          <Skeleton className="h-10 w-full rounded-xl" />
        </div>
      </div>
    </Card>
  );
}
