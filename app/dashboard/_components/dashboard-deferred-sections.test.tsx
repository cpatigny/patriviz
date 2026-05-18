import { render, screen, waitFor } from '@testing-library/react';
import type * as DashboardDeferredSectionsModule from './dashboard-deferred-sections';

const loadDashboardSecondaryDataActionMock = jest.fn();
const mockInvestmentValueChart = jest.fn(() => (
  <div>Investi vs valeur chargé</div>
));
const mockWealthEvolutionChart = jest.fn(() => (
  <div>Évolution du patrimoine chargée</div>
));
const mockAnnualPerformanceSection = jest.fn(() => (
  <div>Performance annuelle chargée</div>
));
const mockUnrealizedGainEvolutionChart = jest.fn(() => (
  <div>Évolution des plus-values chargée</div>
));

jest.mock('../_actions/dashboard-secondary-actions', () => ({
  loadDashboardSecondaryDataAction: loadDashboardSecondaryDataActionMock,
}));

jest.mock('./investment-value-chart', () => ({
  InvestmentValueChart: mockInvestmentValueChart,
}));

jest.mock('./wealth-evolution-chart', () => ({
  WealthEvolutionChart: mockWealthEvolutionChart,
}));

jest.mock('@/components/portfolio/annual-performance-section', () => ({
  AnnualPerformanceSection: mockAnnualPerformanceSection,
}));

jest.mock('@/components/portfolio/unrealized-gain-evolution-chart', () => ({
  UnrealizedGainEvolutionChart: mockUnrealizedGainEvolutionChart,
}));

const { DashboardDeferredSections } = jest.requireActual(
  './dashboard-deferred-sections',
) as typeof DashboardDeferredSectionsModule;

describe('DashboardDeferredSections', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders loading cards before deferred dashboard data resolves', () => {
    loadDashboardSecondaryDataActionMock.mockReturnValue(new Promise(() => {}));

    render(<DashboardDeferredSections currency="EUR" />);

    expect(screen.getByText('Évolution du patrimoine')).not.toBeNull();
    expect(screen.getByText('Investi vs valeur')).not.toBeNull();
    expect(screen.getByText('Évolution des plus-values')).not.toBeNull();
    expect(mockAnnualPerformanceSection).toHaveBeenCalledWith(
      expect.objectContaining({
        currency: 'EUR',
        loading: true,
        rows: [],
        scope: 'portfolio',
      }),
      undefined,
    );
  });

  it('renders loaded charts and annual performance sections', async () => {
    loadDashboardSecondaryDataActionMock.mockResolvedValue({
      data: {
        annualPerformanceRows: [{ label: '2026', year: 2026 }],
        investmentValueTimeline: [{ valuedAt: new Date('2026-01-01') }],
        wealthTimeline: [{ valuedAt: new Date('2026-01-01') }],
      },
      status: 'success',
    });

    render(<DashboardDeferredSections currency="EUR" />);

    await waitFor(() =>
      expect(mockWealthEvolutionChart).toHaveBeenCalledWith(
        expect.objectContaining({
          currency: 'EUR',
          timeline: [{ valuedAt: new Date('2026-01-01') }],
        }),
        undefined,
      ),
    );
    expect(mockInvestmentValueChart).toHaveBeenCalledWith(
      expect.objectContaining({
        currency: 'EUR',
        timeline: [{ valuedAt: new Date('2026-01-01') }],
      }),
      undefined,
    );
    expect(mockUnrealizedGainEvolutionChart).toHaveBeenCalledWith(
      expect.objectContaining({
        currency: 'EUR',
        scope: 'portfolio',
        timeline: [{ valuedAt: new Date('2026-01-01') }],
      }),
      undefined,
    );
    expect(mockAnnualPerformanceSection).toHaveBeenLastCalledWith(
      expect.objectContaining({
        currency: 'EUR',
        rows: [{ label: '2026', year: 2026 }],
        scope: 'portfolio',
      }),
      undefined,
    );
  });

  it('renders a stable error state when deferred loading fails', async () => {
    loadDashboardSecondaryDataActionMock.mockResolvedValue({
      message: 'Chargement impossible.',
      status: 'error',
    });

    render(<DashboardDeferredSections currency="EUR" />);

    expect(await screen.findByText('Données indisponibles')).not.toBeNull();
    expect(screen.getByText('Chargement impossible.')).not.toBeNull();
  });
});
