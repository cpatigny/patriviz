import type { PortfolioAccountDetail } from '@/lib/types/portfolio';
import type { ProfileSummary } from '@/lib/auth/profile';

import {
  loadAccountSummaryServerData,
  type AccountSummaryServerData,
  type AccountDetailServerDataPromises,
} from '../_services/account-detail-server-data';
import { AccountSummaryCards } from './account-summary-cards';
import { AccountTermDepositOverview } from './account-term-deposit-overview';

type AccountSummarySectionProps = {
  account: PortfolioAccountDetail;
  accountDetailDataPromises: AccountDetailServerDataPromises;
  accountSummaryDataPromise?: Promise<AccountSummaryServerData> | undefined;
  profile: ProfileSummary;
};

/**
 * Renders the account KPI cards once account-derived server data is ready.
 */
export async function AccountSummarySection({
  account,
  accountDetailDataPromises,
  accountSummaryDataPromise,
  profile,
}: AccountSummarySectionProps) {
  const accountDetailData =
    accountSummaryDataPromise ??
    loadAccountSummaryServerData({
      account,
      dataPromises: accountDetailDataPromises,
      profile,
    });
  const resolvedAccountDetailData = await accountDetailData;

  return (
    <>
      <AccountSummaryCards
        account={account}
        accountCashBalance={resolvedAccountDetailData.accountCashBalance}
        accountUnrealizedGainLoss={
          resolvedAccountDetailData.accountUnrealizedGainLoss
        }
        accountUnrealizedGainTaxEstimate={
          resolvedAccountDetailData.accountUnrealizedGainTaxEstimate
        }
        estimatedAt={resolvedAccountDetailData.estimatedAt}
        latestAccountValuation={
          resolvedAccountDetailData.latestAccountValuation
        }
        taxHistoryDeferred={resolvedAccountDetailData.hasTaxLots}
      />
      <AccountTermDepositOverview account={account} />
    </>
  );
}
