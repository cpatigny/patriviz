import type { PortfolioAccountDetail } from '@/lib/types/portfolio';
import type { ProfileSummary } from '@/lib/auth/profile';

import {
  loadAccountSummaryServerData,
  type AccountDetailServerDataPromises,
} from '../_services/account-detail-server-data';
import { AccountSummaryCards } from './account-summary-cards';

type AccountSummarySectionProps = {
  account: PortfolioAccountDetail;
  accountDetailDataPromises: AccountDetailServerDataPromises;
  profile: ProfileSummary;
};

/**
 * Renders the account KPI cards once account-derived server data is ready.
 */
export async function AccountSummarySection({
  account,
  accountDetailDataPromises,
  profile,
}: AccountSummarySectionProps) {
  const accountDetailData = await loadAccountSummaryServerData({
    account,
    dataPromises: accountDetailDataPromises,
    profile,
  });

  return (
    <AccountSummaryCards
      account={account}
      accountCashBalance={accountDetailData.accountCashBalance}
      accountTaxEstimate={accountDetailData.accountTaxEstimate}
      accountUnrealizedGainLoss={accountDetailData.accountUnrealizedGainLoss}
      accountUnrealizedGainTaxEstimate={
        accountDetailData.accountUnrealizedGainTaxEstimate
      }
      estimatedAt={accountDetailData.estimatedAt}
      latestAccountValuation={accountDetailData.latestAccountValuation}
      taxHistoryDeferred={accountDetailData.hasTaxLots}
    />
  );
}
