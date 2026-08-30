import type { PortfolioAccountDetail } from '@/lib/types/portfolio';
import { BILLING_PLANS, type BillingPlan } from '@/lib/billing/billing-plans';

import {
  loadAccountFiscalServerData,
  type AccountDetailServerDataPromises,
} from '../_services/account-detail-server-data';
import { AccountFiscalCardServer } from './account-fiscal-card-server';
import { supportsAccountFiscalCard } from './account-fiscal-support';
import { AccountFrequentQuestionsDrawer } from '../_components/account-frequent-questions-drawer';
import { ACCOUNT_FAQ_TOPICS } from '../_components/account-frequent-questions-topics';

type AccountFiscalSectionProps = {
  account: PortfolioAccountDetail;
  accountDetailDataPromises: AccountDetailServerDataPromises;
  currentPlan?: BillingPlan;
  taxHistoryLimitReached?: boolean;
};

/**
 * Renders fiscal account data from the shared account detail server payload.
 */
export async function AccountFiscalSection({
  account,
  accountDetailDataPromises,
  currentPlan = BILLING_PLANS.free,
  taxHistoryLimitReached = false,
}: AccountFiscalSectionProps) {
  if (!supportsAccountFiscalCard(account.kind)) {
    return null;
  }

  const accountDetailData = await loadAccountFiscalServerData({
    dataPromises: accountDetailDataPromises,
  });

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
