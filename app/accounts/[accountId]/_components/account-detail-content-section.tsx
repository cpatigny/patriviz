import type { PortfolioAccountDetail } from '@/lib/types/portfolio';
import type { ProfileSummary } from '@/lib/auth/profile';
import type { BillingPlan } from '@/lib/billing/billing-plans';
import { format } from 'date-fns';

import {
  loadAccountDetailContentServerData,
  type AccountDetailServerDataPromises,
} from '../_services/account-detail-server-data';
import { AccountDetailContent } from './account-detail-content';
import { isAccountOnboardingPending } from './account-onboarding-state';
import type { AccountDetailTabValue } from './account-detail-tab-values';

type AccountDetailContentSectionProps = {
  account: PortfolioAccountDetail;
  accountDetailDataPromises: AccountDetailServerDataPromises;
  canUsePortfolioImports: boolean;
  currentPlan: BillingPlan;
  initialTab: AccountDetailTabValue;
  positionLimitReached: boolean;
  profile: ProfileSummary;
  transactionLimitReached: boolean;
  valuationLimitReached: boolean;
};

/**
 * Renders the interactive account detail tabs after paginated histories and
 * calculation inputs are loaded.
 */
export async function AccountDetailContentSection({
  account,
  accountDetailDataPromises,
  canUsePortfolioImports,
  currentPlan,
  initialTab,
  positionLimitReached,
  profile,
  transactionLimitReached,
  valuationLimitReached,
}: AccountDetailContentSectionProps) {
  const accountDetailData = await loadAccountDetailContentServerData({
    account,
    dataPromises: accountDetailDataPromises,
    initialTab,
    profile,
  });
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
