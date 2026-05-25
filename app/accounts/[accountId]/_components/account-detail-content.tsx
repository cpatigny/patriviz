'use client';

/**
 * @fileoverview Client-side account detail content state for immediate local
 * table controls and mutation dialogs.
 */

import type {
  PortfolioAccountKind,
  PortfolioAccountValuationTimelinePoint,
  PortfolioPositionHoldingSummary,
  PortfolioPositionLatestValuationSummary,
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
import { useAccountDetailChartData } from '../_hooks/use-account-detail-chart-data';
import { useAccountDetailLocalPositions } from '../_hooks/use-account-detail-local-positions';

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
  const {
    activePositions,
    addLocalPosition,
    localPositions,
    removeLocalPosition,
    updateLocalPosition,
  } = useAccountDetailLocalPositions({
    accountKind,
    serverPositions: positions,
  });
  const latestPositionValuationsById = new Map(
    latestPositionValuations.map((valuation) => [
      valuation.portfolioPositionId,
      valuation,
    ]),
  );
  const positionMetricsById = new Map(
    positionMetrics.map((metrics) => [metrics.portfolioPositionId, metrics]),
  );
  const {
    accountValuationTimeline,
    accountValuationTimelineError,
    accountValuationTimelineLoading,
    investmentValueTimeline,
    investmentValueTimelineError,
    investmentValueTimelineLoading,
  } = useAccountDetailChartData({
    accountId,
    hasAnyValuationSnapshots,
    initialAccountValuationTimeline,
  });

  return (
    <>
      {showOnboarding ? (
        <AccountOnboardingCard
          accountId={accountId}
          accountKind={accountKind}
          hasAnyValuationSnapshots={hasAnyValuationSnapshots}
          positions={activePositions}
          readOnly={readOnly}
          onPositionCreated={addLocalPosition}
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
            onPositionCreated={addLocalPosition}
            onPositionDeleted={removeLocalPosition}
            onPositionUpdated={updateLocalPosition}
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
