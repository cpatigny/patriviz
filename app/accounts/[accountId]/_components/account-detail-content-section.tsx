import type { PortfolioAccountDetail } from '@/lib/types/portfolio';
import type { ProfileSummary } from '@/lib/auth/profile';
import {
  canCreatePortfolioPositions,
  canCreatePortfolioTransactions,
  canCreateValuations,
} from '@/lib/billing/billing-entitlements';
import type { getProfileBillingUsage } from '@/lib/billing/billing-usage';
import { format } from 'date-fns';

import {
  loadAccountDetailContentServerData,
  type AccountDetailServerDataLoaders,
} from '../_services/account-detail-server-data';
import { AccountDetailContent } from './account-detail-content';
import { isAccountOnboardingPending } from './account-onboarding-state';
import type { AccountDetailTabValue } from './account-detail-tab-values';

type AccountDetailContentSectionProps = {
  account: PortfolioAccountDetail;
  accountDetailDataLoaders: AccountDetailServerDataLoaders;
  billingUsagePromise: ReturnType<typeof getProfileBillingUsage>;
  initialTab: AccountDetailTabValue;
  profile: ProfileSummary;
};

/**
 * Renders the interactive account detail tabs after paginated histories and
 * calculation inputs are loaded.
 */
export async function AccountDetailContentSection({
  account,
  accountDetailDataLoaders,
  billingUsagePromise,
  initialTab,
  profile,
}: AccountDetailContentSectionProps) {
  const [accountDetailData, billingUsage] = await Promise.all([
    loadAccountDetailContentServerData({
      account,
      dataLoaders: accountDetailDataLoaders,
      initialTab,
      profile,
    }),
    billingUsagePromise,
  ]);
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
  const valuationLimitReached = !canCreateValuations(
    billingUsage.entitlements,
    billingUsage.usage.valuationCount,
    1,
  );
  const isAccountOnboarding = isAccountOnboardingPending({
    accountKind: account.kind,
    hasAnyValuationSnapshots: accountDetailData.hasAnyValuationSnapshots,
    positions: accountDetailData.positions,
    readOnly: account.isArchived,
  });

  return (
    <AccountDetailContent
      accountId={account.id}
      accountKind={account.kind}
      accountOpenedAt={format(account.openedAt, 'yyyy-MM-dd')}
      canUsePortfolioImports={canUsePortfolioImports}
      currentPlan={currentPlan}
      corporateActions={accountDetailData.corporateActions}
      currency={account.currency}
      hasFundingTransaction={accountDetailData.hasFundingTransaction}
      hasAnyTransactions={accountDetailData.hasAnyTransactions}
      hasAnyValuationSnapshots={accountDetailData.hasAnyValuationSnapshots}
      initialTab={initialTab}
      isAccountOnboarding={isAccountOnboarding}
      latestPositionValuations={accountDetailData.latestPositionValuations}
      positionMetrics={accountDetailData.positionMetrics}
      positionLimitReached={positionLimitReached}
      positions={accountDetailData.positions}
      transactionKindOptions={accountDetailData.transactionKindOptions ?? []}
      transactionHistory={accountDetailData.transactionHistory}
      transactionLimitReached={transactionLimitReached}
      valuationCoverageByDate={accountDetailData.valuationCoverageByDate}
      valuationHistory={accountDetailData.valuationHistory}
      valuationPositionOptions={
        accountDetailData.valuationPositionOptions ?? []
      }
      valuationLimitReached={valuationLimitReached}
      readOnly={account.isArchived}
      showOnboarding={false}
    />
  );
}
