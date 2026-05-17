'use client';

/**
 * @fileoverview Client-side account detail content state for immediate local
 * table controls and mutation dialogs.
 */

import { useEffect, useMemo, useState } from 'react';
import type {
  PortfolioAccountKind,
  PortfolioAccountValuationTimelinePoint,
  PortfolioPositionHoldingSummary,
  PortfolioPositionLatestValuationSummary,
  PortfolioPositionSummary,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';
import {
  AnnualPerformanceSection,
  type AnnualPerformanceSectionRow,
} from '@/components/portfolio/annual-performance-section';
import { getPortfolioPositionCapabilities } from '@/lib/portfolio/portfolio-position-capabilities';
import type { PortfolioPositionMetricsSummary } from '@/lib/portfolio/portfolio-position-metrics';

import { AccountDetailTabs } from './account-detail-tabs';
import type {
  AccountHistoryFilterOption,
  AccountHistoryFilterState,
} from './account-history-query';
import { PositionsSection } from './positions-section';
import { TransactionsSection } from './transactions-section';
import { ValuationHistorySection } from './valuations-section';
import {
  loadAccountValuationChartDataAction,
  type AccountValuationChartDataActionResult,
} from '../_actions/account-chart-actions';

type AccountDetailContentProps = {
  accountId: string;
  accountKind: PortfolioAccountKind;
  annualPerformanceRows: AnnualPerformanceSectionRow[];
  currency: string;
  hasAnyTransactions: boolean;
  hasAnyValuationSnapshots: boolean;
  initialAccountValuationTimeline: PortfolioAccountValuationTimelinePoint[];
  latestPositionValuations: PortfolioPositionLatestValuationSummary[];
  positionMetrics: PortfolioPositionMetricsSummary[];
  positions: PortfolioPositionHoldingSummary[];
  transactionKindOptions: AccountHistoryFilterOption[];
  transactionHistory?: AccountDetailTransactionHistoryPage | undefined;
  valuationCoverageByDate:
    | Record<string, PortfolioPositionHoldingSummary[]>
    | undefined;
  valuationHistory?: AccountDetailValuationHistoryPage | undefined;
  valuationPositionOptions: AccountHistoryFilterOption[];
  readOnly?: boolean;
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
 * Renders account-detail tabs from server-derived summaries and paginated
 * history rows.
 *
 * @param accountId Account identifier used by child mutation controls.
 * @param accountKind Account kind used for position and transaction display.
 * @param currency Account currency code.
 * @param readOnly Whether mutation controls should be hidden.
 * @returns Account detail tabs with locally updated data.
 */
export function AccountDetailContent({
  accountId,
  accountKind,
  annualPerformanceRows,
  currency,
  hasAnyTransactions,
  hasAnyValuationSnapshots,
  initialAccountValuationTimeline,
  latestPositionValuations,
  positionMetrics,
  positions,
  transactionKindOptions,
  transactionHistory,
  valuationCoverageByDate,
  valuationHistory,
  valuationPositionOptions,
  readOnly = false,
}: AccountDetailContentProps) {
  const [createdPositions, setCreatedPositions] = useState<
    PortfolioPositionHoldingSummary[]
  >([]);
  const [positionOverrides, setPositionOverrides] = useState<
    PortfolioPositionHoldingSummary[]
  >([]);
  const [deletedPositionIds, setDeletedPositionIds] = useState<string[]>([]);
  const [chartDataResult, setChartDataResult] =
    useState<AccountValuationChartDataActionResult | null>(() => ({
      data: {
        accountValuationTimeline: initialAccountValuationTimeline,
      },
      status: 'success',
    }));

  useEffect(() => {
    if (initialAccountValuationTimeline.length > 0) {
      return;
    }

    let isMounted = true;

    void loadAccountValuationChartDataAction(accountId).then((result) => {
      if (isMounted) {
        setChartDataResult(result);
      }
    });

    return () => {
      isMounted = false;
    };
  }, [accountId, initialAccountValuationTimeline.length]);

  const localPositions = useMemo(() => {
    const overridesById = new Map(
      positionOverrides.map((position) => [position.id, position]),
    );
    const deletedIds = new Set(deletedPositionIds);
    const serverPositions = positions
      .filter((position) => !deletedIds.has(position.id))
      .map((position) => overridesById.get(position.id) ?? position);
    const serverPositionIds = new Set(
      serverPositions.map((position) => position.id),
    );
    const localCreatedPositions = createdPositions.filter(
      (createdPosition) =>
        !deletedIds.has(createdPosition.id) &&
        !serverPositionIds.has(createdPosition.id) &&
        !overridesById.has(createdPosition.id),
    );

    return [...serverPositions, ...localCreatedPositions];
  }, [createdPositions, deletedPositionIds, positionOverrides, positions]);

  const activePositions = localPositions.filter(
    (position) => !position.isArchived,
  );
  const latestPositionValuationsById = new Map(
    latestPositionValuations.map((valuation) => [
      valuation.portfolioPositionId,
      valuation,
    ]),
  );
  const positionMetricsById = new Map(
    positionMetrics.map((metrics) => [metrics.portfolioPositionId, metrics]),
  );
  const accountValuationTimeline =
    chartDataResult?.status === 'success'
      ? chartDataResult.data.accountValuationTimeline
      : [];
  const accountValuationTimelineError =
    chartDataResult?.status === 'error' ? chartDataResult.message : null;
  const accountValuationTimelineLoading = chartDataResult === null;

  return (
    <>
      <AnnualPerformanceSection
        key="annual-performance"
        currency={currency}
        rows={annualPerformanceRows}
        scope="account"
      />
      <AccountDetailTabs
        key="account-detail-tabs"
        accountKind={accountKind}
        positions={
          <PositionsSection
            accountId={accountId}
            accountKind={accountKind}
            accountValuationTimeline={accountValuationTimeline}
            accountValuationTimelineError={accountValuationTimelineError}
            accountValuationTimelineLoading={accountValuationTimelineLoading}
            currency={currency}
            latestPositionValuations={latestPositionValuationsById}
            positionMetrics={positionMetricsById}
            positions={localPositions}
            readOnly={readOnly}
            onPositionCreated={(position) =>
              setCreatedPositions((currentPositions) =>
                currentPositions.some(
                  (currentPosition) => currentPosition.id === position.id,
                )
                  ? currentPositions
                  : [
                      ...currentPositions,
                      createLocalHoldingPosition(position, accountKind),
                    ],
              )
            }
            onPositionDeleted={(positionId) => {
              setDeletedPositionIds((currentIds) =>
                currentIds.includes(positionId)
                  ? currentIds
                  : [...currentIds, positionId],
              );
              setCreatedPositions((currentPositions) =>
                currentPositions.filter(
                  (position) => position.id !== positionId,
                ),
              );
              setPositionOverrides((currentPositions) =>
                currentPositions.filter(
                  (position) => position.id !== positionId,
                ),
              );
            }}
            onPositionUpdated={(position) =>
              setPositionOverrides((currentPositions) =>
                upsertLocalPositionOverride({
                  accountKind,
                  createdPositions,
                  currentPositions,
                  position,
                  serverPositions: positions,
                }),
              )
            }
          />
        }
        transactions={
          <TransactionsSection
            accountId={accountId}
            accountKind={accountKind}
            hasAnyTransactions={hasAnyTransactions}
            positions={activePositions}
            readOnly={readOnly}
            serverHistory={transactionHistory}
            transactionKindOptions={transactionKindOptions}
            transactions={transactionHistory?.transactions ?? []}
          />
        }
        valuations={
          <ValuationHistorySection
            accountId={accountId}
            accountKind={accountKind}
            accountValuationTimeline={accountValuationTimeline}
            accountValuationTimelineError={accountValuationTimelineError}
            accountValuationTimelineLoading={accountValuationTimelineLoading}
            coveragePositions={localPositions}
            currency={currency}
            hasAnyValuationSnapshots={hasAnyValuationSnapshots}
            positions={activePositions}
            readOnly={readOnly}
            serverHistory={valuationHistory}
            valuationCoverageByDate={valuationCoverageByDate}
            valuationPositionOptions={valuationPositionOptions}
            valuationSnapshots={valuationHistory?.valuationSnapshots ?? []}
          />
        }
      />
    </>
  );
}

/**
 * Builds the zero-history holding shape needed for a newly created position
 * before the next server payload is loaded.
 */
function createLocalHoldingPosition(
  position: PortfolioPositionSummary,
  accountKind: PortfolioAccountKind,
): PortfolioPositionHoldingSummary {
  const capabilities = getPortfolioPositionCapabilities(
    accountKind,
    position.assetType,
  );

  return {
    ...position,
    hasLinkedHistory: false,
    holdingMetric: capabilities.holdingMetric,
    holdingValue:
      capabilities.holdingMetric === 'AMOUNT' ? '0.00' : '0.00000000',
    isArchived: position.isArchived ?? false,
  };
}

function upsertLocalPositionOverride({
  accountKind,
  createdPositions,
  currentPositions,
  position,
  serverPositions,
}: {
  accountKind: PortfolioAccountKind;
  createdPositions: readonly PortfolioPositionHoldingSummary[];
  currentPositions: readonly PortfolioPositionHoldingSummary[];
  position: PortfolioPositionSummary;
  serverPositions: readonly PortfolioPositionHoldingSummary[];
}) {
  const previousPosition =
    currentPositions.find((candidate) => candidate.id === position.id) ??
    createdPositions.find((candidate) => candidate.id === position.id) ??
    serverPositions.find((candidate) => candidate.id === position.id);
  const nextPosition = previousPosition
    ? mergePositionSummaryIntoHolding(previousPosition, position)
    : createLocalHoldingPosition(position, accountKind);
  const otherPositions = currentPositions.filter(
    (candidate) => candidate.id !== position.id,
  );

  return [...otherPositions, nextPosition];
}

function mergePositionSummaryIntoHolding(
  holding: PortfolioPositionHoldingSummary,
  position: PortfolioPositionSummary,
): PortfolioPositionHoldingSummary {
  return {
    ...holding,
    ...position,
    isArchived: position.isArchived ?? holding.isArchived ?? false,
  };
}
