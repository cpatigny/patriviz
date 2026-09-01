import { calculatePortfolioPositionHoldings } from '@/lib/portfolio/portfolio-transactions';
import { BILLING_PLANS } from '@/lib/billing/billing-plans';
import {
  canCreatePortfolioPositions,
  canCreatePortfolioTransactions,
  canCreateValuations,
} from '@/lib/billing/billing-entitlements';
import type { getProfileBillingUsage } from '@/lib/billing/billing-usage';
import { PORTFOLIO_TRANSACTION_KINDS } from '@/lib/constants/portfolio';
import type {
  PortfolioAccountDetail,
  PortfolioTransactionSummary,
} from '@/lib/types/portfolio';

import type { AccountDetailServerDataLoaders } from '../_services/account-detail-server-data';
import { AccountOnboardingCard } from './account-onboarding-card';

type AccountOnboardingSectionProps = {
  account: PortfolioAccountDetail;
  accountDetailDataLoaders: AccountDetailServerDataLoaders;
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
  billingUsagePromise,
}: AccountOnboardingSectionProps) {
  const [
    positionShells,
    transactions,
    valuationSnapshots,
    valuationPresence,
    billingUsage,
  ] = await Promise.all([
    accountDetailDataLoaders.positionShells(),
    accountDetailDataLoaders.transactions(),
    accountDetailDataLoaders.valuationSnapshots(),
    accountDetailDataLoaders.valuationHistoryPresence(),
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
  const positions = calculatePortfolioPositionHoldings(
    account.kind,
    positionShells,
    transactions,
    valuationSnapshots,
  ).filter((position) => !position.isArchived);
  const hasFundingTransaction = transactions.some(
    (transaction) =>
      transaction.kind === PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
  );
  const initialValuationValuesByPositionId =
    getInitialValuationValuesByPositionId(transactions);

  return (
    <AccountOnboardingCard
      accountId={account.id}
      accountKind={account.kind}
      accountOpenedAt={account.openedAt.toISOString().slice(0, 10)}
      canUsePortfolioImports={canUsePortfolioImports}
      currentPlan={currentPlan}
      hasAnyValuationSnapshots={valuationPresence.hasAnyValuationSnapshots}
      hasFundingTransaction={hasFundingTransaction}
      hasTermDepositContract={Boolean(account.termDepositContract)}
      initialValuationValuesByPositionId={initialValuationValuesByPositionId}
      positionLimitReached={positionLimitReached}
      positions={positions}
      readOnly={account.isArchived}
      termDepositPrincipalAmount={account.termDepositContract?.principalAmount}
      transactionLimitReached={transactionLimitReached}
      valuationLimitReached={valuationLimitReached}
    />
  );
}

function getInitialValuationValuesByPositionId(
  transactions: PortfolioTransactionSummary[],
) {
  return Object.fromEntries(
    transactions.flatMap((transaction) => {
      if (
        transaction.kind !== PORTFOLIO_TRANSACTION_KINDS.positionOpening ||
        !transaction.portfolioPositionId ||
        Number(transaction.amount) <= 0
      ) {
        return [];
      }

      return [[transaction.portfolioPositionId, transaction.amount]];
    }),
  );
}
