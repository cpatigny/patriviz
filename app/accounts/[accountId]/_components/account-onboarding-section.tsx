import { calculatePortfolioPositionHoldings } from '@/lib/portfolio/portfolio-transactions';
import type { PortfolioAccountDetail } from '@/lib/types/portfolio';

import type { AccountDetailServerDataPromises } from '../_services/account-detail-server-data';
import { AccountOnboardingCard } from './account-onboarding-card';

type AccountOnboardingSectionProps = {
  account: PortfolioAccountDetail;
  accountDetailDataPromises: AccountDetailServerDataPromises;
  canUsePortfolioImports?: boolean;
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

  return (
    <AccountOnboardingCard
      accountId={account.id}
      accountKind={account.kind}
      canUsePortfolioImports={canUsePortfolioImports}
      hasAnyValuationSnapshots={valuationPresence.hasAnyValuationSnapshots}
      positions={positions}
      readOnly={account.isArchived}
    />
  );
}
