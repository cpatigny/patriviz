'use client';

/**
 * @fileoverview Below-the-fold account analysis charts and performance table.
 */

import {
  AnnualPerformanceSection,
  type AnnualPerformanceSectionRow,
} from '@/components/portfolio/annual-performance-section';
import { UnrealizedGainEvolutionChart } from '@/components/portfolio/unrealized-gain-evolution-chart';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import type { PortfolioInvestmentValueTimelinePoint } from '@/lib/portfolio/portfolio-performance';
import { isSingleBalancePortfolioAccountKind } from '@/lib/portfolio/portfolio-account-behavior';
import type {
  PortfolioAccountKind,
  PortfolioAccountValuationTimelinePoint,
  PortfolioPositionHoldingSummary,
} from '@/lib/types/portfolio';

import { AccountPositionValuationChart } from './account-position-valuation-chart';
import { AccountValuationChart } from './account-valuation-chart';

export type AccountAnalysisSectionProps = {
  accountKind: PortfolioAccountKind;
  accountValuationTimeline: PortfolioAccountValuationTimelinePoint[];
  annualPerformanceRows: AnnualPerformanceSectionRow[];
  currency: string;
  hasAnyValuationSnapshots: boolean;
  investmentValueTimeline: PortfolioInvestmentValueTimelinePoint[];
  positions: PortfolioPositionHoldingSummary[];
};

/**
 * Renders account analysis widgets after primary account tabs are available.
 *
 * @param props Account timelines, positions, and display currency.
 * @returns Account analysis charts and annual performance table.
 */
export function AccountAnalysisSection({
  accountKind,
  accountValuationTimeline,
  annualPerformanceRows,
  currency,
  hasAnyValuationSnapshots,
  investmentValueTimeline,
  positions,
}: AccountAnalysisSectionProps) {
  const shouldShowAnalysis =
    annualPerformanceRows.length > 0 ||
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
        currency={currency}
        hasAnyValuationSnapshots={hasAnyValuationSnapshots}
        investmentValueTimeline={investmentValueTimeline}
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
  currency,
  hasAnyValuationSnapshots,
  investmentValueTimeline,
  positions,
}: {
  accountKind: PortfolioAccountKind;
  accountValuationTimeline: PortfolioAccountValuationTimelinePoint[];
  currency: string;
  hasAnyValuationSnapshots: boolean;
  investmentValueTimeline: PortfolioInvestmentValueTimelinePoint[];
  positions: PortfolioPositionHoldingSummary[];
}) {
  const { shouldShowAccountValuationChart, shouldShowPositionValuationChart } =
    getAccountDetailChartsVisibility({
      accountKind,
      accountValuationTimeline,
      hasAnyValuationSnapshots,
      positions,
    });

  if (
    !shouldShowAccountValuationChart &&
    !shouldShowPositionValuationChart &&
    investmentValueTimeline.length === 0
  ) {
    return null;
  }

  return (
    <div className="space-y-6">
      {shouldShowAccountValuationChart ? (
        <AccountValuationChart
          accountKind={accountKind}
          currency={currency}
          timeline={accountValuationTimeline}
          timelineError={null}
          timelineLoading={false}
        />
      ) : null}
      {shouldShowPositionValuationChart ? (
        <AccountPositionValuationChart
          accountKind={accountKind}
          currency={currency}
          positionIds={positions.map((position) => position.id)}
          timeline={accountValuationTimeline}
          timelineError={null}
          timelineLoading={false}
        />
      ) : null}
      <AccountInvestmentValueChartSlot
        currency={currency}
        timeline={investmentValueTimeline}
      />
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
  timeline,
}: {
  currency: string;
  timeline: PortfolioInvestmentValueTimelinePoint[];
}) {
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
