/**
 * @fileoverview Server-side selection for the active account detail section.
 */

import type { ProfileSummary } from '@/lib/auth/profile';
import type { getProfileBillingUsage } from '@/lib/billing/billing-usage';
import type { PortfolioAccountDetail } from '@/lib/types/portfolio';

import type { AccountDetailServerDataLoaders } from '../_services/account-detail-server-data';
import { AccountFiscalSection } from '../_tax/account-fiscal-section';
import { supportsAccountFiscalCard } from '../_tax/account-fiscal-support';
import { AccountDetailContentSection } from './account-detail-content-section';
import {
  ACCOUNT_DETAIL_TAB_VALUES,
  type AccountDetailTabValue,
} from './account-detail-tab-values';

type AccountDetailActiveSectionProps = {
  account: PortfolioAccountDetail;
  accountDetailDataLoaders: AccountDetailServerDataLoaders;
  activeTab: AccountDetailTabValue;
  billingUsagePromise: ReturnType<typeof getProfileBillingUsage>;
  profile: ProfileSummary;
};

/**
 * Selects the active server-rendered fiscal or register section.
 *
 * @param props Account data, eligibility state and resolved URL destination.
 * @returns The corresponding server-owned fiscal or register section.
 */
export async function AccountDetailActiveSection({
  account,
  accountDetailDataLoaders,
  activeTab,
  billingUsagePromise,
  profile,
}: AccountDetailActiveSectionProps) {
  if (
    activeTab === ACCOUNT_DETAIL_TAB_VALUES.fiscal &&
    supportsAccountFiscalCard(account.kind)
  ) {
    return (
      <AccountFiscalSection
        account={account}
        accountDetailDataLoaders={accountDetailDataLoaders}
        billingUsagePromise={billingUsagePromise}
      />
    );
  }

  return (
    <AccountDetailContentSection
      account={account}
      accountDetailDataLoaders={accountDetailDataLoaders}
      billingUsagePromise={billingUsagePromise}
      initialTab={activeTab}
      profile={profile}
    />
  );
}
