import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';

const mockAccountPositionValuationChart = jest.fn((props: unknown) => {
  void props;

  return <section data-testid="account-position-valuation-chart" />;
});
const mockAnnualPerformanceSection = jest.fn(() => (
  <section>Performance annuelle</section>
));
const mockUseAccountDetailChartData = jest.fn();

jest.mock('@/components/portfolio/annual-performance-section', () => ({
  AnnualPerformanceSection: () => mockAnnualPerformanceSection(),
}));
jest.mock('@/components/portfolio/unrealized-gain-evolution-chart', () => ({
  UnrealizedGainEvolutionChart: () => (
    <section data-testid="unrealized-gain-evolution-chart" />
  ),
}));
jest.mock('./account-position-valuation-chart', () => ({
  AccountPositionValuationChart: (props: unknown) =>
    mockAccountPositionValuationChart(props),
}));
jest.mock('./account-valuation-chart', () => ({
  AccountValuationChart: () => (
    <section data-testid="account-valuation-chart" />
  ),
}));
jest.mock('./account-support-allocation-card', () => ({
  AccountSupportAllocationCard: () => (
    <section data-testid="account-support-allocation-card" />
  ),
}));
jest.mock('../_hooks/use-account-detail-chart-data', () => ({
  useAccountDetailChartData: () => mockUseAccountDetailChartData(),
}));

describe('AccountAnalysisSection', () => {
  it('reserves the chart while analysis loads instead of displaying a text card', async () => {
    const { AccountAnalysisSectionSkeleton } =
      await import('./account-analysis-section');
    const { container } = render(<AccountAnalysisSectionSkeleton />);
    expect(screen.queryByText('Analyse en cours')).not.toBeInTheDocument();
    expect(
      container.querySelector('[data-slot="skeleton"]'),
    ).toBeInTheDocument();
  });
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders account charts and annual performance in the persistent overview', async () => {
    const { AccountAnalysisSection } =
      await import('./account-analysis-section');
    mockUseAccountDetailChartData.mockReturnValue({
      accountValuationTimeline: [
        {
          cashBalance: '0.00',
          positionValueTotal: '500.00',
          positions: [
            {
              portfolioPositionId: 'position-1',
              positionLabel: 'Amundi MSCI World',
              positionSymbol: 'CW8',
              value: '500.00',
            },
          ],
          totalValue: '500.00',
          valuationCoverage: {
            isComplete: true,
            totalPositionsCount: 1,
            valuedPositionsCount: 1,
          },
          valuedAt: new Date('2026-05-02T00:00:00.000Z'),
        },
      ],
      accountValuationTimelineError: null,
      accountValuationTimelineLoading: false,
      investmentValueTimeline: [
        {
          investedValue: '400.00',
          totalValue: '500.00',
          valuedAt: new Date('2026-05-02T00:00:00.000Z'),
        },
      ],
      investmentValueTimelineError: null,
      investmentValueTimelineLoading: false,
    });

    render(
      <AccountAnalysisSection
        accountId="account-1"
        accountKind="PEA"
        annualPerformanceRows={[
          {
            endValue: '500.00',
            endValuedAt: new Date('2026-12-31T00:00:00.000Z'),
            gainLossAmount: '100.00',
            label: '2026',
            method: 'MODIFIED_DIETZ',
            netCashContributionsAmount: '400.00',
            performanceNeutralizedFlowsAmount: '400.00',
            performanceRate: 0.25,
            startValue: '0.00',
            startValuedAt: new Date('2026-01-01T00:00:00.000Z'),
            status: 'complete',
            usesCarriedEndValue: false,
            usesCarriedStartValue: false,
            year: 2026,
          },
        ]}
        currency="EUR"
        hasAnyValuationSnapshots
        positions={[
          {
            assetType: 'ETF',
            createdAt: new Date('2026-01-01T00:00:00.000Z'),
            hasHoldingHistory: false,
            hasLinkedHistory: true,
            holdingMetric: 'QUANTITY',
            holdingValue: '0.00000000',
            id: 'position-1',
            isin: null,
            label: 'Amundi MSCI World',
            symbol: 'CW8',
            updatedAt: new Date('2026-01-01T00:00:00.000Z'),
          },
        ]}
      />,
    );

    expect(
      screen.getByRole('region', { name: 'Analyse du compte' }),
    ).toBeVisible();
    expect(screen.getByTestId('account-valuation-chart')).toBeVisible();
    expect(screen.getByTestId('account-support-allocation-card')).toBeVisible();
    expect(
      screen.getByTestId('account-support-allocation-card').parentElement,
    ).toHaveClass('h-full', '[&>[data-slot=card]]:h-full');
    const details = screen.getByRole('button', {
      name: 'Voir les analyses détaillées',
    });
    expect(details).toHaveAttribute('aria-expanded', 'false');
    expect(
      screen.queryByTestId('account-position-valuation-chart'),
    ).not.toBeVisible();
    expect(
      screen.queryByTestId('unrealized-gain-evolution-chart'),
    ).not.toBeVisible();
    expect(screen.queryByText('Performance annuelle')).not.toBeVisible();
    fireEvent.click(details);
    expect(details).toHaveAttribute('aria-expanded', 'true');
    expect(details).toHaveAccessibleName('Masquer les analyses détaillées');
    expect(
      screen.getByTestId('account-position-valuation-chart'),
    ).toBeVisible();
    expect(screen.getByTestId('unrealized-gain-evolution-chart')).toBeVisible();
    expect(mockAnnualPerformanceSection).toHaveBeenCalled();
    expect(
      screen
        .getByTestId('unrealized-gain-evolution-chart')
        .compareDocumentPosition(screen.getByText('Performance annuelle')) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    fireEvent.click(details);
    expect(details).toHaveAccessibleName('Voir les analyses détaillées');
    expect(details).toHaveAttribute('aria-expanded', 'false');
  });

  it('renders realized gains as substantive analysis when chart timelines are absent', async () => {
    const { AccountAnalysisSection } =
      await import('./account-analysis-section');
    mockUseAccountDetailChartData.mockReturnValue({
      accountValuationTimeline: [],
      accountValuationTimelineError: null,
      accountValuationTimelineLoading: false,
      investmentValueTimeline: [],
      investmentValueTimelineError: null,
      investmentValueTimelineLoading: false,
    });

    render(
      <AccountAnalysisSection
        accountId="account-realized-gains-only"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.brokerage}
        annualPerformanceRows={[]}
        currency="EUR"
        hasAnyValuationSnapshots={false}
        positions={[]}
        realizedGainLoss={{
          amount: '120.00',
          directFeesTotal: '2.00',
          excludedCount: 0,
          removedCostBasisTotal: '378.00',
          salesProceedsTotal: '500.00',
          status: 'complete',
          transactionCount: 1,
        }}
      />,
    );

    expect(
      screen.getByRole('region', { name: 'Analyse du compte' }),
    ).toBeVisible();
    expect(screen.getByText('Plus-values réalisées sur ventes')).toBeVisible();
    expect(screen.getByText('Produits de cession')).toBeVisible();
    expect(
      screen.queryByTestId('account-valuation-chart'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId('account-position-valuation-chart'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId('unrealized-gain-evolution-chart'),
    ).not.toBeInTheDocument();
    expect(mockAnnualPerformanceSection).not.toHaveBeenCalled();
  });

  it('hides analysis cards when the account has no valuation or performance data', async () => {
    const { AccountAnalysisSection } =
      await import('./account-analysis-section');
    mockUseAccountDetailChartData.mockReturnValue({
      accountValuationTimeline: [],
      accountValuationTimelineError: null,
      accountValuationTimelineLoading: false,
      investmentValueTimeline: [],
      investmentValueTimelineError: null,
      investmentValueTimelineLoading: false,
    });

    const { container } = render(
      <AccountAnalysisSection
        accountId="account-empty"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.brokerage}
        annualPerformanceRows={[]}
        currency="EUR"
        hasAnyValuationSnapshots={false}
        positions={[
          {
            assetType: 'ETF',
            createdAt: new Date('2026-01-01T00:00:00.000Z'),
            hasHoldingHistory: false,
            hasLinkedHistory: false,
            holdingMetric: 'QUANTITY',
            holdingValue: '0.00000000',
            id: 'position-empty',
            isArchived: false,
            isin: null,
            label: 'Position sans valorisation',
            symbol: null,
            updatedAt: new Date('2026-01-01T00:00:00.000Z'),
          },
        ]}
      />,
    );

    expect(container).toBeEmptyDOMElement();
    expect(mockAnnualPerformanceSection).not.toHaveBeenCalled();
    expect(mockAccountPositionValuationChart).not.toHaveBeenCalled();
  });
});
