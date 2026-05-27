'use client';

import { type MouseEvent, type ReactNode, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

import { TabsLink, TabsNavigationList } from '@/components/ui/tabs';
import type { PortfolioAccountKind } from '@/lib/types/portfolio';

import { getAccountDetailSubjectCopy } from './account-detail-copy';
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
  const [optimisticTab, setOptimisticTab] = useState({
    baseTab: initialTab,
    value: initialTab,
  });
  const activeTab =
    optimisticTab.baseTab === initialTab ? optimisticTab.value : initialTab;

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
          Opérations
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
          Valorisations
        </TabsLink>
      </TabsNavigationList>

      <section
        role="tabpanel"
        data-slot="tabs-content"
        aria-label={getPanelLabel(initialTab)}
      >
        {activePanel}
      </section>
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

function getPanelLabel(tab: AccountDetailTabValue) {
  if (tab === ACCOUNT_DETAIL_TAB_VALUES.transactions) {
    return 'Opérations';
  }

  if (tab === ACCOUNT_DETAIL_TAB_VALUES.valuations) {
    return 'Valorisations';
  }

  return 'Positions';
}
