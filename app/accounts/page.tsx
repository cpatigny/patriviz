import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { AppPage } from '@/components/app/app-page';
import { AppShell } from '@/components/app/app-shell';
import { getAuthenticatedAppUser } from '@/lib/auth/app-shell-runtime';
import { getCurrentProfile } from '@/lib/auth/profile-runtime';
import { canCreatePortfolioAccount } from '@/lib/billing/billing-entitlements';
import { getProfileBillingUsage } from '@/lib/billing/billing-usage';
import { APP_ROUTES } from '@/lib/constants/routes';

import { AccountsKpiStrip } from './_components/accounts-kpi-strip';
import { AccountsListInteractiveRegion } from './_components/accounts-list-interactive-region';
import { AccountsPagination } from './_components/accounts-pagination';
import { PortfolioAccountRegister } from './_components/portfolio-account-register';
import { loadAccountsListServerData } from './_services/accounts-list-server-data';
import { AddPortfolioAccountDialog } from './add-portfolio-account-dialog';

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
          <AccountsListInteractiveRegion
            key={`${accountsListData.showsArchivedAccounts ? 'archived' : 'active'}:${accountsListData.searchQuery}`}
            activeCount={accountsListData.activeAccountsCount}
            archivedCount={accountsListData.archivedAccountsCount}
            {...(accountsListData.accounts.length === 0
              ? {
                  emptyStateProps: {
                    currentPlan: billingUsage.entitlements.accessPlan,
                    hasSearchQuery: accountsListData.hasSearchQuery,
                    portfolioAccountLimitReached,
                    searchQuery: accountsListData.searchQuery,
                    showsArchivedAccounts:
                      accountsListData.showsArchivedAccounts,
                  },
                }
              : {})}
            searchQuery={accountsListData.searchQuery}
            showsArchivedAccounts={accountsListData.showsArchivedAccounts}
          >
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
            ) : null}
          </AccountsListInteractiveRegion>
        </section>
      </AppPage>
    </AppShell>
  );
}
