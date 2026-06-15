'use client';

/**
 * @fileoverview Combined fiscal card for account tax assumptions and history.
 */

import { Card } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { BILLING_PLANS, type BillingPlan } from '@/lib/billing/billing-plans';
import { supportsPortfolioAccountTaxAssumptions } from '@/lib/portfolio/tax/shared/portfolio-tax-assumptions';
import type {
  PortfolioAccountSummary,
  PortfolioPositionSummary,
  PortfolioTaxLotSummary,
} from '@/lib/types/portfolio';
import type { PortfolioTaxImportBatchWithRows } from '@/lib/portfolio/tax/imports/portfolio-tax-import-repository';

import { AccountTaxAssumptionsCard } from './account-tax-assumptions-card';
import { AccountTaxHistoryCard } from './account-tax-history-card';
import { supportsAccountFiscalHistory } from './account-fiscal-support';

type AccountFiscalCardProps = {
  account: PortfolioAccountSummary;
  currentPlan?: BillingPlan;
  importBatches?: readonly PortfolioTaxImportBatchWithRows[] | undefined;
  positions: readonly PortfolioPositionSummary[];
  readOnly: boolean;
  taxHistoryLimitReached?: boolean;
  taxLots: readonly PortfolioTaxLotSummary[];
};

/**
 * Renders all account-level fiscal controls in one consistent card.
 *
 * @param props Account, tax lots, import batches, positions, and read-only state.
 * @returns Combined fiscal card, or nothing when the account has no fiscal UI.
 */
export function AccountFiscalCard({
  account,
  currentPlan = BILLING_PLANS.free,
  importBatches,
  positions,
  readOnly,
  taxHistoryLimitReached = false,
  taxLots,
}: AccountFiscalCardProps) {
  const supportsAssumptions = supportsPortfolioAccountTaxAssumptions(
    account.kind,
  );
  const supportsHistory = supportsAccountFiscalHistory(account.kind);

  if (!supportsAssumptions && !supportsHistory) {
    return null;
  }

  return (
    <Card className="px-6 py-6">
      <div>
        <CardLabel>Données fiscales</CardLabel>

        <div className="mt-3 space-y-6">
          {supportsAssumptions ? (
            <AccountTaxAssumptionsCard
              account={account}
              embedded
              readOnly={readOnly}
            />
          ) : null}

          {supportsAssumptions && supportsHistory ? (
            <div className="h-px bg-border/70" />
          ) : null}

          {supportsHistory ? (
            <AccountTaxHistoryCard
              account={account}
              currentPlan={currentPlan}
              embedded
              importBatches={importBatches}
              positions={positions}
              readOnly={readOnly}
              taxHistoryLimitReached={taxHistoryLimitReached}
              taxLots={taxLots}
            />
          ) : null}
        </div>
      </div>
    </Card>
  );
}
