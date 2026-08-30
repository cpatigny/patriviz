'use client';

/**
 * @fileoverview Persistent account analysis charts and performance table.
 */

import {
  AnnualPerformanceSection,
  type AnnualPerformanceSectionRow,
} from '@/components/portfolio/annual-performance-section';
import { RealizedGainLossCard } from '@/components/portfolio/realized-gain-loss-card';
import { UnrealizedGainEvolutionChart } from '@/components/portfolio/unrealized-gain-evolution-chart';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import type { PortfolioInvestmentValueTimelinePoint } from '@/lib/portfolio/portfolio-performance';
import type { PortfolioRealizedGainLossSummary } from '@/lib/portfolio/portfolio-realized-gain-loss';
import { isSingleBalancePortfolioAccountKind } from '@/lib/portfolio/portfolio-account-behavior';
import type {
  PortfolioAccountKind,
  PortfolioAccountValuationTimelinePoint,
  PortfolioPositionHoldingSummary,
} from '@/lib/types/portfolio';

import { AccountPositionValuationChart } from './account-position-valuation-chart';
import { AccountValuationChart } from './account-valuation-chart';
import { useAccountDetailChartData } from '../_hooks/use-account-detail-chart-data';

export type AccountAnalysisSectionProps = {
  accountId: string;
  accountKind: PortfolioAccountKind;
  annualPerformanceRows: AnnualPerformanceSectionRow[];
  chartDataVersion?: string | undefined;
  currency: string;
  hasAnyValuationSnapshots: boolean;
  positions: PortfolioPositionHoldingSummary[];
  realizedGainLoss?: PortfolioRealizedGainLossSummary | null;
};

/**
 * Renders account analysis widgets in the persistent account overview.
 *
 * @param props Account timelines, positions, and display currency.
 * @returns Account analysis charts and annual performance table.
 */
export function AccountAnalysisSection({
  accountId,
  accountKind,
  annualPerformanceRows,
  chartDataVersion,
  currency,
  hasAnyValuationSnapshots,
  positions,
  realizedGainLoss = null,
}: AccountAnalysisSectionProps) {
  const {
    accountValuationTimeline,
    accountValuationTimelineError,
    accountValuationTimelineLoading,
    investmentValueTimeline,
    investmentValueTimelineError,
    investmentValueTimelineLoading,
  } = useAccountDetailChartData({
    accountId,
    chartDataVersion,
    hasAnyValuationSnapshots,
    initialAccountValuationTimeline: [],
  });
  const shouldShowAnalysis =
    annualPerformanceRows.length > 0 ||
    Boolean(realizedGainLoss) ||
    shouldShowAccountDetailCharts({
      accountKind,
      accountValuationTimeline,
      hasAnyValuationSnapshots,
      positions,
    }) ||
    investmentValueTimeline.length > 0;

  if (!shouldShowAnalysis) {
    return null;
  }

  return (
    <section
      aria-labelledby="account-analysis-heading"
      className="space-y-5 pt-1 sm:space-y-6"
    >
      <div className="space-y-1">
        <h2
          id="account-analysis-heading"
          className="text-lg font-semibold tracking-tight text-foreground"
        >
          Analyse du compte
        </h2>
        <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
          Graphiques et indicateurs calculés à partir des opérations et
          valorisations disponibles.
        </p>
      </div>
      <AccountDetailChartsSection
        accountKind={accountKind}
        accountValuationTimeline={accountValuationTimeline}
        accountValuationTimelineError={accountValuationTimelineError}
        accountValuationTimelineLoading={accountValuationTimelineLoading}
        currency={currency}
        hasAnyValuationSnapshots={hasAnyValuationSnapshots}
        investmentValueTimelineError={investmentValueTimelineError}
        investmentValueTimelineLoading={investmentValueTimelineLoading}
        investmentValueTimeline={investmentValueTimeline}
        positions={positions}
        realizedGainLoss={realizedGainLoss}
      />
      <AccountAnnualPerformanceSlot
        currency={currency}
        rows={annualPerformanceRows}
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
  investmentValueTimelineError,
  investmentValueTimelineLoading,
  investmentValueTimeline,
  positions,
  realizedGainLoss,
}: {
  accountKind: PortfolioAccountKind;
  accountValuationTimeline: PortfolioAccountValuationTimelinePoint[];
  accountValuationTimelineError: string | null;
  accountValuationTimelineLoading: boolean;
  currency: string;
  hasAnyValuationSnapshots: boolean;
  investmentValueTimelineError: string | null;
  investmentValueTimelineLoading: boolean;
  investmentValueTimeline: PortfolioInvestmentValueTimelinePoint[];
  positions: PortfolioPositionHoldingSummary[];
  realizedGainLoss: PortfolioRealizedGainLossSummary | null;
}) {
  const { shouldShowAccountValuationChart, shouldShowPositionValuationChart } =
    getAccountDetailChartsVisibility({
      accountKind,
      accountValuationTimeline,
      hasAnyValuationSnapshots,
      positions,
    });

  const hasChartContent =
    shouldShowAccountValuationChart ||
    shouldShowPositionValuationChart ||
    investmentValueTimeline.length > 0;
  const realizedGainLossCard = realizedGainLoss ? (
    <RealizedGainLossCard
      currency={currency}
      summary={realizedGainLoss}
      title="Plus-values réalisées sur ventes"
    />
  ) : null;

  if (!hasChartContent && !realizedGainLossCard) {
    return null;
  }

  if (!hasChartContent) {
    return realizedGainLossCard;
  }

  return (
    <div
      className={
        realizedGainLoss
          ? 'grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(17rem,0.8fr)]'
          : 'space-y-4'
      }
    >
      <div className="space-y-4">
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
          timelineError={investmentValueTimelineError}
          timelineLoading={investmentValueTimelineLoading}
          timeline={investmentValueTimeline}
        />
      </div>
      {realizedGainLossCard}
    </div>
  );
}

function shouldShowAccountDetailCharts(input: {
  accountKind: PortfolioAccountKind;
  accountValuationTimeline: PortfolioAccountValuationTimelinePoint[];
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
  hasAnyValuationSnapshots,
  positions,
}: {
  accountKind: PortfolioAccountKind;
  accountValuationTimeline: PortfolioAccountValuationTimelinePoint[];
  hasAnyValuationSnapshots: boolean;
  positions: PortfolioPositionHoldingSummary[];
}) {
  const singleBalance = isSingleBalancePortfolioAccountKind(accountKind);
  const hasValuationData =
    hasAnyValuationSnapshots || accountValuationTimeline.length > 0;

  return {
    shouldShowAccountValuationChart: hasValuationData,
    shouldShowPositionValuationChart:
      !singleBalance && positions.length > 0 && hasValuationData,
  };
}

function AccountInvestmentValueChartSlot({
  currency,
  timelineError,
  timelineLoading,
  timeline,
}: {
  currency: string;
  timelineError: string | null;
  timelineLoading: boolean;
  timeline: PortfolioInvestmentValueTimelinePoint[];
}) {
  if (timeline.length === 0 && !timelineLoading && !timelineError) {
    return null;
  }

  return (
    <UnrealizedGainEvolutionChart
      currency={currency}
      scope="account"
      timeline={timeline}
      timelineError={timelineError}
      timelineLoading={timelineLoading}
    />
  );
}

export function AccountAnalysisSectionSkeleton() {
  return (
    <section className="space-y-4 pt-2">
      <div className="space-y-2">
        <div className="h-6 w-44 rounded-full bg-muted" />
        <div className="h-4 w-full max-w-xl rounded-full bg-muted" />
      </div>
      <Card className="px-6 py-6">
        <div className="space-y-2">
          <CardLabel>Performance</CardLabel>
          <CardTitle size="lg">Analyse en cours</CardTitle>
          <CardDescription>
            Les graphiques et indicateurs de performance se chargent.
          </CardDescription>
        </div>
      </Card>
    </section>
  );
}
