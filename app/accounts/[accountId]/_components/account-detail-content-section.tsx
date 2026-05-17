import type { PortfolioAccountDetail } from '@/lib/types/portfolio';
import type { ProfileSummary } from '@/lib/auth/profile';

import {
  loadAccountDetailContentServerData,
  type AccountDetailServerDataPromises,
} from '../_services/account-detail-server-data';
import { AccountDetailContent } from './account-detail-content';

type AccountDetailContentSectionProps = {
  account: PortfolioAccountDetail;
  accountDetailDataPromises: AccountDetailServerDataPromises;
  profile: ProfileSummary;
};

/**
 * Renders the interactive account detail tabs after paginated histories and
 * calculation inputs are loaded.
 */
export async function AccountDetailContentSection({
  account,
  accountDetailDataPromises,
  profile,
}: AccountDetailContentSectionProps) {
  const accountDetailData = await loadAccountDetailContentServerData({
    account,
    dataPromises: accountDetailDataPromises,
    profile,
  });

  return (
    <AccountDetailContent
      accountId={account.id}
      accountKind={account.kind}
      annualPerformanceRows={accountDetailData.annualPerformanceRows}
      currency={account.currency}
      hasAnyTransactions={accountDetailData.hasAnyTransactions}
      hasAnyValuationSnapshots={accountDetailData.hasAnyValuationSnapshots}
      latestPositionValuations={accountDetailData.latestPositionValuations}
      positionMetrics={accountDetailData.positionMetrics}
      positions={accountDetailData.positions}
      initialAccountValuationTimeline={
        accountDetailData.accountValuationTimeline
      }
      transactionKindOptions={accountDetailData.transactionKindOptions}
      transactionHistory={accountDetailData.transactionHistory}
      valuationCoverageByDate={accountDetailData.valuationCoverageByDate}
      valuationHistory={accountDetailData.valuationHistory}
      valuationPositionOptions={accountDetailData.valuationPositionOptions}
      readOnly={account.isArchived}
      showOnboarding={false}
    />
  );
}
