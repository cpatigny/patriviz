'use client';

import { useState, type ReactNode } from 'react';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/**
 * @fileoverview Persistent account analysis charts and performance table.
 */

import {
  AnnualPerformanceSection,
  type AnnualPerformanceSectionRow,
} from '@/components/portfolio/annual-performance-section';
import { RealizedGainLossCard } from '@/components/portfolio/realized-gain-loss-card';
import { UnrealizedGainEvolutionChart } from '@/components/portfolio/unrealized-gain-evolution-chart';
import { AccountAnalysisSkeleton } from './account-analysis-skeleton';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import type { PortfolioInvestmentValueTimelinePoint } from '@/lib/portfolio/portfolio-performance';
import type { PortfolioRealizedGainLossSummary } from '@/lib/portfolio/portfolio-realized-gain-loss';
import { isSingleBalancePortfolioAccountKind } from '@/lib/portfolio/portfolio-account-behavior';
import type {
  PortfolioAccountKind,
  PortfolioAccountValuationTimelinePoint,
  PortfolioPositionHoldingSummary,
  PortfolioPositionSummary,
} from '@/lib/types/portfolio';

import { AccountPositionValuationChart } from './account-position-valuation-chart';
import { AccountSupportAllocationCard } from './account-support-allocation-card';
import { AccountValuationChart } from './account-valuation-chart';
import { useAccountDetailChartData } from '../_hooks/use-account-detail-chart-data';

type AccountAnalysisPosition =
  | PortfolioPositionHoldingSummary
  | PortfolioPositionSummary;

export type AccountAnalysisSectionProps = {
  initialAccountValuationTimeline?:
    | readonly PortfolioAccountValuationTimelinePoint[]
    | undefined;
  accountId: string;
  accountKind: PortfolioAccountKind;
  annualPerformanceRows: AnnualPerformanceSectionRow[];
  chartDataVersion?: string | undefined;
  currency: string;
  hasAnyValuationSnapshots: boolean;
  positions: readonly AccountAnalysisPosition[];
  realizedGainLoss?: PortfolioRealizedGainLossSummary | null;
};

/**
 * Renders account analysis widgets in the persistent account overview.
 *
 * @param props Account timelines, positions, and display currency.
 * @returns Account analysis charts and annual performance table.
 */
export function AccountAnalysisSection(props: AccountAnalysisSectionProps) {
  const chartData = useAccountDetailChartData({
    accountId: props.accountId,
    chartDataVersion: props.chartDataVersion,
    hasAnyValuationSnapshots: props.hasAnyValuationSnapshots,
    initialAccountValuationTimeline: props.initialAccountValuationTimeline,
  });
  return <AccountAnalysisSectionView {...props} chartData={chartData} />;
}

/**
 * Renders loaded analysis without another request after bundle loading.
 * @param props Account context, versioned chart data and the details-open callback.
 * @returns One stable loading surface or the ready account analysis.
 */
export function AccountAnalysisSectionView({
  accountKind,
  annualPerformanceRows,
  chartData,
  currency,
  hasAnyValuationSnapshots,
  onDetailsOpen,
  positions,
  realizedGainLoss = null,
}: AccountAnalysisSectionProps & {
  chartData: ReturnType<typeof useAccountDetailChartData>;
  onDetailsOpen?: (() => void) | undefined;
}) {
  const {
    accountValuationTimeline,
    accountValuationTimelineError,
    accountValuationTimelineLoading,
    investmentValueTimeline,
    investmentValueTimelineError,
    investmentValueTimelineLoading,
  } = chartData;
  if (accountValuationTimelineLoading) {
    return <AccountAnalysisSkeleton />;
  }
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
    <section aria-labelledby="account-analysis-heading">
      <div className="sr-only">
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
        onDetailsOpen={onDetailsOpen}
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
        annualPerformanceRows={annualPerformanceRows}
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
  onDetailsOpen,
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
  annualPerformanceRows,
}: {
  onDetailsOpen?: (() => void) | undefined;
  accountKind: PortfolioAccountKind;
  accountValuationTimeline: PortfolioAccountValuationTimelinePoint[];
  accountValuationTimelineError: string | null;
  accountValuationTimelineLoading: boolean;
  currency: string;
  hasAnyValuationSnapshots: boolean;
  investmentValueTimelineError: string | null;
  investmentValueTimelineLoading: boolean;
  investmentValueTimeline: PortfolioInvestmentValueTimelinePoint[];
  positions: readonly AccountAnalysisPosition[];
  realizedGainLoss: PortfolioRealizedGainLossSummary | null;
  annualPerformanceRows: AnnualPerformanceSectionRow[];
}) {
  const { shouldShowAccountValuationChart, shouldShowPositionValuationChart } =
    getAccountDetailChartsVisibility({
      accountKind,
      accountValuationTimeline,
      hasAnyValuationSnapshots,
      positions,
    });

  const realizedGainLossCard = realizedGainLoss ? (
    <RealizedGainLossCard
      currency={currency}
      summary={realizedGainLoss}
      title="Plus-values réalisées sur ventes"
    />
  ) : null;

  const accountChart = shouldShowAccountValuationChart ? (
    <AccountValuationChart
      accountKind={accountKind}
      currency={currency}
      timeline={accountValuationTimeline}
      timelineError={accountValuationTimelineError}
      timelineLoading={accountValuationTimelineLoading}
    />
  ) : null;
  const supportAllocation =
    !isSingleBalancePortfolioAccountKind(accountKind) &&
    accountValuationTimeline[0] ? (
      <AccountSupportAllocationCard
        accountKind={accountKind}
        currency={currency}
        point={accountValuationTimeline[0]}
      />
    ) : null;
  const positionChart = shouldShowPositionValuationChart ? (
    <AccountPositionValuationChart
      accountKind={accountKind}
      currency={currency}
      positionIds={positions.map((position) => position.id)}
      timeline={accountValuationTimeline}
      timelineError={accountValuationTimelineError}
      timelineLoading={accountValuationTimelineLoading}
    />
  ) : null;
  const investmentChart =
    investmentValueTimeline.length > 0 ||
    investmentValueTimelineLoading ||
    investmentValueTimelineError ? (
      <AccountInvestmentValueChartSlot
        currency={currency}
        timelineError={investmentValueTimelineError}
        timelineLoading={investmentValueTimelineLoading}
        timeline={investmentValueTimeline}
      />
    ) : null;
  const annualPerformance =
    annualPerformanceRows.length > 0 ? (
      <AccountAnnualPerformanceSlot
        currency={currency}
        rows={annualPerformanceRows}
      />
    ) : null;

  return (
    <AccountAnalysisComposition
      onDetailsOpen={onDetailsOpen}
      accountChart={accountChart}
      supportAllocation={supportAllocation}
      positionChart={positionChart}
      investmentChart={investmentChart}
      annualPerformance={annualPerformance}
      realizedGainLossCard={realizedGainLossCard}
    />
  );
}

function AccountAnalysisComposition({
  onDetailsOpen,
  accountChart,
  supportAllocation,
  positionChart,
  investmentChart,
  annualPerformance,
  realizedGainLossCard,
}: {
  onDetailsOpen?: (() => void) | undefined;
  accountChart: ReactNode;
  supportAllocation: ReactNode;
  positionChart: ReactNode;
  investmentChart: ReactNode;
  annualPerformance: ReactNode;
  realizedGainLossCard: ReactNode;
}) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  // Keep one eligible result visible even when the account timeline is absent.
  const primary =
    accountChart ??
    realizedGainLossCard ??
    investmentChart ??
    annualPerformance;
  const secondaryInvestment =
    primary === investmentChart ? null : investmentChart;
  const secondaryAnnual =
    primary === annualPerformance ? null : annualPerformance;
  const hasDetails = Boolean(
    positionChart || secondaryInvestment || secondaryAnnual,
  );

  return (
    <Accordion
      onValueChange={(value) => {
        const open = value.includes('details');
        setDetailsOpen(open);
        if (open) onDetailsOpen?.();
      }}
    >
      <AccordionItem value="details">
        <AccountAnalysisPrimaryGrid
          accountChart={accountChart}
          primary={primary}
          realizedGainLossCard={realizedGainLossCard}
          supportAllocation={supportAllocation}
        />
        {hasDetails ? (
          <>
            <div className="mt-3">
              <AccountAnalysisDetailsTrigger open={detailsOpen} />
            </div>
            <AccordionContent keepMounted className="space-y-4 pt-3">
              {positionChart}
              {secondaryInvestment}
              {secondaryAnnual}
            </AccordionContent>
          </>
        ) : null}
      </AccordionItem>
    </Accordion>
  );
}

function AccountAnalysisPrimaryGrid({
  accountChart,
  primary,
  realizedGainLossCard,
  supportAllocation,
}: {
  accountChart: ReactNode;
  primary: ReactNode;
  realizedGainLossCard: ReactNode;
  supportAllocation: ReactNode;
}) {
  if (!accountChart || (!supportAllocation && !realizedGainLossCard)) {
    return primary;
  }

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(17rem,0.8fr)]">
      {primary}
      <div
        className={cn(
          'space-y-4',
          supportAllocation &&
            !realizedGainLossCard &&
            'h-full [&>[data-slot=card]]:h-full',
        )}
      >
        {supportAllocation}
        {realizedGainLossCard}
      </div>
    </div>
  );
}

function AccountAnalysisDetailsTrigger({ open }: { open: boolean }) {
  return (
    <AccordionTrigger
      className={cn(
        buttonVariants({ variant: 'outline' }),
        'min-h-11 w-full justify-between gap-3 bg-card px-4 py-3 whitespace-normal text-left hover:no-underline',
      )}
    >
      {open
        ? 'Masquer les analyses détaillées'
        : 'Voir les analyses détaillées'}
    </AccordionTrigger>
  );
}

function shouldShowAccountDetailCharts(input: {
  accountKind: PortfolioAccountKind;
  accountValuationTimeline: PortfolioAccountValuationTimelinePoint[];
  hasAnyValuationSnapshots: boolean;
  positions: readonly AccountAnalysisPosition[];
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
  positions: readonly AccountAnalysisPosition[];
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
  return <AccountAnalysisSkeleton />;
}
