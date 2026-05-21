import { describe, expect, it, jest } from '@jest/globals';
import { render, screen, waitFor } from '@testing-library/react';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';

const loadAccountInvestmentValueChartDataActionMock =
  jest.fn() as jest.MockedFunction<(accountId: string) => Promise<unknown>>;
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
jest.mock('./account-detail-tabs', () => ({
  AccountDetailTabs: () => <section data-testid="account-detail-tabs" />,
}));
jest.mock('./account-onboarding-card', () => ({
  AccountOnboardingCard: () => null,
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
jest.mock('./positions-section', () => ({
  PositionsSection: () => <section>Positions</section>,
}));
jest.mock('./transactions-section', () => ({
  TransactionsSection: () => <section>Opérations</section>,
}));
jest.mock('./valuations-section', () => ({
  ValuationHistorySection: () => <section>Valorisations</section>,
}));

jest.mock('../_actions/account-chart-actions', () => ({
  loadAccountInvestmentValueChartDataAction:
    loadAccountInvestmentValueChartDataActionMock,
  loadAccountValuationChartDataAction: jest.fn(),
}));

describe('AccountDetailContent', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders account management tabs before the analysis section', async () => {
    const { AccountDetailContent } = await import('./account-detail-content');
    loadAccountInvestmentValueChartDataActionMock.mockResolvedValue({
      data: {
        investmentValueTimeline: [
          {
            investedValue: '400.00',
            totalValue: '500.00',
            valuedAt: new Date('2026-05-02T00:00:00.000Z'),
          },
        ],
      },
      status: 'success',
    });

    render(
      <AccountDetailContent
        accountId="account-1"
        accountKind="PEA"
        annualPerformanceRows={[]}
        currency="EUR"
        hasAnyTransactions={false}
        hasAnyValuationSnapshots
        initialAccountValuationTimeline={[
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
        latestPositionValuations={[]}
        positionMetrics={[]}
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
        readOnly={false}
        showOnboarding={false}
        transactionKindOptions={[]}
        valuationCoverageByDate={undefined}
        valuationPositionOptions={[]}
      />,
    );

    const accountChart = screen.getByTestId('account-valuation-chart');
    const positionChart = screen.getByTestId(
      'account-position-valuation-chart',
    );
    const gainEvolutionChart = await screen.findByTestId(
      'unrealized-gain-evolution-chart',
    );
    const tabs = screen.getByTestId('account-detail-tabs');
    const analysisHeading = screen.getByRole('heading', {
      name: 'Analyse du compte',
    });

    expect(
      tabs.compareDocumentPosition(accountChart) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      tabs.compareDocumentPosition(positionChart) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      tabs.compareDocumentPosition(gainEvolutionChart) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      tabs.compareDocumentPosition(analysisHeading) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    await waitFor(() =>
      expect(
        loadAccountInvestmentValueChartDataActionMock,
      ).toHaveBeenCalledWith('account-1'),
    );
  });

  it('hides analysis cards when the account has no valuation or performance data', async () => {
    const { AccountDetailContent } = await import('./account-detail-content');

    render(
      <AccountDetailContent
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.brokerage}
        annualPerformanceRows={[]}
        currency="EUR"
        hasAnyTransactions={false}
        hasAnyValuationSnapshots={false}
        initialAccountValuationTimeline={[]}
        latestPositionValuations={[]}
        positionMetrics={[]}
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
        readOnly={false}
        showOnboarding={false}
        transactionKindOptions={[]}
        valuationCoverageByDate={undefined}
        valuationPositionOptions={[]}
      />,
    );

    expect(mockAnnualPerformanceSection).not.toHaveBeenCalled();
    expect(mockAccountPositionValuationChart).not.toHaveBeenCalled();
    expect(
      loadAccountInvestmentValueChartDataActionMock,
    ).not.toHaveBeenCalled();
  });
});
