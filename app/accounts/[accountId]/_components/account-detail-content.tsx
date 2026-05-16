'use client';

/**
 * @fileoverview Client-side account detail content state for immediate local
 * updates after portfolio mutations.
 */

import type { ReactNode } from 'react';
import type {
  PortfolioAccountKind,
  PortfolioPerAnnuityType,
  PortfolioPerContributionDeductibility,
  PortfolioPositionSummary,
  PortfolioTaxExitMode,
  PortfolioTaxLotSummary,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';
import { AnnualPerformanceSection } from '@/components/portfolio/annual-performance-section';
import { calculatePortfolioAnnualPerformance } from '@/lib/portfolio/portfolio-annual-performance';
import type { PortfolioTaxProfile } from '@/lib/portfolio/tax/estimates/portfolio-tax-estimates';

import { AccountDetailTabs } from './account-detail-tabs';
import type { AccountHistoryFilterState } from './account-history-query';
import { PositionsSection } from './positions-section';
import { TransactionsSection } from './transactions-section';
import { useAccountDetailLocalData } from '../_hooks/use-account-detail-local-data';
import { ValuationHistorySection } from './valuations-section';

type AccountDetailContentProps = {
  accountId: string;
  accountKind: PortfolioAccountKind;
  accountName?: string | undefined;
  currency: string;
  estimatedAt?: Date | undefined;
  initialPositionShells: PortfolioPositionSummary[];
  initialTransactions: PortfolioTransactionSummary[];
  initialValuationSnapshots: PortfolioValuationSnapshotSummary[];
  transactionHistory?: AccountDetailTransactionHistoryPage | undefined;
  valuationHistory?: AccountDetailValuationHistoryPage | undefined;
  fiscalCard?: ReactNode;
  openedAt?: Date | undefined;
  perAnnuityStartAge?: number | null | undefined;
  perAnnuityType?: PortfolioPerAnnuityType | null | undefined;
  perContributionDeductibility?:
    | PortfolioPerContributionDeductibility
    | null
    | undefined;
  perDeductedContributionShareBps?: number | null | undefined;
  readOnly?: boolean;
  taxExitMode?: PortfolioTaxExitMode | null | undefined;
  taxLots?: readonly PortfolioTaxLotSummary[] | undefined;
  taxProfile?: PortfolioTaxProfile | undefined;
};

type AccountDetailTransactionHistoryPage = {
  currentPage: number;
  filters: AccountHistoryFilterState;
  pageCount: number;
  totalCount: number;
  transactions: PortfolioTransactionSummary[];
};

type AccountDetailValuationHistoryPage = {
  currentPage: number;
  filters: AccountHistoryFilterState;
  pageCount: number;
  totalCount: number;
  valuationSnapshots: PortfolioValuationSnapshotSummary[];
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
  accountName,
  currency,
  estimatedAt,
  initialPositionShells,
  initialTransactions,
  initialValuationSnapshots,
  transactionHistory,
  valuationHistory,
  fiscalCard,
  openedAt,
  perAnnuityStartAge,
  perAnnuityType,
  perContributionDeductibility,
  perDeductedContributionShareBps,
  readOnly = false,
  taxExitMode,
  taxLots,
  taxProfile,
}: AccountDetailContentProps) {
  const accountData = useAccountDetailLocalData({
    accountId,
    accountKind,
    accountName,
    estimatedAt,
    initialPositionShells,
    initialTransactions,
    initialValuationSnapshots,
    openedAt,
    perAnnuityStartAge,
    perAnnuityType,
    perContributionDeductibility,
    perDeductedContributionShareBps,
    taxExitMode,
    taxLots,
    taxProfile,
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
            serverHistory={transactionHistory}
            transactionFilterSource={accountData.transactions}
            transactions={
              transactionHistory?.transactions ?? accountData.transactions
            }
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
            serverHistory={valuationHistory}
            valuationFilterSource={accountData.valuationSnapshots}
            valuationSnapshots={
              valuationHistory?.valuationSnapshots ??
              accountData.valuationSnapshots
            }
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
