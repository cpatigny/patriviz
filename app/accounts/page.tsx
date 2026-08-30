import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { AppPage } from '@/components/app/app-page';
import { AppShell } from '@/components/app/app-shell';
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
} from '@/components/ui/pagination';
import { getAuthenticatedAppUser } from '@/lib/auth/app-shell-runtime';
import { getCurrentProfile } from '@/lib/auth/profile-runtime';
import { canCreatePortfolioAccount } from '@/lib/billing/billing-entitlements';
import { getProfileBillingUsage } from '@/lib/billing/billing-usage';
import { APP_ROUTES } from '@/lib/constants/routes';

import { AccountsEmptyState } from './_components/accounts-empty-state';
import { AccountsKpiStrip } from './_components/accounts-kpi-strip';
import { AccountsListToolbar } from './_components/accounts-list-toolbar';
import { PortfolioAccountRegister } from './_components/portfolio-account-register';
import { loadAccountsListServerData } from './_services/accounts-list-server-data';
import { getAccountsListHref } from './_services/accounts-list-query';
import { AddPortfolioAccountDialog } from './add-portfolio-account-dialog';

const ARCHIVED_ACCOUNT_LIST_STATUS = 'archived';

type AccountsPageProps = {
  searchParams: Promise<{
    page?: string | string[];
    search?: string | string[];
    status?: string | string[];
  }>;
};

export const metadata: Metadata = {
  title: 'Comptes',
  robots: {
    index: false,
    follow: false,
  },
};

/**
 * Lists active or archived investment accounts for the current profile.
 */
export default async function AccountsPage({
  searchParams,
}: AccountsPageProps) {
  const [{ page, search, status }, user, currentProfile] = await Promise.all([
    searchParams,
    getAuthenticatedAppUser(),
    getCurrentProfile(),
  ]);

  if (!currentProfile) {
    redirect(APP_ROUTES.home);
  }

  const [accountsListData, billingUsage, accountsKpiStrip] = await Promise.all([
    loadAccountsListServerData({
      page,
      profileId: currentProfile.profile.id,
      search,
      status,
    }),
    getProfileBillingUsage(currentProfile.profile.id),
    AccountsKpiStrip({ profile: currentProfile.profile }),
  ]);
  const portfolioAccountLimitReached = !canCreatePortfolioAccount(
    billingUsage.entitlements,
    billingUsage.usage.portfolioAccountCount,
  );

  return (
    <AppShell user={user}>
      <AppPage>
        <header className="flex flex-col gap-6 border-b border-border pb-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-3xl space-y-3">
            <h1 className="text-balance text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              Vos comptes
            </h1>
            <p className="max-w-[70ch] text-sm leading-7 text-muted-foreground sm:text-base">
              Retrouvez vos enveloppes, leur dernière valeur connue et leur
              performance lorsqu’elle peut être calculée à partir de vos
              données.
            </p>
          </div>

          <div className="flex items-center">
            <AddPortfolioAccountDialog
              currentPlan={billingUsage.entitlements.accessPlan}
              portfolioAccountLimitReached={portfolioAccountLimitReached}
            />
          </div>
        </header>

        {accountsKpiStrip}

        <section aria-label="Registre des comptes" className="space-y-6">
          <AccountsListToolbar
            activeCount={accountsListData.activeAccountsCount}
            archivedCount={accountsListData.archivedAccountsCount}
            searchQuery={accountsListData.searchQuery}
            showsArchivedAccounts={accountsListData.showsArchivedAccounts}
          />

          {accountsListData.accounts.length > 0 ? (
            <div className="space-y-8">
              <PortfolioAccountRegister
                accountGroups={accountsListData.accountGroups}
                accountMetrics={accountsListData.accountMetrics}
                archivedAccountLinkedDataCounts={
                  accountsListData.archivedAccountLinkedDataCounts
                }
                showsArchivedAccounts={accountsListData.showsArchivedAccounts}
              />
              <AccountsPagination
                currentPage={accountsListData.pagination.currentPage}
                pageCount={accountsListData.pagination.pageCount}
                searchQuery={accountsListData.searchQuery}
                showsArchivedAccounts={accountsListData.showsArchivedAccounts}
              />
            </div>
          ) : (
            <AccountsEmptyState
              currentPlan={billingUsage.entitlements.accessPlan}
              hasSearchQuery={accountsListData.hasSearchQuery}
              portfolioAccountLimitReached={portfolioAccountLimitReached}
              searchQuery={accountsListData.searchQuery}
              showsArchivedAccounts={accountsListData.showsArchivedAccounts}
            />
          )}
        </section>
      </AppPage>
    </AppShell>
  );
}

function AccountsPagination({
  currentPage,
  pageCount,
  searchQuery,
  showsArchivedAccounts,
}: {
  currentPage: number;
  pageCount: number;
  searchQuery: string;
  showsArchivedAccounts: boolean;
}) {
  const pages = getAccountsPaginationPages(currentPage, pageCount);
  let ellipsisCount = 0;

  if (pageCount <= 1) {
    return null;
  }

  return (
    <Pagination className="pt-2">
      <PaginationContent>
        <PaginationItem>
          <AccountsPaginationLink
            ariaLabel="Page précédente"
            disabled={currentPage <= 1}
            href={getAccountsListHref({
              page: currentPage - 1,
              search: searchQuery,
              status: showsArchivedAccounts
                ? ARCHIVED_ACCOUNT_LIST_STATUS
                : undefined,
            })}
            text="Précédent"
          />
        </PaginationItem>
        {pages.map((paginationPage) =>
          paginationPage === 'ellipsis' ? (
            <PaginationItem key={`ellipsis-${++ellipsisCount}`}>
              <PaginationEllipsis />
            </PaginationItem>
          ) : (
            <PaginationItem key={paginationPage}>
              <AccountsPaginationLink
                ariaLabel={`Page ${paginationPage}`}
                current={paginationPage === currentPage}
                href={getAccountsListHref({
                  page: paginationPage,
                  search: searchQuery,
                  status: showsArchivedAccounts
                    ? ARCHIVED_ACCOUNT_LIST_STATUS
                    : undefined,
                })}
                text={String(paginationPage)}
              />
            </PaginationItem>
          ),
        )}
        <PaginationItem>
          <AccountsPaginationLink
            ariaLabel="Page suivante"
            disabled={currentPage >= pageCount}
            href={getAccountsListHref({
              page: currentPage + 1,
              search: searchQuery,
              status: showsArchivedAccounts
                ? ARCHIVED_ACCOUNT_LIST_STATUS
                : undefined,
            })}
            text="Suivant"
          />
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  );
}

function AccountsPaginationLink({
  ariaLabel,
  current = false,
  disabled = false,
  href,
  text,
}: {
  ariaLabel?: string;
  current?: boolean;
  disabled?: boolean;
  href: string;
  text: string;
}) {
  const className =
    'inline-flex min-h-8 min-w-8 items-center justify-center rounded-lg border border-transparent px-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=page]:border-border aria-[current=page]:bg-app-surface-raised aria-[current=page]:text-foreground aria-disabled:pointer-events-none aria-disabled:opacity-50';

  if (disabled) {
    return (
      <span aria-disabled="true" aria-label={ariaLabel} className={className}>
        {text}
      </span>
    );
  }

  return (
    <Link
      aria-current={current ? 'page' : undefined}
      aria-label={ariaLabel}
      className={className}
      href={href}
    >
      {text}
    </Link>
  );
}

function getAccountsPaginationPages(
  currentPage: number,
  pageCount: number,
): Array<number | 'ellipsis'> {
  if (pageCount <= 5) {
    return Array.from({ length: pageCount }, (_, index) => index + 1);
  }

  if (currentPage <= 3) {
    return [1, 2, 3, 'ellipsis', pageCount];
  }

  if (currentPage >= pageCount - 2) {
    return [1, 'ellipsis', pageCount - 2, pageCount - 1, pageCount];
  }

  return [1, 'ellipsis', currentPage, 'ellipsis', pageCount];
}
