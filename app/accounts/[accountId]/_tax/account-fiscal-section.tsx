import type { PortfolioAccountDetail } from '@/lib/types/portfolio';
import { BILLING_PLANS } from '@/lib/billing/billing-plans';
import { canCreateTaxHistoryEntries } from '@/lib/billing/billing-entitlements';
import type { getProfileBillingUsage } from '@/lib/billing/billing-usage';

import {
  loadAccountFiscalServerData,
  type AccountDetailServerDataLoaders,
} from '../_services/account-detail-server-data';
import { AccountFiscalCardServer } from './account-fiscal-card-server';
import { supportsAccountFiscalCard } from './account-fiscal-support';
import { AccountFrequentQuestionsDrawer } from '../_components/account-frequent-questions-drawer';
import { ACCOUNT_FAQ_TOPICS } from '../_components/account-frequent-questions-topics';

type AccountFiscalSectionProps = {
  account: PortfolioAccountDetail;
  accountDetailDataLoaders: AccountDetailServerDataLoaders;
  billingUsagePromise?: ReturnType<typeof getProfileBillingUsage>;
};

/**
 * Renders fiscal account data from the shared request-scoped account loaders.
 */
export async function AccountFiscalSection({
  account,
  accountDetailDataLoaders,
  billingUsagePromise,
}: AccountFiscalSectionProps) {
  if (!supportsAccountFiscalCard(account.kind)) {
    return null;
  }

  const [accountDetailData, billingUsage] = await Promise.all([
    loadAccountFiscalServerData({ dataLoaders: accountDetailDataLoaders }),
    billingUsagePromise,
  ]);
  const currentPlan =
    billingUsage?.entitlements.accessPlan ?? BILLING_PLANS.free;
  const taxHistoryLimitReached = billingUsage
    ? !canCreateTaxHistoryEntries(
        billingUsage.entitlements,
        billingUsage.usage.taxHistoryEntryCount,
        1,
      )
    : false;

  return (
    <section className="space-y-4 pt-2">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold tracking-tight text-foreground">
          Fiscalité du compte
        </h2>
        <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
          Paramètres et historiques utilisés pour affiner les estimations
          fiscales de ce compte.
        </p>
        <AccountFrequentQuestionsDrawer
          accountKind={account.kind}
          initialTopic={ACCOUNT_FAQ_TOPICS.fiscality}
          trigger="Comprendre la fiscalité"
        />
      </div>
      <AccountFiscalCardServer
        account={account}
        currentPlan={currentPlan}
        positions={accountDetailData.positionShells}
        readOnly={account.isArchived}
        taxHistoryLimitReached={taxHistoryLimitReached}
        taxLots={accountDetailData.taxLots}
      />
    </section>
  );
}
