'use server';

/**
 * @fileoverview Server actions for lazy-loaded position/support analysis data.
 */

import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import {
  calculatePortfolioPositionAnnualPerformance,
  type PortfolioAnnualPerformanceSummary,
} from '@/lib/portfolio/portfolio-annual-performance';
import { findPrismaPortfolioPositionByIdForProfileAndAccount } from '@/lib/portfolio/portfolio-position-repository';
import { listPrismaPortfolioTransactionsByPositionIdForProfileAndAccount } from '@/lib/portfolio/portfolio-transaction-repository';
import { listPrismaPortfolioValuationSnapshotsByPositionIdForProfileAndAccount } from '@/lib/portfolio/portfolio-valuation-repository';
import type {
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';

export type PortfolioPositionAnalysisActionResult =
  | {
      message: string;
      status: 'error';
    }
  | {
      rows: PortfolioPositionAnalysisAnnualPerformanceRow[];
      status: 'success';
      transactions: PortfolioTransactionSummary[];
      valuationSnapshots: PortfolioValuationSnapshotSummary[];
    };

type PortfolioPositionAnalysisAnnualPerformanceRow = Omit<
  PortfolioAnnualPerformanceSummary,
  'endValue' | 'gainLossAmount' | 'netContributionsAmount' | 'startValue'
> & {
  endValue: string | null;
  gainLossAmount: string | null;
  netContributionsAmount: string;
  startValue: string | null;
};

const POSITION_ANALYSIS_NOT_FOUND_MESSAGE =
  "Cette position est introuvable ou n'est plus accessible.";

/**
 * Loads the heavy analysis history for one active position on demand.
 *
 * @param input Account and position identifiers selected by the UI.
 * @returns Annual rows plus source history needed by the dialog charts.
 */
export async function loadPortfolioPositionAnalysisAction(input: {
  accountId: string;
  positionId: string;
}): Promise<PortfolioPositionAnalysisActionResult> {
  if (!input.accountId.trim() || !input.positionId.trim()) {
    return {
      message: POSITION_ANALYSIS_NOT_FOUND_MESSAGE,
      status: 'error',
    };
  }

  const currentProfile = await requireCurrentProfile();
  const position = await findPrismaPortfolioPositionByIdForProfileAndAccount(
    currentProfile.profile.id,
    input.accountId,
    input.positionId,
  );

  if (!position) {
    return {
      message: POSITION_ANALYSIS_NOT_FOUND_MESSAGE,
      status: 'error',
    };
  }

  const [transactions, valuationSnapshots] = await Promise.all([
    listPrismaPortfolioTransactionsByPositionIdForProfileAndAccount({
      accountId: input.accountId,
      positionId: input.positionId,
      profileId: currentProfile.profile.id,
    }),
    listPrismaPortfolioValuationSnapshotsByPositionIdForProfileAndAccount({
      accountId: input.accountId,
      positionId: input.positionId,
      profileId: currentProfile.profile.id,
    }),
  ]);

  return {
    rows: calculatePortfolioPositionAnnualPerformance(
      input.positionId,
      valuationSnapshots,
      transactions,
    ).map(serializeAnnualPerformanceRow),
    status: 'success',
    transactions,
    valuationSnapshots,
  };
}

function serializeAnnualPerformanceRow(
  row: PortfolioAnnualPerformanceSummary,
): PortfolioPositionAnalysisAnnualPerformanceRow {
  return {
    ...row,
    endValue: row.endValue?.toString() ?? null,
    gainLossAmount: row.gainLossAmount?.toString() ?? null,
    netContributionsAmount: row.netContributionsAmount.toString(),
    startValue: row.startValue?.toString() ?? null,
  };
}
