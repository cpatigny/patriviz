import { BILLING_PLANS } from '@/lib/billing/billing-plans';
import {
  canCreatePortfolioPositions,
  canCreatePortfolioTransactions,
  canCreateValuations,
} from '@/lib/billing/billing-entitlements';
import type { getProfileBillingUsage } from '@/lib/billing/billing-usage';
import type { PortfolioAccountDetail } from '@/lib/types/portfolio';

import {
  loadAccountOnboardingServerData,
  type AccountDetailServerDataLoaders,
  type AccountOnboardingServerData,
} from '../_services/account-detail-server-data';
import { AccountOnboardingCard } from './account-onboarding-card';

type AccountOnboardingSectionProps = {
  account: PortfolioAccountDetail;
  accountDetailDataLoaders: AccountDetailServerDataLoaders;
  accountOnboardingDataPromise?:
    | Promise<AccountOnboardingServerData>
    | undefined;
  billingUsagePromise?: ReturnType<typeof getProfileBillingUsage>;
};

/**
 * Renders the priority setup guidance for newly created account detail pages.
 *
 * @param props Account, billing, and shared account-detail loaders.
 * @returns The onboarding card when the account still needs its first useful
 * portfolio data.
 */
export async function AccountOnboardingSection({
  account,
  accountDetailDataLoaders,
  accountOnboardingDataPromise,
  billingUsagePromise,
}: AccountOnboardingSectionProps) {
  const [onboardingData, billingUsage] = await Promise.all([
    accountOnboardingDataPromise ??
      loadAccountOnboardingServerData({
        account,
        dataLoaders: accountDetailDataLoaders,
      }),
    billingUsagePromise,
  ]);
  const currentPlan =
    billingUsage?.entitlements.accessPlan ?? BILLING_PLANS.free;
  const canUsePortfolioImports =
    billingUsage?.entitlements.portfolioImportsIncluded ?? true;
  const positionLimitReached = billingUsage
    ? !canCreatePortfolioPositions(
        billingUsage.entitlements,
        billingUsage.usage.portfolioPositionCount,
        1,
      )
    : false;
  const transactionLimitReached = billingUsage
    ? !canCreatePortfolioTransactions(
        billingUsage.entitlements,
        billingUsage.usage.portfolioTransactionCount,
        1,
      )
    : false;
  const valuationLimitReached = billingUsage
    ? !canCreateValuations(
        billingUsage.entitlements,
        billingUsage.usage.valuationCount,
        1,
      )
    : false;
  return (
    <AccountOnboardingCard
      accountId={account.id}
      accountKind={account.kind}
      accountOpenedAt={account.openedAt.toISOString().slice(0, 10)}
      canUsePortfolioImports={canUsePortfolioImports}
      currentPlan={currentPlan}
      hasAnyValuationSnapshots={onboardingData.hasAnyValuationSnapshots}
      hasFundingTransaction={onboardingData.hasFundingTransaction}
      hasTermDepositContract={Boolean(account.termDepositContract)}
      initialValuationValuesByPositionId={
        onboardingData.initialValuationValuesByPositionId
      }
      positionLimitReached={positionLimitReached}
      positions={onboardingData.positions}
      readOnly={account.isArchived}
      termDepositPrincipalAmount={account.termDepositContract?.principalAmount}
      transactionLimitReached={transactionLimitReached}
      valuationLimitReached={valuationLimitReached}
    />
  );
}
