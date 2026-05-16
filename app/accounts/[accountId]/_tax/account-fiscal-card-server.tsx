/**
 * @fileoverview Server wrapper for rendering account fiscal controls outside
 * the main account-detail data path.
 */

import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import type {
  PortfolioAccountSummary,
  PortfolioPositionSummary,
  PortfolioTaxLotSummary,
} from '@/lib/types/portfolio';

import { AccountFiscalCard } from './account-fiscal-card';

type AccountFiscalCardServerProps = {
  account: PortfolioAccountSummary;
  positions: readonly PortfolioPositionSummary[];
  readOnly: boolean;
  taxLots: readonly PortfolioTaxLotSummary[];
};

/**
 * Loads fiscal import batches for the account fiscal card.
 *
 * @param props Account scope, positions, tax lots, and read-only state.
 * @returns Fiscal card with import batches loaded independently.
 */
export async function AccountFiscalCardServer({
  account,
  positions,
  readOnly,
  taxLots,
}: AccountFiscalCardServerProps) {
  return (
    <AccountFiscalCard
      account={account}
      positions={positions}
      readOnly={readOnly}
      taxLots={taxLots}
    />
  );
}

/**
 * Renders the fiscal card shell while import batches are loading.
 */
export function AccountFiscalCardFallback() {
  return (
    <Card className="px-6 py-6">
      <div className="space-y-2">
        <CardLabel>Fiscalité</CardLabel>
        <CardTitle size="lg">Fiscalité du compte</CardTitle>
        <CardDescription>
          Chargement des paramètres et historiques fiscaux du compte...
        </CardDescription>
      </div>
    </Card>
  );
}
