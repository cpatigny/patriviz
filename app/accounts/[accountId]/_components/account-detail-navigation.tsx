'use client';

/** @fileoverview Responsive, URL-addressable account section navigation. */

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { ChevronDown } from 'lucide-react';
import { type MouseEvent, type ReactNode, useState } from 'react';

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Skeleton } from '@/components/ui/skeleton';
import { TabsLink, TabsNavigationList } from '@/components/ui/tabs';
import type { PortfolioAccountKind } from '@/lib/types/portfolio';
import { cn } from '@/lib/utils';

import { supportsAccountFiscalCard } from '../_tax/account-fiscal-support';
import {
  getAccountDetailSubjectCopy,
  getAccountDetailTabCopy,
} from './account-detail-copy';
import {
  ACCOUNT_DETAIL_TAB_QUERY_KEY,
  ACCOUNT_DETAIL_TAB_VALUES,
  type AccountDetailTabValue,
} from './account-detail-tab-values';

type AccountDetailNavigationProps = {
  accountKind: PortfolioAccountKind;
  activePanel: ReactNode;
  initialTab: AccountDetailTabValue;
};

type AccountDetailNavigationItem = {
  label: string;
  value: AccountDetailTabValue;
};

/**
 * Renders account navigation with direct URL links and a scoped pending state.
 *
 * @param props Account identity, selected server content and current URL tab.
 * @returns Responsive navigation that preserves the active server panel.
 */
export function AccountDetailNavigation({
  accountKind,
  activePanel,
  initialTab,
}: AccountDetailNavigationProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [navigationState, setNavigationState] = useState({
    confirmedTab: initialTab,
    pendingTab: null as AccountDetailTabValue | null,
  });

  if (navigationState.confirmedTab !== initialTab) {
    setNavigationState({ confirmedTab: initialTab, pendingTab: null });
  }

  const pendingTab =
    navigationState.confirmedTab === initialTab
      ? navigationState.pendingTab
      : null;
  const isPanelPending = pendingTab !== null && pendingTab !== initialTab;
  const activeTab = isPanelPending ? pendingTab : initialTab;
  const navigationItems = getNavigationItems(accountKind);

  function handleTabClick(
    event: MouseEvent<HTMLAnchorElement>,
    tab: AccountDetailTabValue,
  ) {
    if (!isPrimaryUnmodifiedClick(event) || tab === initialTab) {
      return;
    }

    setNavigationState({ confirmedTab: initialTab, pendingTab: tab });
  }

  return (
    <div className="flex flex-col gap-6">
      <nav aria-label="Sections du compte">
        <div className="hidden sm:block">
          <TabsNavigationList variant="accent">
            {navigationItems.map(({ label, value }) => (
              <TabsLink
                key={value}
                aria-controls={getPanelId(value)}
                href={getTabHref({ pathname, searchParams, tab: value })}
                id={getTabId(value)}
                active={activeTab === value}
                data-account-detail-tab={value}
                prefetch={false}
                scroll={false}
                onClick={(event) => handleTabClick(event, value)}
              >
                {label}
              </TabsLink>
            ))}
          </TabsNavigationList>
        </div>

        <div className="sm:hidden">
          <Popover>
            <PopoverTrigger className="flex min-h-11 w-full items-center justify-between rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40">
              <span>
                Section : {getNavigationLabel(activeTab, accountKind)}
              </span>
              <ChevronDown
                aria-hidden="true"
                className="size-4 text-muted-foreground"
              />
            </PopoverTrigger>
            <PopoverContent
              align="start"
              className="w-[min(20rem,calc(100vw-2rem))] p-1.5"
            >
              <div className="grid gap-1">
                {navigationItems.map(({ label, value }) => (
                  <Link
                    key={value}
                    aria-current={activeTab === value ? 'page' : undefined}
                    className="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-app-fill-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 aria-[current=page]:bg-app-accent-muted aria-[current=page]:text-accent"
                    href={getTabHref({ pathname, searchParams, tab: value })}
                    prefetch={false}
                    scroll={false}
                    onClick={(event) => handleTabClick(event, value)}
                  >
                    {label}
                  </Link>
                ))}
              </div>
            </PopoverContent>
          </Popover>
        </div>
      </nav>

      <section
        aria-busy={isPanelPending ? 'true' : undefined}
        aria-labelledby={getTabId(activeTab)}
        data-slot="tabs-content"
        id={getPanelId(activeTab)}
        role="tabpanel"
      >
        {isPanelPending ? (
          <AccountDetailTabPanelSkeleton
            accountKind={accountKind}
            tab={activeTab}
          />
        ) : null}
        <div
          aria-hidden={isPanelPending || undefined}
          className={cn(isPanelPending && 'hidden')}
          data-account-detail-active-panel=""
          inert={isPanelPending}
        >
          {activePanel}
        </div>
      </section>
    </div>
  );
}

function getNavigationItems(
  accountKind: PortfolioAccountKind,
): AccountDetailNavigationItem[] {
  const subjectCopy = getAccountDetailSubjectCopy(accountKind);
  const tabCopy = getAccountDetailTabCopy(accountKind);
  const items: AccountDetailNavigationItem[] = [
    {
      label: subjectCopy.capitalizedPlural,
      value: ACCOUNT_DETAIL_TAB_VALUES.positions,
    },
    {
      label: tabCopy.operations,
      value: ACCOUNT_DETAIL_TAB_VALUES.transactions,
    },
    { label: tabCopy.valuations, value: ACCOUNT_DETAIL_TAB_VALUES.valuations },
  ];

  if (supportsAccountFiscalCard(accountKind)) {
    items.push({ label: 'Fiscalité', value: ACCOUNT_DETAIL_TAB_VALUES.fiscal });
  }

  return items;
}

function getNavigationLabel(
  tab: AccountDetailTabValue,
  accountKind: PortfolioAccountKind,
) {
  if (tab === ACCOUNT_DETAIL_TAB_VALUES.fiscal) {
    return 'Fiscalité';
  }

  return getNavigationItems(accountKind).find((item) => item.value === tab)
    ?.label;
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

function getPanelId(tab: AccountDetailTabValue) {
  return `account-section-panel-${tab}`;
}

function getTabId(tab: AccountDetailTabValue) {
  return `account-section-tab-${tab}`;
}

function isPrimaryUnmodifiedClick(event: MouseEvent<HTMLAnchorElement>) {
  return (
    event.button === 0 &&
    !event.altKey &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.shiftKey &&
    event.currentTarget.target !== '_blank'
  );
}

function AccountDetailTabPanelSkeleton({
  accountKind,
  tab,
}: {
  accountKind: PortfolioAccountKind;
  tab: AccountDetailTabValue;
}) {
  const label = getNavigationLabel(tab, accountKind);

  if (tab === ACCOUNT_DETAIL_TAB_VALUES.fiscal) {
    return <AccountFiscalPanelSkeleton label={label} />;
  }

  if (tab === ACCOUNT_DETAIL_TAB_VALUES.transactions) {
    return (
      <AccountHistoryPanelSkeleton
        label={label}
        actionWidth="w-40"
        rowCount={4}
      />
    );
  }

  if (tab === ACCOUNT_DETAIL_TAB_VALUES.valuations) {
    return (
      <AccountHistoryPanelSkeleton
        label={label}
        actionWidth="w-48"
        rowCount={3}
      />
    );
  }

  return (
    <AccountPositionsPanelSkeleton accountKind={accountKind} label={label} />
  );
}

function AccountFiscalPanelSkeleton({ label }: { label: string | undefined }) {
  return (
    <div
      aria-label={`${label} en chargement`}
      className="space-y-4"
      role="status"
    >
      <div className="space-y-2">
        <Skeleton className="h-6 w-44 rounded-lg" />
        <Skeleton className="h-4 w-full max-w-xl rounded-md" />
      </div>
      <div className="rounded-xl border border-border bg-card px-5 py-5 sm:px-6 sm:py-6">
        <Skeleton className="h-5 w-36 rounded-md" />
        <Skeleton className="mt-5 h-36 w-full rounded-xl" />
      </div>
    </div>
  );
}

function AccountHistoryPanelSkeleton({
  actionWidth,
  label,
  rowCount,
}: {
  actionWidth: string;
  label: string | undefined;
  rowCount: number;
}) {
  return (
    <div
      aria-label={`${label} en chargement`}
      className="space-y-4"
      role="status"
    >
      <div className="flex justify-end">
        <Skeleton className={`h-10 ${actionWidth} rounded-xl`} />
      </div>
      <div className="flex flex-col gap-3 min-[52rem]:flex-row min-[52rem]:items-center">
        <Skeleton className="h-10 w-full rounded-xl min-[52rem]:max-w-sm" />
        <Skeleton className="h-10 w-full rounded-xl min-[52rem]:max-w-48" />
        <Skeleton className="h-10 w-full rounded-xl min-[52rem]:max-w-48" />
      </div>
      <div className="rounded-xl border border-border bg-card">
        {Array.from({ length: rowCount }, (_, index) => (
          <div
            className="border-b border-border px-4 py-4 last:border-b-0"
            key={index}
          >
            <Skeleton className="h-5 w-2/3 rounded-md" />
          </div>
        ))}
      </div>
    </div>
  );
}

function AccountPositionsPanelSkeleton({
  accountKind,
  label,
}: {
  accountKind: PortfolioAccountKind;
  label: string | undefined;
}) {
  return (
    <div
      aria-label={`${label} en chargement`}
      className="space-y-4"
      role="status"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex gap-2">
          <Skeleton className="h-9 w-28 rounded-xl" />
          <Skeleton className="h-9 w-28 rounded-xl" />
        </div>
        <Skeleton className="h-9 w-40 rounded-xl" />
      </div>
      {Array.from({ length: 3 }, (_, index) => (
        <div
          className="rounded-xl border border-border bg-card px-4 py-4"
          key={index}
        >
          <Skeleton
            className="h-5 w-56 max-w-full rounded-md"
            aria-label={`${getAccountDetailSubjectCopy(accountKind).singular} en chargement`}
          />
        </div>
      ))}
    </div>
  );
}
