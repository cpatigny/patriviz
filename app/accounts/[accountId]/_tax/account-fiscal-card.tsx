'use client';

/**
 * @fileoverview Combined fiscal card for account tax assumptions and history.
 */

import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { supportsPortfolioAccountTaxAssumptions } from '@/lib/portfolio/tax/shared/portfolio-tax-assumptions';
import type {
  PortfolioAccountSummary,
  PortfolioPositionSummary,
  PortfolioTaxLotSummary,
} from '@/lib/types/portfolio';
import type { PortfolioTaxImportBatchWithRows } from '@/lib/portfolio/tax/imports/portfolio-tax-import-repository';

import { AccountTaxAssumptionsCard } from './account-tax-assumptions-card';
import {
  AccountTaxHistoryCard,
  supportsPortfolioAccountTaxHistory,
} from './account-tax-history-card';

type AccountFiscalCardProps = {
  account: PortfolioAccountSummary;
  importBatches?: readonly PortfolioTaxImportBatchWithRows[] | undefined;
  positions: readonly PortfolioPositionSummary[];
  readOnly: boolean;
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
  importBatches,
  positions,
  readOnly,
  taxLots,
}: AccountFiscalCardProps) {
  const supportsAssumptions = supportsPortfolioAccountTaxAssumptions(
    account.kind,
  );
  const supportsHistory = supportsPortfolioAccountTaxHistory(account.kind);

  if (!supportsAssumptions && !supportsHistory) {
    return null;
  }

  return (
    <Card className="px-6 py-6">
      <div className="space-y-6">
        <div className="space-y-2">
          <CardLabel>Fiscalité</CardLabel>
          <CardTitle size="lg">Fiscalité du compte</CardTitle>
          <CardDescription>
            Paramètres, historiques et imports utilisés pour améliorer les
            estimations fiscales de ce compte.
          </CardDescription>
        </div>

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
            embedded
            importBatches={importBatches}
            positions={positions}
            readOnly={readOnly}
            taxLots={taxLots}
          />
        ) : null}
      </div>
    </Card>
  );
}
