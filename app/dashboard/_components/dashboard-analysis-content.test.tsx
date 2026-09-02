import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import {
  demoDashboardKpiData,
  demoDashboardSecondaryData,
} from '@/app/demo/demo-dashboard-data';
import {
  DashboardKpiDetailsView,
  DashboardUnrealizedGainsView,
} from './dashboard-deferred-sections';

jest.mock('../_services/dashboard-server-data', () => ({
  loadDashboardKpiServerData: jest.fn(),
  loadDashboardSecondaryServerData: jest.fn(),
}));

jest.mock('./dashboard-deferred-sections-charts', () => ({
  DashboardUnrealizedGainEvolutionChart: () => (
    <div>Courbe des plus-values</div>
  ),
}));

describe('dashboard analysis content', () => {
  it('shows gross, estimated net and account contributors in unrealized gains', () => {
    render(
      <DashboardUnrealizedGainsView
        currency="EUR"
        data={demoDashboardSecondaryData}
        kpiData={demoDashboardKpiData}
      />,
    );

    expect(screen.getByText('Plus-value brute')).toBeInTheDocument();
    expect(screen.getByText('Net estimé')).toBeInTheDocument();
    expect(screen.getByText('Principaux comptes')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Voir par compte' }),
    ).toBeVisible();
    expect(screen.getByText('PEA Bourse Direct')).toBeInTheDocument();
    expect(screen.getByText('Assurance-vie Linxea Spirit')).toBeInTheDocument();
  });

  it('makes tax coverage and per-account estimates visible', () => {
    render(
      <DashboardKpiDetailsView currency="EUR" kpiData={demoDashboardKpiData} />,
    );

    expect(screen.getByText('Valeur brute')).toBeInTheDocument();
    expect(screen.getByText('Valeur nette estimée')).toBeInTheDocument();
    expect(screen.getByText('Impact fiscal estimé')).toBeInTheDocument();
    expect(screen.getByText('Couverture fiscale')).toBeInTheDocument();
    expect(screen.getByText('6 comptes calculés sur 6')).toBeInTheDocument();
    expect(screen.getByText('CTO Fortuneo')).toBeInTheDocument();
    expect(screen.queryByText('Composition')).not.toBeInTheDocument();
  });
});
