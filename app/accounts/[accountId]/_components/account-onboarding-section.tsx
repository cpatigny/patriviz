import { calculatePortfolioPositionHoldings } from '@/lib/portfolio/portfolio-transactions';
import { BILLING_PLANS, type BillingPlan } from '@/lib/billing/billing-plans';
import { PORTFOLIO_TRANSACTION_KINDS } from '@/lib/constants/portfolio';
import type {
  PortfolioAccountDetail,
  PortfolioTransactionSummary,
} from '@/lib/types/portfolio';

import type { AccountDetailServerDataPromises } from '../_services/account-detail-server-data';
import { AccountOnboardingCard } from './account-onboarding-card';

type AccountOnboardingSectionProps = {
  account: PortfolioAccountDetail;
  accountDetailDataPromises: AccountDetailServerDataPromises;
  canUsePortfolioImports?: boolean;
  currentPlan?: BillingPlan;
  positionLimitReached?: boolean;
  transactionLimitReached?: boolean;
  valuationLimitReached?: boolean;
};

/**
 * Renders the priority setup guidance for newly created account detail pages.
 *
 * @param props Account, profile, and shared account-detail data promises.
 * @returns The onboarding card when the account still needs its first useful
 * portfolio data.
 */
export async function AccountOnboardingSection({
  account,
  accountDetailDataPromises,
  canUsePortfolioImports = true,
  currentPlan = BILLING_PLANS.free,
  positionLimitReached = false,
  transactionLimitReached = false,
  valuationLimitReached = false,
}: AccountOnboardingSectionProps) {
  const [positionShells, transactions, valuationSnapshots, valuationPresence] =
    await Promise.all([
      accountDetailDataPromises.positionShells,
      accountDetailDataPromises.transactions,
      accountDetailDataPromises.valuationSnapshots,
      accountDetailDataPromises.valuationHistoryPresence,
    ]);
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
