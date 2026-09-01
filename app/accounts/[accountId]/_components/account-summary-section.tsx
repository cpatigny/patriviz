import type { PortfolioAccountDetail } from '@/lib/types/portfolio';
import type { ProfileSummary } from '@/lib/auth/profile';
import {
  loadAccountOnboardingServerData,
  loadAccountSummaryServerData,
  type AccountOnboardingServerData,
  type AccountSummaryServerData,
  type AccountDetailServerDataLoaders,
} from '../_services/account-detail-server-data';
import { AccountSummaryCards } from './account-summary-cards';
import { AccountTermDepositOverview } from './account-term-deposit-overview';
import { isAccountOnboardingPending } from './account-onboarding-state';

type AccountSummarySectionProps = {
  account: PortfolioAccountDetail;
  accountDetailDataLoaders: AccountDetailServerDataLoaders;
  accountOnboardingDataPromise?:
    | Promise<AccountOnboardingServerData>
    | undefined;
  accountSummaryDataPromise?: Promise<AccountSummaryServerData> | undefined;
  profile: ProfileSummary;
};

/**
 * Renders the account KPI cards once account-derived server data is ready.
 */
export async function AccountSummarySection({
  account,
  accountDetailDataLoaders,
  accountOnboardingDataPromise,
  accountSummaryDataPromise,
  profile,
}: AccountSummarySectionProps) {
  const accountDetailData =
    accountSummaryDataPromise ??
    loadAccountSummaryServerData({
      account,
      dataLoaders: accountDetailDataLoaders,
      profile,
    });
  const [resolvedAccountDetailData, onboardingData] = await Promise.all([
    accountDetailData,
    accountOnboardingDataPromise ??
      loadAccountOnboardingServerData({
        account,
        dataLoaders: accountDetailDataLoaders,
      }),
  ]);
  const onboardingPending = isAccountOnboardingPending({
    accountKind: account.kind,
    hasAnyValuationSnapshots: onboardingData.hasAnyValuationSnapshots,
    positions: onboardingData.positions,
    readOnly: account.isArchived,
  });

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
        onboardingPending={onboardingPending}
        taxHistoryDeferred={resolvedAccountDetailData.hasTaxLots}
      />
      <AccountTermDepositOverview account={account} />
    </>
  );
}
