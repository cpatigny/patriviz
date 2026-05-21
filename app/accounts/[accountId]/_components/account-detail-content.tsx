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
import { UnrealizedGainEvolutionChart } from '@/components/portfolio/unrealized-gain-evolution-chart';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { Skeleton } from '@/components/ui/skeleton';
import { isSingleBalancePortfolioAccountKind } from '@/lib/portfolio/portfolio-account-behavior';
import { getPortfolioPositionCapabilities } from '@/lib/portfolio/portfolio-position-capabilities';
import type { PortfolioInvestmentValueTimelinePoint } from '@/lib/portfolio/portfolio-performance';
import type { PortfolioPositionMetricsSummary } from '@/lib/portfolio/portfolio-position-metrics';

import { AccountDetailTabs } from './account-detail-tabs';
import { AccountOnboardingCard } from './account-onboarding-card';
import { AccountPositionValuationChart } from './account-position-valuation-chart';
import { AccountValuationChart } from './account-valuation-chart';
import type {
  AccountHistoryFilterOption,
  AccountHistoryFilterState,
} from './account-history-query';
import { PositionsSection } from './positions-section';
import { TransactionsSection } from './transactions-section';
import { ValuationHistorySection } from './valuations-section';
import {
  loadAccountInvestmentValueChartDataAction,
  loadAccountValuationChartDataAction,
  type AccountInvestmentValueChartDataActionResult,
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
  showOnboarding?: boolean | undefined;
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
  showOnboarding = true,
}: AccountDetailContentProps) {
  const [createdPositions, setCreatedPositions] = useState<
    PortfolioPositionHoldingSummary[]
  >([]);
  const [positionOverrides, setPositionOverrides] = useState<
    PortfolioPositionHoldingSummary[]
  >([]);
  const [deletedPositionIds, setDeletedPositionIds] = useState<string[]>([]);
  const [loadedChartDataResult, setLoadedChartDataResult] =
    useState<AccountValuationChartDataActionResult | null>(null);
  const [loadedInvestmentValueDataResult, setLoadedInvestmentValueDataResult] =
    useState<AccountInvestmentValueChartDataActionResult | null>(null);

  useEffect(() => {
    if (
      !hasAnyValuationSnapshots ||
      initialAccountValuationTimeline.length > 0
    ) {
      return;
    }

    let isMounted = true;

    void loadAccountValuationChartDataAction(accountId).then((result) => {
      if (isMounted) {
        setLoadedChartDataResult(result);
      }
    });

    return () => {
      isMounted = false;
    };
  }, [
    accountId,
    hasAnyValuationSnapshots,
    initialAccountValuationTimeline.length,
  ]);

  useEffect(() => {
    if (!hasAnyValuationSnapshots) {
      return;
    }

    let isMounted = true;

    void loadAccountInvestmentValueChartDataAction(accountId).then((result) => {
      if (isMounted) {
        setLoadedInvestmentValueDataResult(result);
      }
    });

    return () => {
      isMounted = false;
    };
  }, [accountId, hasAnyValuationSnapshots]);

  const chartDataResult = getAccountValuationChartDataResult(
    initialAccountValuationTimeline,
    loadedChartDataResult,
  );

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
  const chartData = getSuccessfulAccountChartData(chartDataResult);
  const accountValuationTimeline = chartData?.accountValuationTimeline ?? [];
  const accountValuationTimelineError =
    getAccountValuationTimelineError(chartDataResult);
  const accountValuationTimelineLoading =
    hasAnyValuationSnapshots && chartDataResult === null;
  const investmentValueTimeline = getInvestmentValueTimeline(
    loadedInvestmentValueDataResult,
  );
  const investmentValueTimelineError = getInvestmentValueTimelineError(
    loadedInvestmentValueDataResult,
  );
  const investmentValueTimelineLoading =
    hasAnyValuationSnapshots && loadedInvestmentValueDataResult === null;

  return (
    <>
      {showOnboarding ? (
        <AccountOnboardingCard
          accountId={accountId}
          accountKind={accountKind}
          hasAnyValuationSnapshots={hasAnyValuationSnapshots}
          positions={activePositions}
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
        />
      ) : null}
      <AccountDetailTabs
        key="account-detail-tabs"
        accountKind={accountKind}
        positions={
          <PositionsSection
            accountId={accountId}
            accountKind={accountKind}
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
      <AccountAnalysisSection
        accountKind={accountKind}
        accountValuationTimeline={accountValuationTimeline}
        accountValuationTimelineError={accountValuationTimelineError}
        accountValuationTimelineLoading={accountValuationTimelineLoading}
        annualPerformanceRows={annualPerformanceRows}
        currency={currency}
        hasAnyValuationSnapshots={hasAnyValuationSnapshots}
        investmentValueTimeline={investmentValueTimeline}
        investmentValueTimelineError={investmentValueTimelineError}
        investmentValueTimelineLoading={investmentValueTimelineLoading}
        positions={activePositions}
      />
    </>
  );
}

function AccountAnalysisSection({
  accountKind,
  accountValuationTimeline,
  accountValuationTimelineError,
  accountValuationTimelineLoading,
  annualPerformanceRows,
  currency,
  hasAnyValuationSnapshots,
  investmentValueTimeline,
  investmentValueTimelineError,
  investmentValueTimelineLoading,
  positions,
}: {
  accountKind: PortfolioAccountKind;
  accountValuationTimeline: PortfolioAccountValuationTimelinePoint[];
  accountValuationTimelineError: string | null;
  accountValuationTimelineLoading: boolean;
  annualPerformanceRows: AnnualPerformanceSectionRow[];
  currency: string;
  hasAnyValuationSnapshots: boolean;
  investmentValueTimeline: PortfolioInvestmentValueTimelinePoint[];
  investmentValueTimelineError: string | null;
  investmentValueTimelineLoading: boolean;
  positions: PortfolioPositionHoldingSummary[];
}) {
  const shouldShowAnalysis =
    annualPerformanceRows.length > 0 ||
    shouldShowAccountDetailCharts({
      accountKind,
      accountValuationTimeline,
      accountValuationTimelineError,
      hasAnyValuationSnapshots,
      positions,
    });

  if (!shouldShowAnalysis) {
    return null;
  }

  return (
    <section className="space-y-4 pt-2">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold tracking-tight text-white">
          Analyse du compte
        </h2>
        <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
          Graphiques et indicateurs calculés à partir des opérations et
          valorisations disponibles.
        </p>
      </div>
      <AccountAnnualPerformanceSlot
        currency={currency}
        rows={annualPerformanceRows}
      />
      <AccountDetailChartsSection
        accountKind={accountKind}
        accountValuationTimeline={accountValuationTimeline}
        accountValuationTimelineError={accountValuationTimelineError}
        accountValuationTimelineLoading={accountValuationTimelineLoading}
        currency={currency}
        hasAnyValuationSnapshots={hasAnyValuationSnapshots}
        investmentValueTimeline={investmentValueTimeline}
        investmentValueTimelineError={investmentValueTimelineError}
        investmentValueTimelineLoading={investmentValueTimelineLoading}
        positions={positions}
      />
    </section>
  );
}

function AccountAnnualPerformanceSlot({
  currency,
  rows,
}: {
  currency: string;
  rows: readonly AnnualPerformanceSectionRow[];
}) {
  if (rows.length === 0) {
    return null;
  }

  return (
    <AnnualPerformanceSection
      key="annual-performance"
      currency={currency}
      rows={rows}
      scope="account"
    />
  );
}

function getSuccessfulAccountChartData(
  chartDataResult: AccountValuationChartDataActionResult | null,
) {
  if (chartDataResult?.status !== 'success') {
    return null;
  }

  return chartDataResult.data;
}

function getAccountValuationTimelineError(
  chartDataResult: AccountValuationChartDataActionResult | null,
) {
  if (chartDataResult?.status !== 'error') {
    return null;
  }

  return chartDataResult.message;
}

function getInvestmentValueTimeline(
  chartDataResult: AccountInvestmentValueChartDataActionResult | null,
) {
  if (chartDataResult?.status !== 'success') {
    return [];
  }

  return chartDataResult.data.investmentValueTimeline;
}

function getInvestmentValueTimelineError(
  chartDataResult: AccountInvestmentValueChartDataActionResult | null,
) {
  if (chartDataResult?.status !== 'error') {
    return null;
  }

  return chartDataResult.message;
}

function AccountDetailChartsSection({
  accountKind,
  accountValuationTimeline,
  accountValuationTimelineError,
  accountValuationTimelineLoading,
  currency,
  hasAnyValuationSnapshots,
  investmentValueTimeline,
  investmentValueTimelineError,
  investmentValueTimelineLoading,
  positions,
}: {
  accountKind: PortfolioAccountKind;
  accountValuationTimeline: PortfolioAccountValuationTimelinePoint[];
  accountValuationTimelineError: string | null;
  accountValuationTimelineLoading: boolean;
  currency: string;
  hasAnyValuationSnapshots: boolean;
  investmentValueTimeline: PortfolioInvestmentValueTimelinePoint[];
  investmentValueTimelineError: string | null;
  investmentValueTimelineLoading: boolean;
  positions: PortfolioPositionHoldingSummary[];
}) {
  const { shouldShowAccountValuationChart, shouldShowPositionValuationChart } =
    getAccountDetailChartsVisibility({
      accountKind,
      accountValuationTimeline,
      accountValuationTimelineError,
      hasAnyValuationSnapshots,
      positions,
    });

  if (!shouldShowAccountValuationChart && !shouldShowPositionValuationChart) {
    return null;
  }

  return (
    <div className="space-y-6">
      {shouldShowAccountValuationChart ? (
        <AccountValuationChart
          accountKind={accountKind}
          currency={currency}
          timeline={accountValuationTimeline}
          timelineError={accountValuationTimelineError}
          timelineLoading={accountValuationTimelineLoading}
        />
      ) : null}
      {shouldShowPositionValuationChart ? (
        <AccountPositionValuationChart
          accountKind={accountKind}
          currency={currency}
          positionIds={positions.map((position) => position.id)}
          timeline={accountValuationTimeline}
          timelineError={accountValuationTimelineError}
          timelineLoading={accountValuationTimelineLoading}
        />
      ) : null}
      <AccountInvestmentValueChartSlot
        currency={currency}
        error={investmentValueTimelineError}
        loading={investmentValueTimelineLoading}
        timeline={investmentValueTimeline}
      />
    </div>
  );
}

function shouldShowAccountDetailCharts(input: {
  accountKind: PortfolioAccountKind;
  accountValuationTimeline: PortfolioAccountValuationTimelinePoint[];
  accountValuationTimelineError: string | null;
  hasAnyValuationSnapshots: boolean;
  positions: PortfolioPositionHoldingSummary[];
}) {
  const visibility = getAccountDetailChartsVisibility(input);

  return (
    visibility.shouldShowAccountValuationChart ||
    visibility.shouldShowPositionValuationChart
  );
}

function getAccountDetailChartsVisibility({
  accountKind,
  accountValuationTimeline,
  accountValuationTimelineError,
  hasAnyValuationSnapshots,
  positions,
}: {
  accountKind: PortfolioAccountKind;
  accountValuationTimeline: PortfolioAccountValuationTimelinePoint[];
  accountValuationTimelineError: string | null;
  hasAnyValuationSnapshots: boolean;
  positions: PortfolioPositionHoldingSummary[];
}) {
  const singleBalance = isSingleBalancePortfolioAccountKind(accountKind);
  const hasValuationData =
    hasAnyValuationSnapshots || accountValuationTimeline.length > 0;

  return {
    shouldShowAccountValuationChart: hasValuationData,
    shouldShowPositionValuationChart:
      !singleBalance &&
      positions.length > 0 &&
      (hasValuationData || accountValuationTimelineError !== null),
  };
}

function AccountInvestmentValueChartSlot({
  currency,
  error,
  loading,
  timeline,
}: {
  currency: string;
  error: string | null;
  loading: boolean;
  timeline: PortfolioInvestmentValueTimelinePoint[];
}) {
  if (loading) {
    return <AccountInvestmentValueChartLoadingState />;
  }

  if (error) {
    return <AccountInvestmentValueChartErrorState message={error} />;
  }

  if (timeline.length === 0) {
    return null;
  }

  return (
    <UnrealizedGainEvolutionChart
      currency={currency}
      scope="account"
      timeline={timeline}
    />
  );
}

function AccountInvestmentValueChartLoadingState() {
  return (
    <Card className="px-5 py-5 sm:px-6">
      <div className="space-y-5">
        <div className="space-y-3">
          <CardLabel size="md">Évolution des plus-values</CardLabel>
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-4 w-full max-w-md" />
        </div>
        <Skeleton className="h-[17.5rem] w-full rounded-xl" />
      </div>
    </Card>
  );
}

function AccountInvestmentValueChartErrorState({
  message,
}: {
  message: string;
}) {
  return (
    <Card className="px-6 py-6">
      <div className="space-y-2">
        <CardLabel>Évolution des plus-values</CardLabel>
        <CardTitle size="lg">Données indisponibles</CardTitle>
        <CardDescription>{message}</CardDescription>
      </div>
    </Card>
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
    hasHoldingHistory: false,
    hasLinkedHistory: false,
    holdingMetric: capabilities.holdingMetric,
    holdingValue:
      capabilities.holdingMetric === 'AMOUNT' ? '0.00' : '0.00000000',
    isArchived: position.isArchived ?? false,
  };
}

function getAccountValuationChartDataResult(
  initialAccountValuationTimeline: readonly PortfolioAccountValuationTimelinePoint[],
  loadedChartDataResult: AccountValuationChartDataActionResult | null,
): AccountValuationChartDataActionResult | null {
  if (initialAccountValuationTimeline.length === 0) {
    return loadedChartDataResult;
  }

  return {
    data: {
      accountValuationTimeline: [...initialAccountValuationTimeline],
    },
    status: 'success',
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
