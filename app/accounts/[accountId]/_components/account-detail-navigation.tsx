'use client';

/** @fileoverview Responsive, URL-addressable account section navigation. */

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { ChevronDown } from 'lucide-react';
import {
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  useEffect,
  useState,
} from 'react';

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

const MOBILE_TRIGGER_ID = 'account-section-mobile-trigger';

/**
 * Reserves responsive account navigation while route-level account data loads.
 *
 * @returns Desktop-tab and compact-selector loading UI.
 */
export function AccountDetailNavigationSkeleton() {
  return (
    <nav
      aria-hidden="true"
      data-account-detail-loading-region="navigation"
      data-testid="account-navigation-skeleton"
    >
      <div
        className="hidden w-fit gap-1 rounded-xl border border-border bg-card p-1 sm:flex"
        data-testid="account-navigation-tabs-skeleton"
      >
        <Skeleton className="h-10 w-24 rounded-lg" />
        <Skeleton className="h-10 w-28 rounded-lg" />
        <Skeleton className="h-10 w-32 rounded-lg" />
      </div>
      <Skeleton
        className="h-11 w-full rounded-lg sm:hidden"
        data-testid="account-navigation-compact-selector-skeleton"
      />
    </nav>
  );
}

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
  const router = useRouter();
  const [navigationState, setNavigationState] = useState({
    confirmedTab: initialTab,
    pendingTab: null as AccountDetailTabValue | null,
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!supportsAccountFiscalCard(accountKind)) return;
    function resolveLegacyFiscalAnchor() {
      const hash = window.location.hash;
      if (
        (hash === '#tax-assumptions' || hash === '#tax-history') &&
        initialTab !== ACCOUNT_DETAIL_TAB_VALUES.fiscal
      ) {
        router.replace(
          `${getTabHref({ pathname, searchParams, tab: ACCOUNT_DETAIL_TAB_VALUES.fiscal })}${hash}`,
        );
      }
    }
    resolveLegacyFiscalAnchor();
    window.addEventListener('hashchange', resolveLegacyFiscalAnchor);
    return () =>
      window.removeEventListener('hashchange', resolveLegacyFiscalAnchor);
  }, [accountKind, initialTab, pathname, router, searchParams]);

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
    if (!isPrimaryUnmodifiedClick(event)) {
      return false;
    }

    setNavigationState({
      confirmedTab: initialTab,
      pendingTab: tab === initialTab ? null : tab,
    });
    return true;
  }

  function handleMobileTabClick(
    event: MouseEvent<HTMLAnchorElement>,
    tab: AccountDetailTabValue,
  ) {
    if (handleTabClick(event, tab)) {
      setMobileMenuOpen(false);
      document.getElementById(MOBILE_TRIGGER_ID)?.focus();
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <nav aria-label="Sections du compte">
        <div className="hidden sm:block">
          <TabsNavigationList
            aria-label="Sections du compte"
            variant="accent"
            onKeyDown={(event) => handleTabListKeyDown(event, navigationItems)}
          >
            {navigationItems.map(({ label, value }) => (
              <TabsLink
                key={value}
                aria-controls={
                  activeTab === value ? getPanelId(value) : undefined
                }
                href={getTabHref({ pathname, searchParams, tab: value })}
                id={getTabId(value)}
                active={activeTab === value}
                data-account-detail-tab={value}
                prefetch={false}
                scroll={false}
                tabIndex={activeTab === value ? 0 : -1}
                onClick={(event) => handleTabClick(event, value)}
              >
                {label}
              </TabsLink>
            ))}
          </TabsNavigationList>
        </div>

        <div className="sm:hidden">
          <Popover open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
            <PopoverTrigger
              id={MOBILE_TRIGGER_ID}
              className="flex min-h-11 w-full items-center justify-between rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
            >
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
                    onClick={(event) => handleMobileTabClick(event, value)}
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

function handleTabListKeyDown(
  event: KeyboardEvent<HTMLDivElement>,
  navigationItems: AccountDetailNavigationItem[],
) {
  const target = event.target;

  if (!(target instanceof HTMLElement)) {
    return;
  }

  const currentIndex = navigationItems.findIndex(
    (item) => item.value === target.getAttribute('data-account-detail-tab'),
  );

  if (currentIndex === -1) {
    return;
  }

  if (
    event.key === ' ' &&
    !event.altKey &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.shiftKey
  ) {
    event.preventDefault();
    target.click();
    return;
  }

  const nextIndex = getRovingTabIndex({
    currentIndex,
    key: event.key,
    tabCount: navigationItems.length,
  });

  if (nextIndex === null) {
    return;
  }

  const nextItem = navigationItems[nextIndex];

  if (!nextItem) {
    return;
  }

  event.preventDefault();
  document.getElementById(getTabId(nextItem.value))?.focus();
}

function getRovingTabIndex({
  currentIndex,
  key,
  tabCount,
}: {
  currentIndex: number;
  key: string;
  tabCount: number;
}) {
  if (key === 'ArrowRight') {
    return (currentIndex + 1) % tabCount;
  }

  if (key === 'ArrowLeft') {
    return (currentIndex - 1 + tabCount) % tabCount;
  }

  if (key === 'Home') {
    return 0;
  }

  if (key === 'End') {
    return tabCount - 1;
  }

  return null;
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
        <PositionPanelSkeletonRow
          accountKind={accountKind}
          key={`${getAccountDetailSubjectCopy(accountKind).singular}-skeleton-${index + 1}`}
        />
      ))}
    </div>
  );
}

function PositionPanelSkeletonRow({
  accountKind,
}: {
  accountKind: PortfolioAccountKind;
}) {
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
        <Skeleton
          aria-label={`${getAccountDetailSubjectCopy(accountKind).singular} en chargement`}
          className="h-9 w-24 rounded-xl min-[70rem]:justify-self-end"
        />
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
