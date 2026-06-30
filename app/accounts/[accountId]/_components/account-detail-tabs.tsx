'use client';

import { type MouseEvent, type ReactNode, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

import { Skeleton } from '@/components/ui/skeleton';
import { TabsLink, TabsNavigationList } from '@/components/ui/tabs';
import type { PortfolioAccountKind } from '@/lib/types/portfolio';

import {
  getAccountDetailSubjectCopy,
  getAccountDetailTabCopy,
} from './account-detail-copy';
import {
  ACCOUNT_DETAIL_TAB_QUERY_KEY,
  ACCOUNT_DETAIL_TAB_VALUES,
  type AccountDetailTabValue,
} from './account-detail-tab-values';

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
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const subjectCopy = getAccountDetailSubjectCopy(accountKind);
  const tabCopy = getAccountDetailTabCopy(accountKind);
  const [optimisticTab, setOptimisticTab] = useState({
    baseTab: initialTab,
    value: initialTab,
  });
  const activeTab =
    optimisticTab.baseTab === initialTab ? optimisticTab.value : initialTab;
  const isPanelPending = activeTab !== initialTab;

  function handleTabClick(
    event: MouseEvent<HTMLAnchorElement>,
    tab: AccountDetailTabValue,
  ) {
    if (
      event.defaultPrevented ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    setOptimisticTab({
      baseTab: initialTab,
      value: tab,
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <TabsNavigationList variant="accent" aria-label="Sections du compte">
        <TabsLink
          href={getTabHref({
            pathname,
            searchParams,
            tab: ACCOUNT_DETAIL_TAB_VALUES.positions,
          })}
          active={activeTab === ACCOUNT_DETAIL_TAB_VALUES.positions}
          data-account-detail-tab={ACCOUNT_DETAIL_TAB_VALUES.positions}
          prefetch={false}
          scroll={false}
          onClick={(event) =>
            handleTabClick(event, ACCOUNT_DETAIL_TAB_VALUES.positions)
          }
        >
          {subjectCopy.capitalizedPlural}
        </TabsLink>
        <TabsLink
          href={getTabHref({
            pathname,
            searchParams,
            tab: ACCOUNT_DETAIL_TAB_VALUES.transactions,
          })}
          active={activeTab === ACCOUNT_DETAIL_TAB_VALUES.transactions}
          data-account-detail-tab={ACCOUNT_DETAIL_TAB_VALUES.transactions}
          prefetch={false}
          scroll={false}
          onClick={(event) =>
            handleTabClick(event, ACCOUNT_DETAIL_TAB_VALUES.transactions)
          }
        >
          {tabCopy.operations}
        </TabsLink>
        <TabsLink
          href={getTabHref({
            pathname,
            searchParams,
            tab: ACCOUNT_DETAIL_TAB_VALUES.valuations,
          })}
          active={activeTab === ACCOUNT_DETAIL_TAB_VALUES.valuations}
          data-account-detail-tab={ACCOUNT_DETAIL_TAB_VALUES.valuations}
          prefetch={false}
          scroll={false}
          onClick={(event) =>
            handleTabClick(event, ACCOUNT_DETAIL_TAB_VALUES.valuations)
          }
        >
          {tabCopy.valuations}
        </TabsLink>
      </TabsNavigationList>

      <section
        role="tabpanel"
        data-slot="tabs-content"
        aria-busy={isPanelPending ? 'true' : undefined}
        aria-label={getPanelLabel(activeTab, accountKind)}
      >
        {isPanelPending ? (
          <AccountDetailTabPanelSkeleton
            accountKind={accountKind}
            tab={activeTab}
          />
        ) : (
          activePanel
        )}
      </section>
    </div>
  );
}

function AccountDetailTabPanelSkeleton({
  accountKind,
  tab,
}: {
  accountKind: PortfolioAccountKind;
  tab: AccountDetailTabValue;
}) {
  if (tab === ACCOUNT_DETAIL_TAB_VALUES.transactions) {
    return <AccountHistoryPanelSkeleton actionWidth="w-40" rowCount={4} />;
  }

  if (tab === ACCOUNT_DETAIL_TAB_VALUES.valuations) {
    return <AccountHistoryPanelSkeleton actionWidth="w-48" rowCount={3} />;
  }

  return (
    <div
      className="space-y-4"
      aria-label={`${getPanelLabel(tab, accountKind)} en chargement`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex gap-2">
          <Skeleton className="h-9 w-28 rounded-xl" />
          <Skeleton className="h-9 w-28 rounded-xl" />
        </div>
        <Skeleton className="h-9 w-40 rounded-xl" />
      </div>
      <div className="space-y-3">
        {Array.from({ length: 3 }, (_, index) => (
          <PositionPanelSkeletonRow
            key={`${getAccountDetailSubjectCopy(accountKind).singular}-skeleton-${index + 1}`}
          />
        ))}
      </div>
    </div>
  );
}

function AccountHistoryPanelSkeleton({
  actionWidth,
  rowCount,
}: {
  actionWidth: string;
  rowCount: number;
}) {
  return (
    <div className="space-y-4" aria-label="Historique en chargement">
      <div className="flex justify-end">
        <Skeleton className={`h-10 ${actionWidth} rounded-xl`} />
      </div>
      <div className="flex flex-col gap-3 min-[52rem]:flex-row min-[52rem]:items-center">
        <Skeleton className="h-10 w-full rounded-xl min-[52rem]:max-w-sm" />
        <Skeleton className="h-10 w-full rounded-xl min-[52rem]:max-w-48" />
        <Skeleton className="h-10 w-full rounded-xl min-[52rem]:max-w-48" />
      </div>
      <div className="rounded-xl border border-border bg-card">
        <div className="flex items-center justify-between border-b border-border px-4 py-4">
          <div className="space-y-2">
            <Skeleton className="h-5 w-40 rounded-full" />
            <Skeleton className="h-4 w-28 rounded-full" />
          </div>
          <Skeleton className="h-6 w-28 rounded-full" />
        </div>
        <div className="divide-y divide-border">
          {Array.from({ length: rowCount }, (_, index) => (
            <HistoryPanelSkeletonRow key={`history-skeleton-${index + 1}`} />
          ))}
        </div>
      </div>
    </div>
  );
}

function PositionPanelSkeletonRow() {
  return (
    <div className="rounded-xl border border-border bg-card px-4 py-4">
      <div className="grid gap-4 min-[70rem]:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)_minmax(0,1.4fr)_minmax(0,1fr)_8rem] min-[70rem]:items-center">
        <div className="space-y-2">
          <Skeleton className="h-5 w-56 max-w-full rounded-full" />
          <Skeleton className="h-4 w-36 max-w-full rounded-full" />
        </div>
        <Skeleton className="h-6 w-32 rounded-full min-[70rem]:justify-self-end" />
        <Skeleton className="h-5 w-44 max-w-full rounded-full" />
        <Skeleton className="h-5 w-36 max-w-full rounded-full" />
        <Skeleton className="h-9 w-24 rounded-xl min-[70rem]:justify-self-end" />
      </div>
    </div>
  );
}

function HistoryPanelSkeletonRow() {
  return (
    <div className="grid gap-3 px-4 py-4 min-[52rem]:grid-cols-[7rem_minmax(0,1.2fr)_minmax(0,2fr)_minmax(0,1fr)_7rem] min-[52rem]:items-center">
      <Skeleton className="h-4 w-24 rounded-full" />
      <Skeleton className="h-5 w-36 max-w-full rounded-full" />
      <Skeleton className="h-4 w-56 max-w-full rounded-full" />
      <Skeleton className="h-4 w-32 max-w-full rounded-full" />
      <Skeleton className="h-5 w-24 rounded-full min-[52rem]:justify-self-end" />
    </div>
  );
}

function getTabHref({
  pathname,
  searchParams,
  tab,
}: {
  pathname: string;
  searchParams: URLSearchParams;
  tab: AccountDetailTabValue;
}) {
  const nextSearchParams = new URLSearchParams(searchParams.toString());

  nextSearchParams.set(ACCOUNT_DETAIL_TAB_QUERY_KEY, tab);

  return `${pathname}?${nextSearchParams.toString()}`;
}

function getPanelLabel(
  tab: AccountDetailTabValue,
  accountKind: PortfolioAccountKind,
) {
  const tabCopy = getAccountDetailTabCopy(accountKind);

  if (tab === ACCOUNT_DETAIL_TAB_VALUES.transactions) {
    return tabCopy.operations;
  }

  if (tab === ACCOUNT_DETAIL_TAB_VALUES.valuations) {
    return tabCopy.valuations;
  }

  return getAccountDetailSubjectCopy(accountKind).capitalizedPlural;
}
