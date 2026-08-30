import { notFound, redirect } from 'next/navigation';
import { Suspense } from 'react';

import { AppPage } from '@/components/app/app-page';
import { AppShell } from '@/components/app/app-shell';
import { StatusAlert } from '@/components/ui/status-alert';
import { getAuthenticatedAppUser } from '@/lib/auth/app-shell-runtime';
import { getCurrentProfile } from '@/lib/auth/profile-runtime';
import {
  canCreatePortfolioPositions,
  canCreatePortfolioTransactions,
  canCreateTaxHistoryEntries,
  canCreateValuations,
} from '@/lib/billing/billing-entitlements';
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
  AccountHeaderActionsSkeleton,
  AccountRegisterSkeleton,
  AccountSummaryStripSkeleton,
} from './_components/account-detail-loading-shell';
import {
  AccountDetailNavigation,
  AccountDetailNavigationSkeleton,
} from './_components/account-detail-navigation';
import { AccountSummarySection } from './_components/account-summary-section';
import {
  loadAccountDetailServerDataPromises,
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

  const accountDetailDataPromises = loadAccountDetailServerDataPromises({
    account,
    accountHistoryQuery,
    profile: currentProfile.profile,
  });
  const accountSummaryDataPromise = loadAccountSummaryServerData({
    account,
    dataPromises: accountDetailDataPromises,
    profile: currentProfile.profile,
  });
  const billingUsage = await getProfileBillingUsage(currentProfile.profile.id);
  const currentPlan = billingUsage.entitlements.accessPlan;
  const canUsePortfolioImports =
    billingUsage.entitlements.portfolioImportsIncluded;
  const positionLimitReached = !canCreatePortfolioPositions(
    billingUsage.entitlements,
    billingUsage.usage.portfolioPositionCount,
    1,
  );
  const transactionLimitReached = !canCreatePortfolioTransactions(
    billingUsage.entitlements,
    billingUsage.usage.portfolioTransactionCount,
    1,
  );
  const taxHistoryLimitReached = !canCreateTaxHistoryEntries(
    billingUsage.entitlements,
    billingUsage.usage.taxHistoryEntryCount,
    1,
  );
  const valuationLimitReached = !canCreateValuations(
    billingUsage.entitlements,
    billingUsage.usage.valuationCount,
    1,
  );
  const accountDeletionBlockingDataCountPromise = account.isArchived
    ? countPrismaPortfolioAccountDeletionBlockingData(account.id, account.kind)
    : Promise.resolve(0);

  return (
    <AppShell user={user}>
      <AppPage>
        <AccountDetailHeader
          account={account}
          actions={
            <Suspense fallback={<AccountHeaderActionsSkeleton />}>
              <AccountHeaderActionsSection
                account={account}
                accountDeletionBlockingDataCountPromise={
                  accountDeletionBlockingDataCountPromise
                }
                accountDetailDataPromises={accountDetailDataPromises}
                canUsePortfolioImports={canUsePortfolioImports}
                currentPlan={currentPlan}
              />
            </Suspense>
          }
          description={
            <p className="max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base">
              {getAccountDetailDescription(account.kind)}
            </p>
          }
          helpTrigger={
            <AccountFrequentQuestionsDrawer accountKind={account.kind} />
          }
        />

        <AccountDetailOverview
          analysis={
            <Suspense fallback={<AccountAnalysisSkeleton />}>
              <AccountAnalysisSectionServer
                account={account}
                accountDetailDataPromises={accountDetailDataPromises}
                profileId={currentProfile.profile.id}
              />
            </Suspense>
          }
          onboarding={
            <Suspense fallback={null}>
              <AccountOnboardingSection
                account={account}
                accountDetailDataPromises={accountDetailDataPromises}
                canUsePortfolioImports={canUsePortfolioImports}
                currentPlan={currentPlan}
                positionLimitReached={positionLimitReached}
                transactionLimitReached={transactionLimitReached}
                valuationLimitReached={valuationLimitReached}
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
                accountDetailDataPromises={accountDetailDataPromises}
                accountSummaryDataPromise={accountSummaryDataPromise}
                profile={currentProfile.profile}
              />
            </Suspense>
          }
        />

        <Suspense
          fallback={
            <>
              <AccountDetailNavigationSkeleton />
              <AccountRegisterSkeleton />
            </>
          }
        >
          <AccountDetailNavigation
            accountKind={account.kind}
            activePanel={
              <AccountDetailActiveSection
                account={account}
                accountDetailDataPromises={accountDetailDataPromises}
                activeTab={activeTab}
                canUsePortfolioImports={canUsePortfolioImports}
                currentPlan={currentPlan}
                positionLimitReached={positionLimitReached}
                profile={currentProfile.profile}
                taxHistoryLimitReached={taxHistoryLimitReached}
                transactionLimitReached={transactionLimitReached}
                valuationLimitReached={valuationLimitReached}
              />
            }
            initialTab={activeTab}
          />
        </Suspense>
      </AppPage>
    </AppShell>
  );
}
