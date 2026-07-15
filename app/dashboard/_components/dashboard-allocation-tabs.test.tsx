import { describe, expect, it } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';

import { mockResizeObserver } from '@/tests/support/dom';
import type { DashboardAllocationServerData } from '../_services/dashboard-server-data';

import { DashboardAllocationTabs } from './dashboard-allocation-tabs';

describe('DashboardAllocationTabs', () => {
  it('shows asset-class allocation by default and only one allocation view at a time', () => {
    mockResizeObserver();

    render(
      <DashboardAllocationTabs
        accountCta={{
          description: 'Gérez les comptes qui alimentent les graphiques.',
          href: '/accounts',
          label: 'Voir les comptes',
          title: 'Comptes suivis',
        }}
        currency="EUR"
        data={createAllocationData()}
      />,
    );

    expect(
      screen.getByRole('tab', { name: /Par classe d’actifs/u }),
    ).toHaveAttribute('aria-selected', 'true');
    expect(screen.getAllByText('Actions').length).toBeGreaterThan(0);
    expect(screen.queryByText('Compte-titres')).not.toBeInTheDocument();
    expect(screen.queryByText('Bourse')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /Par compte/u }));

    expect(screen.getByText('Compte-titres')).toBeVisible();
    expect(screen.queryByText('Actions')).not.toBeInTheDocument();
    expect(screen.queryByText('Bourse')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /Par enveloppe/u }));

    expect(screen.getByText('Bourse')).toBeVisible();
    expect(screen.queryByText('Actions')).not.toBeInTheDocument();
    expect(screen.queryByText('Compte-titres')).not.toBeInTheDocument();
  });

  it('keeps an explicit empty state for each allocation view', () => {
    render(
      <DashboardAllocationTabs
        accountCta={{
          description: 'Gérez les comptes qui alimentent les graphiques.',
          href: '/accounts',
          label: 'Voir les comptes',
          title: 'Comptes suivis',
        }}
        currency="EUR"
        data={{
          accountAllocation: {
            hasValuationData: false,
            rows: [],
            totalValue: 0,
          },
          accountTypeAllocation: {
            hasValuationData: false,
            rows: [],
            totalValue: 0,
          },
          assetTypeAllocation: {
            families: [],
            hiddenSupportCount: 0,
            supports: [],
            totalSupportCount: 0,
            totalValue: 0,
          },
        }}
      />,
    );

    expect(
      screen.getByText(/répartition par type d’actif/u),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /Par compte/u }));
    expect(
      screen.getByText(/voir sa place dans votre patrimoine/u),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /Par enveloppe/u }));
    expect(
      screen.getByText(/répartition par type de compte/u),
    ).toBeInTheDocument();
  });
});

function createAllocationData(): DashboardAllocationServerData {
  return {
    accountAllocation: {
      hasValuationData: true,
      rows: [
        {
          detail: 'Titres et supports',
          id: 'account-cto',
          label: 'Compte-titres',
          percentage: 100,
          totalValue: 1000,
        },
      ],
      totalValue: 1000,
    },
    accountTypeAllocation: {
      hasValuationData: true,
      rows: [
        {
          color: '#2dd4bf',
          detail: 'PEA, CTO',
          family: 'brokerage' as const,
          label: 'Bourse',
          percentage: 100,
          totalValue: 1000,
        },
      ],
      totalValue: 1000,
    },
    assetTypeAllocation: {
      families: [
        {
          detail: 'Supports cotés',
          family: 'stocks',
          label: 'Actions',
          percentage: 100,
          totalValue: '1000.00',
        },
      ],
      hiddenSupportCount: 0,
      supports: [
        {
          assetType: 'STOCK',
          detail: 'Compte-titres',
          family: 'stocks',
          id: 'support-stock',
          isin: null,
          label: 'Action test',
          percentage: 100,
          symbol: 'TEST',
          totalValue: '1000.00',
        },
      ],
      totalSupportCount: 1,
      totalValue: 1000,
    },
  };
}
