import type { PortfolioAccountDetail } from '@/lib/types/portfolio';
import type { ProfileSummary } from '@/lib/auth/profile';
import { calculatePortfolioPositionHoldings } from '@/lib/portfolio/portfolio-transactions';

import {
  loadAccountSummaryServerData,
  type AccountSummaryServerData,
  type AccountDetailServerDataLoaders,
} from '../_services/account-detail-server-data';
import { AccountSummaryCards } from './account-summary-cards';
import { AccountTermDepositOverview } from './account-term-deposit-overview';
import { isAccountOnboardingPending } from './account-onboarding-state';

type AccountSummarySectionProps = {
  account: PortfolioAccountDetail;
  accountDetailDataLoaders: AccountDetailServerDataLoaders;
  accountSummaryDataPromise?: Promise<AccountSummaryServerData> | undefined;
  profile: ProfileSummary;
};

/**
 * Renders the account KPI cards once account-derived server data is ready.
 */
export async function AccountSummarySection({
  account,
  accountDetailDataLoaders,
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
  const [
    resolvedAccountDetailData,
    positionShells,
    transactions,
    valuationSnapshots,
    valuationPresence,
  ] = await Promise.all([
    accountDetailData,
    accountDetailDataLoaders.positionShells(),
    accountDetailDataLoaders.transactions(),
    accountDetailDataLoaders.valuationSnapshots(),
    accountDetailDataLoaders.valuationHistoryPresence(),
  ]);
  const onboardingPending = isAccountOnboardingPending({
    accountKind: account.kind,
    hasAnyValuationSnapshots: valuationPresence.hasAnyValuationSnapshots,
    positions: calculatePortfolioPositionHoldings(
      account.kind,
      positionShells,
      transactions,
      valuationSnapshots,
    ).filter((position) => !position.isArchived),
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
