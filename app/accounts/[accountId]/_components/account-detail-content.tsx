'use client';

/**
 * @fileoverview Client-side account detail content state for immediate local
 * updates after portfolio mutations.
 */

import type { ReactNode } from 'react';
import type {
  PortfolioAccountKind,
  PortfolioPositionSummary,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';
import { AnnualPerformanceSection } from '@/components/portfolio/annual-performance-section';
import { calculatePortfolioAnnualPerformance } from '@/lib/portfolio/portfolio-annual-performance';

import { AccountDetailTabs } from './account-detail-tabs';
import { PositionsSection } from './positions-section';
import { TransactionsSection } from './transactions-section';
import { useAccountDetailLocalData } from '../_hooks/use-account-detail-local-data';
import { ValuationHistorySection } from './valuations-section';

type AccountDetailContentProps = {
  accountId: string;
  accountKind: PortfolioAccountKind;
  currency: string;
  initialPositionShells: PortfolioPositionSummary[];
  initialTransactions: PortfolioTransactionSummary[];
  initialValuationSnapshots: PortfolioValuationSnapshotSummary[];
  fiscalCard?: ReactNode;
  readOnly?: boolean;
};

/**
 * Holds the account-detail tab data locally so successful mutations can be
 * reflected immediately while the router refresh reconciles with the server.
 *
 * @param accountId Account identifier used by child mutation controls.
 * @param accountKind Account kind used for position and transaction display.
 * @param currency Account currency code.
 * @param initialPositionShells Server-rendered position shells.
 * @param initialTransactions Server-rendered transactions.
 * @param initialValuationSnapshots Server-rendered valuation snapshots.
 * @param fiscalCard Optional account fiscal summary inserted before tabs.
 * @param readOnly Whether mutation controls should be hidden.
 * @returns Account detail tabs with locally updated data.
 */
export function AccountDetailContent({
  accountId,
  accountKind,
  currency,
  initialPositionShells,
  initialTransactions,
  initialValuationSnapshots,
  fiscalCard,
  readOnly = false,
}: AccountDetailContentProps) {
  const accountData = useAccountDetailLocalData({
    accountKind,
    initialPositionShells,
    initialTransactions,
    initialValuationSnapshots,
  });
  const annualPerformanceRows = calculatePortfolioAnnualPerformance(
    accountData.accountValuationTimeline,
    accountData.transactions,
    { scope: 'account' },
  );

  return (
    <>
      <AnnualPerformanceSection
        currency={currency}
        rows={annualPerformanceRows}
        scope="account"
      />
      {fiscalCard}
      <AccountDetailTabs
        accountKind={accountKind}
        positions={
          <PositionsSection
            accountId={accountId}
            accountKind={accountKind}
            accountValuationTimeline={accountData.accountValuationTimeline}
            currency={currency}
            latestPositionValuations={accountData.latestPositionValuations}
            positionMetrics={accountData.positionMetrics}
            positions={accountData.positions}
            readOnly={readOnly}
            transactions={accountData.transactions}
            valuationSnapshots={accountData.valuationSnapshots}
            onPositionCreated={accountData.handlePositionCreated}
            onPositionDeleted={accountData.handlePositionDeleted}
            onPositionUpdated={accountData.handlePositionUpdated}
            onTransactionCreated={accountData.handleTransactionCreated}
          />
        }
        transactions={
          <TransactionsSection
            accountId={accountId}
            accountKind={accountKind}
            positions={accountData.activePositions}
            readOnly={readOnly}
            transactions={accountData.transactions}
            onTransactionCreated={accountData.handleTransactionCreated}
            onTransactionDeleted={accountData.handleTransactionDeleted}
            onTransactionUpdated={accountData.handleTransactionUpdated}
          />
        }
        valuations={
          <ValuationHistorySection
            accountId={accountId}
            accountKind={accountKind}
            accountValuationTimeline={accountData.accountValuationTimeline}
            coveragePositions={accountData.positions}
            currency={currency}
            positions={accountData.activePositions}
            readOnly={readOnly}
            transactions={accountData.transactions}
            valuationSnapshots={accountData.valuationSnapshots}
            onPositionCreated={accountData.handlePositionCreated}
            onValuationDeleted={accountData.handleValuationDeleted}
            onValuationUpdated={accountData.handleValuationUpdated}
            onValuationsCreated={accountData.handleValuationsCreated}
          />
        }
      />
    </>
  );
}
