/**
 * @fileoverview Server-side selection for the active account detail section.
 */

import type { ProfileSummary } from '@/lib/auth/profile';
import type { BillingPlan } from '@/lib/billing/billing-plans';
import type { PortfolioAccountDetail } from '@/lib/types/portfolio';

import type { AccountDetailServerDataPromises } from '../_services/account-detail-server-data';
import { AccountFiscalSection } from '../_tax/account-fiscal-section';
import { supportsAccountFiscalCard } from '../_tax/account-fiscal-support';
import { AccountDetailContentSection } from './account-detail-content-section';
import {
  ACCOUNT_DETAIL_TAB_VALUES,
  type AccountDetailTabValue,
} from './account-detail-tab-values';

type AccountDetailActiveSectionProps = {
  account: PortfolioAccountDetail;
  accountDetailDataPromises: AccountDetailServerDataPromises;
  activeTab: AccountDetailTabValue;
  canUsePortfolioImports: boolean;
  currentPlan: BillingPlan;
  positionLimitReached: boolean;
  profile: ProfileSummary;
  taxHistoryLimitReached: boolean;
  transactionLimitReached: boolean;
  valuationLimitReached: boolean;
};

/**
 * Selects the active server-rendered fiscal or register section.
 *
 * @param props Account data, eligibility state and resolved URL destination.
 * @returns The corresponding server-owned fiscal or register section.
 */
export async function AccountDetailActiveSection({
  account,
  accountDetailDataPromises,
  activeTab,
  canUsePortfolioImports,
  currentPlan,
  positionLimitReached,
  profile,
  taxHistoryLimitReached,
  transactionLimitReached,
  valuationLimitReached,
}: AccountDetailActiveSectionProps) {
  if (
    activeTab === ACCOUNT_DETAIL_TAB_VALUES.fiscal &&
    supportsAccountFiscalCard(account.kind)
  ) {
    return (
      <AccountFiscalSection
        account={account}
        accountDetailDataPromises={accountDetailDataPromises}
        currentPlan={currentPlan}
        taxHistoryLimitReached={taxHistoryLimitReached}
      />
    );
  }

  return (
    <AccountDetailContentSection
      account={account}
      accountDetailDataPromises={accountDetailDataPromises}
      canUsePortfolioImports={canUsePortfolioImports}
      currentPlan={currentPlan}
      initialTab={activeTab}
      positionLimitReached={positionLimitReached}
      profile={profile}
      transactionLimitReached={transactionLimitReached}
      valuationLimitReached={valuationLimitReached}
    />
  );
}
