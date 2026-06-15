/**
 * @fileoverview Server wrapper for rendering account fiscal controls outside
 * the main account-detail data path.
 */

import type {
  PortfolioAccountSummary,
  PortfolioPositionSummary,
  PortfolioTaxLotSummary,
} from '@/lib/types/portfolio';
import type { BillingPlan } from '@/lib/billing/billing-plans';

import { AccountFiscalCard } from './account-fiscal-card';

type AccountFiscalCardServerProps = {
  account: PortfolioAccountSummary;
  currentPlan: BillingPlan;
  positions: readonly PortfolioPositionSummary[];
  readOnly: boolean;
  taxHistoryLimitReached?: boolean;
  taxLots: readonly PortfolioTaxLotSummary[];
};

/**
 * Renders fiscal controls without eagerly loading fiscal import batches. Import
 * batches are fetched by the import accordion only when the user opens it.
 *
 * @param props Account scope, positions, tax lots, and read-only state.
 * @returns Fiscal card with import batches left for lazy loading.
 */
export function AccountFiscalCardServer({
  account,
  currentPlan,
  positions,
  readOnly,
  taxHistoryLimitReached = false,
  taxLots,
}: AccountFiscalCardServerProps) {
  return (
    <AccountFiscalCard
      account={account}
      currentPlan={currentPlan}
      positions={positions}
      readOnly={readOnly}
      taxHistoryLimitReached={taxHistoryLimitReached}
      taxLots={taxLots}
    />
  );
}
