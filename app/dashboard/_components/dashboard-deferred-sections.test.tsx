import { render, screen } from '@testing-library/react';
import type { ProfileSummary } from '@/lib/auth/profile';
import type * as DashboardDeferredSectionsModule from './dashboard-deferred-sections';

const loadDashboardSecondaryServerDataMock = jest.fn();
const captureServerErrorMock = jest.fn();
const mockAnnualPerformanceSection = jest.fn(() => (
  <div>Performance annuelle chargée</div>
));
const mockDashboardDeferredSectionsClient = jest.fn((props: unknown) => {
  void props;

  return <section>Graphiques différés</section>;
});

jest.mock('../_services/dashboard-server-data', () => ({
  loadDashboardSecondaryServerData: loadDashboardSecondaryServerDataMock,
}));

jest.mock('@/lib/observability/server-error-tracking', () => ({
  captureServerError: captureServerErrorMock,
}));

jest.mock('@/components/portfolio/annual-performance-section', () => ({
  AnnualPerformanceSection: mockAnnualPerformanceSection,
}));

jest.mock('./dashboard-deferred-sections-client', () => ({
  DashboardDeferredSectionsClient: (props: unknown) =>
    mockDashboardDeferredSectionsClient(props),
}));

const { DashboardDeferredSections, DashboardDeferredSectionsLoading } =
  jest.requireActual(
    './dashboard-deferred-sections',
  ) as typeof DashboardDeferredSectionsModule;

describe('DashboardDeferredSections', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders loading cards for the route Suspense fallback', () => {
    render(<DashboardDeferredSectionsLoading currency="EUR" />);

    expect(screen.getByText('Évolution du patrimoine')).not.toBeNull();
    expect(screen.getByText('Apports nets et patrimoine total')).not.toBeNull();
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

  it('passes loaded server data to the deferred client bundle', async () => {
    const data = {
      annualPerformanceRows: [{ label: '2026', year: 2026 }],
      capitalInvestmentTimeline: [{ valuedAt: new Date('2026-01-01') }],
      investmentValueTimeline: [{ valuedAt: new Date('2026-01-01') }],
      wealthTimeline: [{ valuedAt: new Date('2026-01-01') }],
    };
    const profile = createProfile();
    loadDashboardSecondaryServerDataMock.mockResolvedValue(data);

    render(
      await DashboardDeferredSections({
        currency: 'EUR',
        profile,
      }),
    );

    expect(loadDashboardSecondaryServerDataMock).toHaveBeenCalledWith(profile);
    expect(mockDashboardDeferredSectionsClient).toHaveBeenCalledWith({
      currency: 'EUR',
      data,
    });
    expect(screen.getByText('Graphiques différés')).not.toBeNull();
  });

  it('renders a stable error state when deferred loading fails', async () => {
    loadDashboardSecondaryServerDataMock.mockRejectedValue(
      new Error('load failed'),
    );

    render(
      await DashboardDeferredSections({
        currency: 'EUR',
        profile: createProfile(),
      }),
    );

    expect(screen.getByText('Données indisponibles')).not.toBeNull();
    expect(captureServerErrorMock).toHaveBeenCalledWith(
      expect.any(Error),
      expect.objectContaining({
        operation: 'load_dashboard_secondary_data',
      }),
    );
  });
});

function createProfile(): ProfileSummary {
  return {
    displayName: null,
    id: 'profile-1',
    taxCapitalLossCarryforwardAmount: null,
    taxCapitalLossCarryforwards: [],
    taxCapitalLossCarryforwardTaxYear: null,
    taxHouseholdStatus: null,
    taxMarginalIncomeRate: null,
  };
}
