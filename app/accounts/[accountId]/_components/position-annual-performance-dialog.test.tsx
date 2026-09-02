import { beforeAll, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

import { mockResizeObserver } from '@/tests/support/dom';

import type { PortfolioPositionAnalysisActionResult } from '../_actions/position-analysis-actions';
import type { PositionAnnualPerformanceDialog as PositionAnnualPerformanceDialogComponent } from './position-annual-performance-dialog';

jest.mock('../_actions/position-analysis-actions', () => ({
  loadPortfolioPositionAnalysisAction: jest.fn(),
}));
jest.mock('react', () => ({
  ...(jest.requireActual('react') as Record<string, unknown>),
  useTransition: () => [false, (callback: () => void) => callback()],
}));
jest.mock('recharts', () => ({
  CartesianGrid: () => null,
  Line: () => null,
  LineChart: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  ResponsiveContainer: ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  ),
  Tooltip: () => null,
  XAxis: () => null,
  YAxis: () => null,
}));

const { loadPortfolioPositionAnalysisAction } = jest.requireMock<{
  loadPortfolioPositionAnalysisAction: jest.MockedFunction<
    (input: {
      accountId: string;
      positionId: string;
    }) => Promise<PortfolioPositionAnalysisActionResult>
  >;
}>('../_actions/position-analysis-actions');

let PositionAnnualPerformanceDialog: typeof PositionAnnualPerformanceDialogComponent;

describe('PositionAnnualPerformanceDialog', () => {
  beforeAll(async () => {
    ({ PositionAnnualPerformanceDialog } =
      await import('./position-annual-performance-dialog'));
    mockResizeObserver();
    Element.prototype.getAnimations = jest.fn(() => []);
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: jest.fn((query: string) => ({
        addEventListener: jest.fn(),
        addListener: jest.fn(),
        dispatchEvent: jest.fn(),
        matches: false,
        media: query,
        onchange: null,
        removeEventListener: jest.fn(),
        removeListener: jest.fn(),
      })),
    });
  });

  it('loads and renders annual performance for the selected position', async () => {
    const result = {
      rows: [
        {
          endValue: '12760.00',
          endValuedAt: new Date('2025-12-31T00:00:00.000Z'),
          gainLossAmount: '1760.00',
          label: '2025',
          method: 'MODIFIED_DIETZ',
          netCashContributionsAmount: '0.00',
          performanceNeutralizedFlowsAmount: '1000.00',
          performanceRate: 0.168,
          startValue: '10000.00',
          startValuedAt: new Date('2025-01-01T00:00:00.000Z'),
          status: 'complete',
          usesCarriedEndValue: false,
          usesCarriedStartValue: false,
          year: 2025,
        },
      ],
      status: 'success',
      transactions: [
        {
          amount: '1000.00',
          assetIsin: null,
          assetLabel: null,
          assetSymbol: null,
          assetType: null,
          createdAt: new Date('2025-06-30T00:00:00.000Z'),
          currency: 'EUR',
          description: null,
          executedAt: new Date('2025-06-30T00:00:00.000Z'),
          feeAmount: null,
          id: 'buy-1',
          kind: 'BUY',
          portfolioPositionId: 'position-1',
          quantity: null,
          unitPrice: null,
          updatedAt: new Date('2025-06-30T00:00:00.000Z'),
        },
      ],
      valuationSnapshots: [
        {
          createdAt: new Date('2025-01-01T00:00:00.000Z'),
          id: 'snapshot-start',
          positionAssetType: 'ETF',
          positionLabel: 'Amundi MSCI World',
          positionSymbol: 'CW8',
          portfolioPositionId: 'position-1',
          source: 'MANUAL',
          updatedAt: new Date('2025-01-01T00:00:00.000Z'),
          value: '10000.00',
          valuedAt: new Date('2025-01-01T00:00:00.000Z'),
        },
        {
          createdAt: new Date('2025-12-31T00:00:00.000Z'),
          id: 'snapshot-end',
          positionAssetType: 'ETF',
          positionLabel: 'Amundi MSCI World',
          positionSymbol: 'CW8',
          portfolioPositionId: 'position-1',
          source: 'MANUAL',
          updatedAt: new Date('2025-12-31T00:00:00.000Z'),
          value: '12760.00',
          valuedAt: new Date('2025-12-31T00:00:00.000Z'),
        },
      ],
    } satisfies PortfolioPositionAnalysisActionResult;
    loadPortfolioPositionAnalysisAction.mockResolvedValue(result);

    render(
      <PositionAnnualPerformanceDialog
        accountId="account-1"
        currency="EUR"
        positionId="position-1"
        positionLabel="Amundi MSCI World"
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Analyse de Amundi MSCI World' }),
    );

    expect(
      await screen.findByRole('heading', { name: 'Synthèse par année' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Amundi MSCI World' }),
    ).toBeInTheDocument();
    expect(document.body).toHaveTextContent(
      'Valorisation, capital net investi et performance annuelle de cette ligne.',
    );
    expect(
      screen.queryByText('Gain/perte vs performance'),
    ).not.toBeInTheDocument();
    expect(
      screen
        .getAllByRole('button', { name: '1A' })
        .every((button) => button.getAttribute('aria-pressed') === 'true'),
    ).toBe(true);
    expect(document.body).toHaveTextContent('+1 760,00 €');
    expect(document.body).toHaveTextContent('+16,8 %');
    expect(loadPortfolioPositionAnalysisAction).toHaveBeenCalledWith({
      accountId: 'account-1',
      positionId: 'position-1',
    });
  });
});
