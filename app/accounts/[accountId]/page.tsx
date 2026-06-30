import { Building2, CalendarDays } from 'lucide-react';
import { notFound, redirect } from 'next/navigation';
import { Suspense, type ReactNode } from 'react';

import { AppPage } from '@/components/app/app-page';
import { AppShell } from '@/components/app/app-shell';
import { BackLink } from '@/components/ui/action';
import { Card } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { Skeleton } from '@/components/ui/skeleton';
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
import { PORTFOLIO_ACCOUNT_KIND_LABELS } from '@/lib/constants/portfolio';
import { APP_ROUTES } from '@/lib/constants/routes';
import {
  countPrismaPortfolioAccountDeletionBlockingData,
  findPrismaPortfolioAccountByIdForProfileIncludingArchived,
} from '@/lib/portfolio/portfolio-account-repository';
import { AccountDetailContentSection } from './_components/account-detail-content-section';
import { AccountDetailFaqSection } from './_components/account-detail-faq-section';
import { AccountAnalysisSectionServer } from './_components/account-analysis-section-server';
import { parseAccountHistoryQueryStates } from './_components/account-history-query';
import { AccountHeaderActionsSection } from './_components/account-header-actions-section';
import { AccountOnboardingSection } from './_components/account-onboarding-section';
import {
  formatDate,
  getAccountDetailDescription,
} from './_components/account-detail-formatters';
import { parseAccountDetailTabSearchParam } from './_components/account-detail-tab-values';
import { AccountSummarySection } from './_components/account-summary-section';
import { loadAccountDetailServerDataPromises } from './_services/account-detail-server-data';
import { AccountFiscalSection } from './_tax/account-fiscal-section';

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

const ACCOUNT_SUMMARY_SKELETON_KEYS = [
  'valuation',
  'flows',
  'performance',
] as const;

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

  const accountDetailDataPromises = loadAccountDetailServerDataPromises({
    account,
    accountHistoryQuery,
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
        <header className="flex flex-col gap-6 border-b border-border pb-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-3xl space-y-4">
            <div className="space-y-3">
              <BackLink href={APP_ROUTES.accounts}>Retour aux comptes</BackLink>
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 space-y-2">
                    <CardLabel size="md">
                      {PORTFOLIO_ACCOUNT_KIND_LABELS[account.kind]}
                    </CardLabel>
                    <h1 className="break-words text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                      {account.name}
                    </h1>
                  </div>
                  <Suspense fallback={null}>
                    <AccountHeaderActionsSection
                      account={account}
                      accountDeletionBlockingDataCountPromise={
                        accountDeletionBlockingDataCountPromise
                      }
                      accountDetailDataPromises={accountDetailDataPromises}
                      canUsePortfolioImports={canUsePortfolioImports}
                      currentPlan={currentPlan}
                      presentation="mobileMenu"
                    />
                  </Suspense>
                </div>
                <AccountHeaderMetadata
                  institution={account.institution}
                  openedAt={account.openedAt}
                />
              </div>
            </div>
            <p className="max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base">
              {getAccountDetailDescription(account.kind)}
            </p>
            <Suspense fallback={null}>
              <AccountHeaderActionsSection
                account={account}
                accountDeletionBlockingDataCountPromise={
                  accountDeletionBlockingDataCountPromise
                }
                accountDetailDataPromises={accountDetailDataPromises}
                canUsePortfolioImports={canUsePortfolioImports}
                currentPlan={currentPlan}
                presentation="mobilePrimaryAction"
              />
            </Suspense>
          </div>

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
        </header>

        {account.isArchived ? (
          <StatusAlert
            variant="warning"
            title="Compte archivé"
            description="Ce compte est conservé en lecture seule. Restaurez-le pour reprendre les ajouts, modifications et suppressions."
            className="rounded-xl"
          />
        ) : null}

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

        <Suspense fallback={<AccountSummarySectionSkeleton />}>
          <AccountSummarySection
            account={account}
            accountDetailDataPromises={accountDetailDataPromises}
            profile={currentProfile.profile}
          />
        </Suspense>

        <Suspense fallback={<AccountDetailContentSectionSkeleton />}>
          <AccountDetailContentSection
            account={account}
            accountDetailDataPromises={accountDetailDataPromises}
            canUsePortfolioImports={canUsePortfolioImports}
            currentPlan={currentPlan}
            initialTab={initialTab}
            positionLimitReached={positionLimitReached}
            profile={currentProfile.profile}
            transactionLimitReached={transactionLimitReached}
            valuationLimitReached={valuationLimitReached}
          />
        </Suspense>

        <Suspense fallback={<AccountAnalysisSectionSkeleton />}>
          <AccountAnalysisSectionServer
            account={account}
            accountDetailDataPromises={accountDetailDataPromises}
            profileId={currentProfile.profile.id}
          />
        </Suspense>

        <Suspense fallback={<AccountFiscalSectionSkeleton />}>
          <AccountFiscalSection
            account={account}
            accountDetailDataPromises={accountDetailDataPromises}
            currentPlan={currentPlan}
            taxHistoryLimitReached={taxHistoryLimitReached}
          />
        </Suspense>

        <AccountDetailFaqSection accountKind={account.kind} />
      </AppPage>
    </AppShell>
  );
}

function AccountHeaderActionsSkeleton() {
  return (
    <div className="flex flex-col items-start gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
      <Skeleton className="h-10 w-36 rounded-xl" />
      <Skeleton className="h-10 w-28 rounded-xl" />
    </div>
  );
}

function AccountSummarySectionSkeleton() {
  return (
    <section className="grid items-stretch gap-4 lg:grid-cols-3">
      {ACCOUNT_SUMMARY_SKELETON_KEYS.map((key) => (
        <Card key={key} className="px-6 py-6">
          <div className="space-y-4">
            <Skeleton className="h-4 w-36 rounded-full" />
            <Skeleton className="h-8 w-44 rounded-full" />
            <Skeleton className="h-4 w-full rounded-full" />
            <Skeleton className="h-4 w-4/5 rounded-full" />
          </div>
        </Card>
      ))}
    </section>
  );
}

function AccountFiscalSectionSkeleton() {
  return (
    <section className="space-y-4 pt-2">
      <div className="space-y-2">
        <Skeleton className="h-6 w-44 rounded-full" />
        <Skeleton className="h-4 w-full max-w-xl rounded-full" />
        <Skeleton className="h-4 w-4/5 max-w-lg rounded-full" />
      </div>
      <Card className="px-6 py-6">
        <div className="space-y-5">
          <div className="space-y-2">
            <Skeleton className="h-4 w-20 rounded-full" />
            <Skeleton className="h-7 w-64 max-w-full rounded-full" />
            <Skeleton className="h-4 w-full max-w-xl rounded-full" />
            <Skeleton className="h-4 w-4/5 max-w-lg rounded-full" />
          </div>
          <div className="h-28 rounded-xl border border-border/70 bg-muted/20" />
        </div>
      </Card>
    </section>
  );
}

function AccountDetailContentSectionSkeleton() {
  return (
    <section className="flex flex-col gap-6">
      <div
        aria-hidden="true"
        className="flex w-full flex-nowrap justify-start gap-0.5 rounded-lg border border-border bg-card px-0.5 py-1 min-[28.125rem]:gap-1 min-[28.125rem]:rounded-xl min-[28.125rem]:p-1 sm:w-fit sm:gap-1.5 sm:rounded-2xl sm:p-1.5"
      >
        <Skeleton className="h-5 w-[3.8rem] min-[28.125rem]:h-7 min-[28.125rem]:w-[5rem] min-[28.125rem]:rounded-lg sm:h-10 sm:w-[5.8rem] sm:rounded-xl" />
        <Skeleton className="h-5 w-[4.9rem] min-[28.125rem]:h-7 min-[28.125rem]:w-[6.1rem] min-[28.125rem]:rounded-lg sm:h-10 sm:w-[7.4rem] sm:rounded-xl" />
        <Skeleton className="h-5 w-[4.8rem] min-[28.125rem]:h-7 min-[28.125rem]:w-[6.4rem] min-[28.125rem]:rounded-lg sm:h-10 sm:w-[7.2rem] sm:rounded-xl" />
      </div>
      <Card className="px-6 py-6">
        <div className="space-y-4">
          <Skeleton className="h-4 w-24 rounded-full" />
          <Skeleton className="h-7 w-64 rounded-full" />
          <Skeleton className="h-4 w-full max-w-xl rounded-full" />
        </div>
      </Card>
    </section>
  );
}

function AccountAnalysisSectionSkeleton() {
  return (
    <section className="space-y-4 pt-2">
      <div className="space-y-2">
        <Skeleton className="h-6 w-44 rounded-full" />
        <Skeleton className="h-4 w-full max-w-xl rounded-full" />
      </div>
      <AccountChartSkeleton />
    </section>
  );
}

function AccountChartSkeleton() {
  return (
    <Card className="px-5 py-5 sm:px-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-4 w-40 rounded-full" />
          <Skeleton className="h-8 w-36 rounded-full" />
          <Skeleton className="h-4 w-32 rounded-full" />
        </div>
        <Skeleton className="h-7 w-36 rounded-full" />
      </div>
      <div className="mt-5 h-[16.25rem] w-full rounded-xl border border-border/70 p-4">
        <div className="flex h-full items-end gap-3">
          <Skeleton className="h-1/3 flex-1 rounded-t-md" />
          <Skeleton className="h-2/5 flex-1 rounded-t-md" />
          <Skeleton className="h-1/2 flex-1 rounded-t-md" />
          <Skeleton className="h-3/5 flex-1 rounded-t-md" />
          <Skeleton className="h-4/5 flex-1 rounded-t-md" />
          <Skeleton className="h-3/4 flex-1 rounded-t-md" />
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
        <Skeleton className="h-4 w-28 rounded-full" />
        <Skeleton className="h-4 w-20 rounded-full" />
        <Skeleton className="h-4 w-24 rounded-full" />
      </div>
    </Card>
  );
}

function AccountHeaderMetadata({
  institution,
  openedAt,
}: {
  institution: string | null;
  openedAt: Date;
}) {
  return (
    <dl className="flex flex-wrap gap-2 pt-1 text-xs">
      <AccountHeaderMetadataItem
        icon={<Building2 aria-hidden="true" className="h-3.5 w-3.5" />}
        label="Établissement"
        value={institution ?? 'Non renseigné'}
      />
      <AccountHeaderMetadataItem
        icon={<CalendarDays aria-hidden="true" className="h-3.5 w-3.5" />}
        label="Date d’ouverture"
        value={formatDate(openedAt)}
      />
    </dl>
  );
}

function AccountHeaderMetadataItem({
  icon,
  label,
  value,
}: {
  icon: ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-border bg-muted/40 px-3 py-1.5">
      <span className="text-muted-foreground">{icon}</span>
      <dt className="font-medium text-app-text-subtle">{label}</dt>
      <dd className="text-zinc-100">{value}</dd>
    </div>
  );
}
