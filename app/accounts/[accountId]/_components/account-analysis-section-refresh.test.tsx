import { describe, expect, it, jest } from '@jest/globals';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import type { AnnualPerformanceSectionRow } from '@/components/portfolio/annual-performance-section';
import type { PortfolioInvestmentValueTimelinePoint } from '@/lib/portfolio/portfolio-performance';
import type {
  PortfolioAccountValuationTimelinePoint,
  PortfolioPositionHoldingSummary,
} from '@/lib/types/portfolio';
import type {
  AccountInvestmentValueChartDataActionResult,
  AccountValuationChartDataActionResult,
} from '../_actions/account-chart-actions';

const loadAccountValuationChartDataActionMock =
  jest.fn<
    (accountId: string) => Promise<AccountValuationChartDataActionResult>
  >();
const loadAccountInvestmentValueChartDataActionMock =
  jest.fn<
    (accountId: string) => Promise<AccountInvestmentValueChartDataActionResult>
  >();

jest.mock('../_actions/account-chart-actions', () => ({
  loadAccountInvestmentValueChartDataAction: (
    ...args: Parameters<typeof loadAccountInvestmentValueChartDataActionMock>
  ) => loadAccountInvestmentValueChartDataActionMock(...args),
  loadAccountValuationChartDataAction: (
    ...args: Parameters<typeof loadAccountValuationChartDataActionMock>
  ) => loadAccountValuationChartDataActionMock(...args),
}));

jest.mock('@/components/portfolio/annual-performance-section', () => ({
  AnnualPerformanceSection: () => <section>Performance annuelle</section>,
}));
jest.mock('@/components/portfolio/unrealized-gain-evolution-chart', () => ({
  UnrealizedGainEvolutionChart: ({
    timeline,
  }: {
    timeline: PortfolioInvestmentValueTimelinePoint[];
  }) => (
    <section data-testid="investment-value-chart">
      {timeline.map((point) => (
        <span key={point.valuedAt.toISOString()}>{point.totalValue}</span>
      ))}
    </section>
  ),
}));
jest.mock('./account-position-valuation-chart', () => ({
  AccountPositionValuationChart: ({
    timeline,
  }: {
    timeline: PortfolioAccountValuationTimelinePoint[];
  }) => (
    <section data-testid="position-valuation-chart">
      {timeline.map((point) => (
        <span key={point.valuedAt.toISOString()}>{point.totalValue}</span>
      ))}
    </section>
  ),
}));
jest.mock('./account-valuation-chart', () => ({
  AccountValuationChart: ({
    timeline,
  }: {
    timeline: PortfolioAccountValuationTimelinePoint[];
  }) => (
    <section data-testid="account-valuation-chart">
      {timeline.map((point) => (
        <span key={point.valuedAt.toISOString()}>{point.totalValue}</span>
      ))}
    </section>
  ),
}));
jest.mock('./account-support-allocation-card', () => ({
  AccountSupportAllocationCard: () => <section>Répartition du compte</section>,
}));

describe('AccountAnalysisSection chart refresh', () => {
  it('uses the server timeline immediately and replaces it on refresh without another primary request', async () => {
    const { AccountAnalysisSectionDeferred } =
      await import('./account-analysis-section-deferred');
    const { rerender } = render(
      <AccountAnalysisSectionDeferred
        {...createAnalysisProps({})}
        initialAccountValuationTimeline={[
          createAccountValuationPoint('1250.00'),
        ]}
      />,
    );
    await waitFor(() =>
      expect(screen.getByTestId('account-valuation-chart')).toHaveTextContent(
        '1250.00',
      ),
    );
    expect(loadAccountValuationChartDataActionMock).not.toHaveBeenCalled();
    expect(
      loadAccountInvestmentValueChartDataActionMock,
    ).not.toHaveBeenCalled();
    rerender(
      <AccountAnalysisSectionDeferred
        {...createAnalysisProps({ chartDataVersion: 'updated' })}
        initialAccountValuationTimeline={[
          createAccountValuationPoint('1500.00'),
        ]}
      />,
    );
    expect(screen.getByTestId('account-valuation-chart')).toHaveTextContent(
      '1500.00',
    );
    expect(loadAccountValuationChartDataActionMock).not.toHaveBeenCalled();
  });

  it('treats an empty server timeline as loaded rather than fetching it again', async () => {
    const { AccountAnalysisSectionDeferred } =
      await import('./account-analysis-section-deferred');
    render(
      <AccountAnalysisSectionDeferred
        {...createAnalysisProps({})}
        initialAccountValuationTimeline={[]}
      />,
    );
    await waitFor(() =>
      expect(
        screen.getByRole('region', { name: 'Analyse du compte' }),
      ).toBeVisible(),
    );
    expect(
      screen.queryByRole('region', { name: 'Chargement du graphique' }),
    ).not.toBeInTheDocument();
    expect(loadAccountValuationChartDataActionMock).not.toHaveBeenCalled();
  });

  it('starts the primary request without waiting for a viewport notification', async () => {
    const descriptor = Object.getOwnPropertyDescriptor(
      window,
      'IntersectionObserver',
    );
    Object.defineProperty(window, 'IntersectionObserver', {
      configurable: true,
      value: class {
        observe() {}
        disconnect() {}
      },
    });
    try {
      const { AccountAnalysisSectionDeferred } =
        await import('./account-analysis-section-deferred');
      render(<AccountAnalysisSectionDeferred {...createAnalysisProps({})} />);
      await waitFor(() =>
        expect(loadAccountValuationChartDataActionMock).toHaveBeenCalledTimes(
          1,
        ),
      );
      await waitFor(() =>
        expect(screen.getByTestId('account-valuation-chart')).toHaveTextContent(
          '500.00',
        ),
      );
    } finally {
      if (descriptor)
        Object.defineProperty(window, 'IntersectionObserver', descriptor);
      else Reflect.deleteProperty(window, 'IntersectionObserver');
    }
  });

  it('keeps one skeleton while primary data loads and defers secondary data until details open', async () => {
    let resolveTimeline!: (
      value: AccountValuationChartDataActionResult,
    ) => void;
    loadAccountValuationChartDataActionMock.mockReset().mockReturnValue(
      new Promise((resolve) => {
        resolveTimeline = resolve;
      }),
    );
    const { AccountAnalysisSectionDeferred } =
      await import('./account-analysis-section-deferred');
    render(<AccountAnalysisSectionDeferred {...createAnalysisProps({})} />);
    await waitFor(() =>
      expect(loadAccountValuationChartDataActionMock).toHaveBeenCalledTimes(1),
    );
    expect(
      screen.getAllByRole('region', { name: 'Chargement du graphique' }),
    ).toHaveLength(1);
    expect(
      screen.queryByTestId('account-valuation-chart'),
    ).not.toBeInTheDocument();
    expect(
      loadAccountInvestmentValueChartDataActionMock,
    ).not.toHaveBeenCalled();

    await act(async () =>
      resolveTimeline({
        status: 'success',
        data: {
          accountValuationTimeline: [createAccountValuationPoint('500.00')],
        },
      }),
    );
    await waitFor(() =>
      expect(screen.getByTestId('account-valuation-chart')).toHaveTextContent(
        '500.00',
      ),
    );
    expect(
      screen.queryByRole('region', { name: 'Chargement du graphique' }),
    ).not.toBeInTheDocument();
    expect(
      loadAccountInvestmentValueChartDataActionMock,
    ).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole('button', { name: 'Voir les analyses détaillées' }),
    );
    await waitFor(() =>
      expect(
        loadAccountInvestmentValueChartDataActionMock,
      ).toHaveBeenCalledTimes(1),
    );
  });
  it('ignores an older primary response after the account version changes', async () => {
    let resolveOld!: (value: AccountValuationChartDataActionResult) => void;
    loadAccountValuationChartDataActionMock
      .mockReset()
      .mockReturnValueOnce(
        new Promise((resolve) => {
          resolveOld = resolve;
        }),
      )
      .mockResolvedValueOnce({
        status: 'success',
        data: {
          accountValuationTimeline: [createAccountValuationPoint('750.00')],
        },
      });
    const { AccountAnalysisSectionDeferred } =
      await import('./account-analysis-section-deferred');
    const { rerender } = render(
      <AccountAnalysisSectionDeferred {...createAnalysisProps({})} />,
    );
    await waitFor(() =>
      expect(loadAccountValuationChartDataActionMock).toHaveBeenCalledTimes(1),
    );
    rerender(
      <AccountAnalysisSectionDeferred
        {...createAnalysisProps({ chartDataVersion: 'after-edit' })}
      />,
    );
    await waitFor(() =>
      expect(screen.getByTestId('account-valuation-chart')).toHaveTextContent(
        '750.00',
      ),
    );
    await act(async () =>
      resolveOld({
        status: 'success',
        data: {
          accountValuationTimeline: [createAccountValuationPoint('500.00')],
        },
      }),
    );
    expect(screen.getByTestId('account-valuation-chart')).toHaveTextContent(
      '750.00',
    );
    expect(screen.getByTestId('account-valuation-chart')).not.toHaveTextContent(
      '500.00',
    );
    expect(
      loadAccountInvestmentValueChartDataActionMock,
    ).not.toHaveBeenCalled();
  });

  beforeEach(() => {
    loadAccountValuationChartDataActionMock.mockReset();
    loadAccountInvestmentValueChartDataActionMock.mockReset();
    loadAccountValuationChartDataActionMock
      .mockResolvedValueOnce({
        data: {
          accountValuationTimeline: [createAccountValuationPoint('500.00')],
        },
        status: 'success',
      })
      .mockResolvedValueOnce({
        data: {
          accountValuationTimeline: [createAccountValuationPoint('750.00')],
        },
        status: 'success',
      });
    loadAccountInvestmentValueChartDataActionMock
      .mockResolvedValueOnce({
        data: {
          investmentValueTimeline: [createInvestmentValuePoint('500.00')],
        },
        status: 'success',
      })
      .mockResolvedValueOnce({
        data: {
          investmentValueTimeline: [createInvestmentValuePoint('750.00')],
        },
        status: 'success',
      });
  });

  it('reloads chart timelines after a support is added to the refreshed account payload', async () => {
    const { AccountAnalysisSection } =
      await import('./account-analysis-section');
    const { rerender } = render(
      <AccountAnalysisSection
        {...createAnalysisProps({
          positions: [createPosition('position-1', 'Bitcoin')],
        })}
      />,
    );

    await expectInitialChartLoad();

    rerender(
      <AccountAnalysisSection
        {...createAnalysisProps({
          chartDataVersion: 'after-support-create',
          positions: [
            createPosition('position-1', 'Bitcoin'),
            createPosition('position-2', 'Ethereum'),
          ],
        })}
      />,
    );

    await expectChartsToReload();
  });

  it('reloads chart timelines after a support is edited in the refreshed account payload', async () => {
    const { AccountAnalysisSection } =
      await import('./account-analysis-section');
    const { rerender } = render(
      <AccountAnalysisSection
        {...createAnalysisProps({
          positions: [createPosition('position-1', 'Bitcoin')],
        })}
      />,
    );

    await expectInitialChartLoad();

    rerender(
      <AccountAnalysisSection
        {...createAnalysisProps({
          chartDataVersion: 'after-support-update',
          positions: [createPosition('position-1', 'Bitcoin cold wallet')],
        })}
      />,
    );

    await expectChartsToReload();
  });

  it('reloads chart timelines after a support is deleted from the refreshed account payload', async () => {
    const { AccountAnalysisSection } =
      await import('./account-analysis-section');
    const { rerender } = render(
      <AccountAnalysisSection
        {...createAnalysisProps({
          positions: [
            createPosition('position-1', 'Bitcoin'),
            createPosition('position-2', 'Ethereum'),
          ],
        })}
      />,
    );

    await expectInitialChartLoad();

    rerender(
      <AccountAnalysisSection
        {...createAnalysisProps({
          chartDataVersion: 'after-support-delete',
          positions: [createPosition('position-1', 'Bitcoin')],
        })}
      />,
    );

    await expectChartsToReload();
  });

  it('reloads chart timelines after a valuation is added to the refreshed account payload', async () => {
    const { AccountAnalysisSection } =
      await import('./account-analysis-section');
    const { rerender } = render(
      <AccountAnalysisSection
        {...createAnalysisProps({
          annualPerformanceRows: [createAnnualPerformanceRow('2025')],
        })}
      />,
    );

    await expectInitialChartLoad();

    rerender(
      <AccountAnalysisSection
        {...createAnalysisProps({
          chartDataVersion: 'after-valuation-create',
          annualPerformanceRows: [
            createAnnualPerformanceRow('2025'),
            createAnnualPerformanceRow('2026'),
          ],
        })}
      />,
    );

    await expectChartsToReload();
  });

  it('reloads chart timelines after a valuation is edited in the refreshed account payload', async () => {
    const { AccountAnalysisSection } =
      await import('./account-analysis-section');
    const { rerender } = render(
      <AccountAnalysisSection
        {...createAnalysisProps({
          annualPerformanceRows: [createAnnualPerformanceRow('2026')],
        })}
      />,
    );

    await expectInitialChartLoad();

    rerender(
      <AccountAnalysisSection
        {...createAnalysisProps({
          chartDataVersion: 'after-valuation-update',
          annualPerformanceRows: [createAnnualPerformanceRow('2026')],
        })}
      />,
    );

    await expectChartsToReload();
  });

  it('reloads chart timelines after a valuation is deleted from the refreshed account payload', async () => {
    const { AccountAnalysisSection } =
      await import('./account-analysis-section');
    const { rerender } = render(
      <AccountAnalysisSection
        {...createAnalysisProps({
          annualPerformanceRows: [
            createAnnualPerformanceRow('2025'),
            createAnnualPerformanceRow('2026'),
          ],
        })}
      />,
    );

    await expectInitialChartLoad();

    rerender(
      <AccountAnalysisSection
        {...createAnalysisProps({
          chartDataVersion: 'after-valuation-delete',
          annualPerformanceRows: [createAnnualPerformanceRow('2026')],
        })}
      />,
    );

    await expectChartsToReload();
  });

  it('reloads chart timelines after an operation is added to the refreshed account payload', async () => {
    const { AccountAnalysisSection } =
      await import('./account-analysis-section');
    const { rerender } = render(
      <AccountAnalysisSection
        {...createAnalysisProps({
          positions: [createPosition('position-1', 'Bitcoin', '1.00000000')],
        })}
      />,
    );

    await expectInitialChartLoad();

    rerender(
      <AccountAnalysisSection
        {...createAnalysisProps({
          chartDataVersion: 'after-operation-create',
          positions: [createPosition('position-1', 'Bitcoin', '1.25000000')],
        })}
      />,
    );

    await expectChartsToReload();
  });

  it('reloads chart timelines after an operation is edited in the refreshed account payload', async () => {
    const { AccountAnalysisSection } =
      await import('./account-analysis-section');
    const { rerender } = render(
      <AccountAnalysisSection
        {...createAnalysisProps({
          positions: [createPosition('position-1', 'Bitcoin', '1.00000000')],
        })}
      />,
    );

    await expectInitialChartLoad();

    rerender(
      <AccountAnalysisSection
        {...createAnalysisProps({
          chartDataVersion: 'after-operation-update',
          positions: [createPosition('position-1', 'Bitcoin', '1.50000000')],
        })}
      />,
    );

    await expectChartsToReload();
  });

  it('reloads chart timelines after an operation is deleted from the refreshed account payload', async () => {
    const { AccountAnalysisSection } =
      await import('./account-analysis-section');
    const { rerender } = render(
      <AccountAnalysisSection
        {...createAnalysisProps({
          positions: [createPosition('position-1', 'Bitcoin', '1.50000000')],
        })}
      />,
    );

    await expectInitialChartLoad();

    rerender(
      <AccountAnalysisSection
        {...createAnalysisProps({
          chartDataVersion: 'after-operation-delete',
          positions: [createPosition('position-1', 'Bitcoin', '1.00000000')],
        })}
      />,
    );

    await expectChartsToReload();
  });
});

async function expectInitialChartLoad() {
  await waitFor(() => {
    expect(loadAccountValuationChartDataActionMock).toHaveBeenCalledTimes(1);
    expect(loadAccountInvestmentValueChartDataActionMock).toHaveBeenCalledTimes(
      1,
    );
  });
  expect(await screen.findAllByText('500.00')).toHaveLength(3);
}

async function expectChartsToReload() {
  await waitFor(
    () => {
      expect(loadAccountValuationChartDataActionMock).toHaveBeenCalledTimes(2);
      expect(
        loadAccountInvestmentValueChartDataActionMock,
      ).toHaveBeenCalledTimes(2);
    },
    { timeout: 500 },
  );
  expect(await screen.findAllByText('750.00')).toHaveLength(3);
}

function createAnalysisProps({
  annualPerformanceRows = [createAnnualPerformanceRow('2026')],
  chartDataVersion = 'initial-version',
  positions = [createPosition('position-1', 'Bitcoin')],
}: {
  annualPerformanceRows?: AnnualPerformanceSectionRow[];
  chartDataVersion?: string;
  positions?: PortfolioPositionHoldingSummary[];
} = {}) {
  return {
    accountId: 'account-1',
    accountKind: PORTFOLIO_ACCOUNT_KINDS.crypto,
    annualPerformanceRows,
    chartDataVersion,
    currency: 'EUR',
    hasAnyValuationSnapshots: true,
    positions,
  };
}

function createPosition(
  id: string,
  label: string,
  holdingValue = '1.00000000',
): PortfolioPositionHoldingSummary {
  return {
    assetType: 'CRYPTO',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    hasHoldingHistory: true,
    hasLinkedHistory: true,
    holdingMetric: 'QUANTITY',
    holdingValue,
    id,
    isArchived: false,
    isin: null,
    label,
    symbol: id === 'position-1' ? 'BTC' : 'ETH',
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  };
}

function createAccountValuationPoint(
  totalValue: string,
): PortfolioAccountValuationTimelinePoint {
  return {
    cashBalance: '0.00',
    positionValueTotal: totalValue,
    positions: [
      {
        portfolioPositionId: 'position-1',
        positionLabel: 'Bitcoin',
        positionSymbol: 'BTC',
        value: totalValue,
      },
    ],
    totalValue,
    valuationCoverage: {
      isComplete: true,
      totalPositionsCount: 1,
      valuedPositionsCount: 1,
    },
    valuedAt: new Date('2026-06-01T00:00:00.000Z'),
  };
}

function createInvestmentValuePoint(
  totalValue: string,
): PortfolioInvestmentValueTimelinePoint {
  return {
    investedValue: '400.00',
    totalValue,
    valuedAt: new Date('2026-06-01T00:00:00.000Z'),
  };
}

function createAnnualPerformanceRow(
  label: string,
): AnnualPerformanceSectionRow {
  return {
    endValue: '500.00',
    endValuedAt: new Date('2026-12-31T00:00:00.000Z'),
    gainLossAmount: '100.00',
    label,
    method: 'MODIFIED_DIETZ',
    netCashContributionsAmount: '400.00',
    performanceNeutralizedFlowsAmount: '400.00',
    performanceRate: 0.25,
    startValue: '0.00',
    startValuedAt: new Date('2026-01-01T00:00:00.000Z'),
    status: 'complete',
    usesCarriedEndValue: false,
    usesCarriedStartValue: false,
    year: Number(label),
  };
}
