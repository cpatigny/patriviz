import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';

const mockAccountPositionValuationChart = jest.fn((props: unknown) => {
  void props;

  return <section data-testid="account-position-valuation-chart" />;
});
const mockAnnualPerformanceSection = jest.fn(() => (
  <section>Performance annuelle</section>
));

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

describe('AccountAnalysisSection', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders account charts and annual performance below the tabs section', async () => {
    const { AccountAnalysisSection } =
      await import('./account-analysis-section');

    render(
      <AccountAnalysisSection
        accountKind="PEA"
        accountValuationTimeline={[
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
        ]}
        annualPerformanceRows={[
          {
            endValue: '500.00',
            endValuedAt: new Date('2026-12-31T00:00:00.000Z'),
            gainLossAmount: '100.00',
            label: '2026',
            netContributionsAmount: '400.00',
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
        investmentValueTimeline={[
          {
            investedValue: '400.00',
            totalValue: '500.00',
            valuedAt: new Date('2026-05-02T00:00:00.000Z'),
          },
        ]}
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
      screen.getByRole('heading', { name: 'Analyse du compte' }),
    ).toBeVisible();
    expect(screen.getByTestId('account-valuation-chart')).toBeVisible();
    expect(
      screen.getByTestId('account-position-valuation-chart'),
    ).toBeVisible();
    expect(screen.getByTestId('unrealized-gain-evolution-chart')).toBeVisible();
    expect(mockAnnualPerformanceSection).toHaveBeenCalled();
  });

  it('hides analysis cards when the account has no valuation or performance data', async () => {
    const { AccountAnalysisSection } =
      await import('./account-analysis-section');

    const { container } = render(
      <AccountAnalysisSection
        accountKind={PORTFOLIO_ACCOUNT_KINDS.brokerage}
        accountValuationTimeline={[]}
        annualPerformanceRows={[]}
        currency="EUR"
        hasAnyValuationSnapshots={false}
        investmentValueTimeline={[]}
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
