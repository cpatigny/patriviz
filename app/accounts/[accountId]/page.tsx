import { notFound, redirect } from 'next/navigation';
import { Suspense } from 'react';

import { AppPage } from '@/components/app/app-page';
import { AppShell } from '@/components/app/app-shell';
import { StatusAlert } from '@/components/ui/status-alert';
import { getAuthenticatedAppUser } from '@/lib/auth/app-shell-runtime';
import { getCurrentProfile } from '@/lib/auth/profile-runtime';
import { getProfileBillingUsage } from '@/lib/billing/billing-usage';
import { APP_ROUTES } from '@/lib/constants/routes';
import {
  countPrismaPortfolioAccountDeletionBlockingData,
  findPrismaPortfolioAccountByIdForProfileIncludingArchived,
} from '@/lib/portfolio/portfolio-account-repository';
import { AccountDetailActiveSection } from './_components/account-detail-active-section';
import { AccountFrequentQuestionsDrawer } from './_components/account-frequent-questions-drawer';
import { AccountDetailHeader } from './_components/account-detail-header';
import { AccountDetailOverview } from './_components/account-detail-overview';
import { AccountAnalysisSectionServer } from './_components/account-analysis-section-server';
import { parseAccountHistoryQueryStates } from './_components/account-history-query';
import { AccountHeaderActionsSection } from './_components/account-header-actions-section';
import { AccountOnboardingSection } from './_components/account-onboarding-section';
import { getAccountDetailDescription } from './_components/account-detail-formatters';
import {
  parseAccountDetailTabSearchParam,
  resolveAccountDetailTabForAccount,
} from './_components/account-detail-tab-values';
import {
  AccountAnalysisSkeleton,
  AccountDetailContentSkeleton,
  AccountHeaderActionsSkeleton,
  AccountSummaryStripSkeleton,
} from './_components/account-detail-loading-shell';
import { AccountDetailNavigation } from './_components/account-detail-navigation';
import { AccountSummarySection } from './_components/account-summary-section';
import {
  createAccountDetailServerDataLoaders,
  loadAccountOnboardingServerData,
  loadAccountSummaryServerData,
} from './_services/account-detail-server-data';

type AccountDetailPageProps = {
  params: Promise<{
    accountId: string;
  }>;
  searchParams?: Promise<{
    [key: string]: string | string[] | undefined;
  }>;
};

export const metadata = {
  title: 'Compte',
  robots: {
    index: false,
    follow: false,
  },
};

/**
 * Renders the account detail page with its summary, historical valuation data,
 * and tabbed account records for the authenticated profile.
 *
 * @param props Route props containing the account id params promise.
 * @returns The account detail page, or redirects/not-found responses when the
 * current profile cannot access the account.
 */
export default async function AccountDetailPage({
  params,
  searchParams = Promise.resolve({}),
}: AccountDetailPageProps) {
  const [{ accountId }, accountSearchParams, user, currentProfile] =
    await Promise.all([
      params,
      searchParams,
      getAuthenticatedAppUser(),
      getCurrentProfile(),
    ]);
  const accountHistoryQuery =
    parseAccountHistoryQueryStates(accountSearchParams);
  const initialTab = parseAccountDetailTabSearchParam(accountSearchParams);

  if (!currentProfile) {
    redirect(APP_ROUTES.home);
  }

  const account =
    await findPrismaPortfolioAccountByIdForProfileIncludingArchived(
      currentProfile.profile.id,
      accountId,
    );

  if (!account) {
    notFound();
  }

  const activeTab = resolveAccountDetailTabForAccount(initialTab, account.kind);

  const accountDetailDataLoaders = createAccountDetailServerDataLoaders({
    account,
    accountHistoryQuery,
    profile: currentProfile.profile,
  });
  const accountSummaryDataPromise = loadAccountSummaryServerData({
    account,
    dataLoaders: accountDetailDataLoaders,
    profile: currentProfile.profile,
  });
  const accountOnboardingDataPromise = loadAccountOnboardingServerData({
    account,
    dataLoaders: accountDetailDataLoaders,
  });
  const billingUsagePromise = getProfileBillingUsage(currentProfile.profile.id);
  const accountDeletionBlockingDataCountPromise = account.isArchived
    ? countPrismaPortfolioAccountDeletionBlockingData(account.id, account.kind)
    : Promise.resolve(0);

  return (
    <AppShell user={user}>
      <AppPage className="gap-5 lg:gap-5 lg:py-6">
        <AccountDetailHeader
          account={account}
          actions={
            <Suspense fallback={<AccountHeaderActionsSkeleton />}>
              <AccountHeaderActionsSection
                account={account}
                accountDeletionBlockingDataCountPromise={
                  accountDeletionBlockingDataCountPromise
                }
                accountDetailDataLoaders={accountDetailDataLoaders}
                billingUsagePromise={billingUsagePromise}
              />
            </Suspense>
          }
          description={
            <p className="max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base">
              {getAccountDetailDescription(account.kind)}
            </p>
          }
          helpTrigger={
            <AccountFrequentQuestionsDrawer
              accountKind={account.kind}
              headerAction
            />
          }
        />

        <AccountDetailOverview
          analysis={
            <Suspense fallback={<AccountAnalysisSkeleton />}>
              <AccountAnalysisSectionServer
                account={account}
                accountDetailDataLoaders={accountDetailDataLoaders}
                profileId={currentProfile.profile.id}
              />
            </Suspense>
          }
          onboarding={
            <Suspense fallback={null}>
              <AccountOnboardingSection
                account={account}
                accountDetailDataLoaders={accountDetailDataLoaders}
                accountOnboardingDataPromise={accountOnboardingDataPromise}
                billingUsagePromise={billingUsagePromise}
              />
            </Suspense>
          }
          state={
            account.isArchived ? (
              <StatusAlert
                variant="warning"
                title="Compte archivé"
                description="Ce compte est conservé en lecture seule. Restaurez-le pour reprendre les ajouts, modifications et suppressions."
                className="rounded-xl"
              />
            ) : undefined
          }
          summary={
            <Suspense fallback={<AccountSummaryStripSkeleton />}>
              <AccountSummarySection
                account={account}
                accountDetailDataLoaders={accountDetailDataLoaders}
                accountOnboardingDataPromise={accountOnboardingDataPromise}
                accountSummaryDataPromise={accountSummaryDataPromise}
                profile={currentProfile.profile}
              />
            </Suspense>
          }
        />

        <Suspense fallback={<AccountDetailContentSkeleton />}>
          <AccountDetailNavigation
            accountKind={account.kind}
            activePanel={
              <AccountDetailActiveSection
                account={account}
                accountDetailDataLoaders={accountDetailDataLoaders}
                activeTab={activeTab}
                billingUsagePromise={billingUsagePromise}
                profile={currentProfile.profile}
              />
            }
            initialTab={activeTab}
          />
        </Suspense>
      </AppPage>
    </AppShell>
  );
}
