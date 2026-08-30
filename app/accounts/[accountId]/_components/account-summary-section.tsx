import type { PortfolioAccountDetail } from '@/lib/types/portfolio';
import type { ProfileSummary } from '@/lib/auth/profile';
import { calculatePortfolioPositionHoldings } from '@/lib/portfolio/portfolio-transactions';

import {
  loadAccountSummaryServerData,
  type AccountSummaryServerData,
  type AccountDetailServerDataPromises,
} from '../_services/account-detail-server-data';
import { AccountSummaryCards } from './account-summary-cards';
import { AccountTermDepositOverview } from './account-term-deposit-overview';
import { isAccountOnboardingPending } from './account-onboarding-state';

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
  const [
    resolvedAccountDetailData,
    positionShells,
    transactions,
    valuationSnapshots,
    valuationPresence,
  ] = await Promise.all([
    accountDetailData,
    accountDetailDataPromises.positionShells,
    accountDetailDataPromises.transactions,
    accountDetailDataPromises.valuationSnapshots,
    accountDetailDataPromises.valuationHistoryPresence,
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
