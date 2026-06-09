import { describe, expect, it } from '@jest/globals';
import { render, screen, within } from '@testing-library/react';

import { AssetTypeAllocationCard } from './asset-type-allocation-card';

describe('AssetTypeAllocationCard', () => {
  it('renders hierarchical asset families and support rows', () => {
    render(
      <AssetTypeAllocationCard
        currency="EUR"
        allocation={{
          families: [
            {
              detail: 'Trackers indiciels',
              family: 'etf',
              label: 'ETF',
              percentage: 66.6667,
              totalValue: '4000.00',
            },
            {
              detail: 'Actions cotées',
              family: 'stocks',
              label: 'Actions',
              percentage: 33.3333,
              totalValue: '2000.00',
            },
          ],
          hiddenSupportCount: 0,
          supports: [
            {
              assetType: 'ETF',
              detail: null,
              family: 'etf',
              id: 'isin:LU1681043599',
              isin: 'LU1681043599',
              label: 'Amundi MSCI World',
              percentage: 66.6667,
              symbol: 'CW8',
              totalValue: '4000.00',
            },
            {
              assetType: 'STOCK',
              detail: null,
              family: 'stocks',
              id: 'isin:FR0000120073',
              isin: 'FR0000120073',
              label: 'Air Liquide',
              percentage: 33.3333,
              symbol: 'AI',
              totalValue: '2000.00',
            },
          ],
          totalSupportCount: 2,
          totalValue: 6000,
        }}
      />,
    );

    expect(screen.getByText('Valeur par type d’actif')).toBeInTheDocument();
    expect(screen.getByText('6 000,00 €')).toBeInTheDocument();

    const allocationList = screen.getByRole('list', {
      name: 'Familles et supports dans la répartition',
    });
    const families = within(allocationList).getAllByRole('listitem');

    expect(families).toHaveLength(2);
    expect(within(families[0]!).getByText('ETF')).toBeInTheDocument();
    expect(
      within(families[0]!).getByText('Amundi MSCI World'),
    ).toBeInTheDocument();
    expect(
      within(families[0]!).getByText('ETF · CW8 · LU1681043599'),
    ).toBeInTheDocument();
    expect(within(families[1]!).getByText('Actions')).toBeInTheDocument();
    expect(within(families[1]!).getByText('Air Liquide')).toBeInTheDocument();
    expect(screen.getAllByRole('meter')).toHaveLength(2);
  });

  it('renders an empty state without asset allocation', () => {
    render(
      <AssetTypeAllocationCard
        currency="EUR"
        allocation={{
          families: [],
          hiddenSupportCount: 0,
          supports: [],
          totalSupportCount: 0,
          totalValue: 0,
        }}
      />,
    );

    expect(
      screen.getByText(/Ajoutez des valorisations sur vos supports/i),
    ).toBeInTheDocument();
  });

  it('renders account-level cash details under liquidities', () => {
    render(
      <AssetTypeAllocationCard
        currency="EUR"
        allocation={{
          families: [
            {
              detail: 'Solde espèces disponible',
              family: 'cash',
              label: 'Liquidités',
              percentage: 100,
              totalValue: '73527.10',
            },
          ],
          hiddenSupportCount: 0,
          supports: [
            {
              assetType: 'CASH',
              detail: 'PEA',
              family: 'cash',
              id: 'cash:account-pea',
              isin: null,
              label: 'PEA Core',
              percentage: 70,
              symbol: null,
              totalValue: '51468.97',
            },
            {
              assetType: 'CASH',
              detail: 'CTO',
              family: 'cash',
              id: 'cash:account-cto',
              isin: null,
              label: 'CTO Income',
              percentage: 30,
              symbol: null,
              totalValue: '22058.13',
            },
          ],
          totalSupportCount: 2,
          totalValue: 73527.1,
        }}
      />,
    );

    expect(screen.getByText('Liquidités')).toBeInTheDocument();
    expect(screen.getByText('PEA Core')).toBeInTheDocument();
    expect(screen.getByText('Liquidités · PEA')).toBeInTheDocument();
    expect(screen.getByText('CTO Income')).toBeInTheDocument();
    expect(screen.getByText('Liquidités · CTO')).toBeInTheDocument();
  });

  it('uses a scroll area and displays the hidden support summary', () => {
    render(
      <AssetTypeAllocationCard
        currency="EUR"
        allocation={{
          families: [
            {
              detail: 'Trackers indiciels',
              family: 'etf',
              label: 'ETF',
              percentage: 100,
              totalValue: '10000.00',
            },
          ],
          hiddenSupportCount: 3,
          supports: [
            {
              assetType: 'ETF',
              detail: null,
              family: 'etf',
              id: 'isin:LU1681043599',
              isin: 'LU1681043599',
              label: 'Amundi MSCI World',
              percentage: 80,
              symbol: 'CW8',
              totalValue: '8000.00',
            },
            {
              assetType: 'CASH',
              detail: null,
              family: 'other',
              id: 'other-supports',
              isin: null,
              label: 'Autres supports',
              percentage: 20,
              symbol: null,
              totalValue: '2000.00',
            },
          ],
          totalSupportCount: 53,
          totalValue: 10000,
        }}
      />,
    );

    expect(
      screen.getByText(/3 supports regroupés dans “Autres supports”/),
    ).toBeInTheDocument();
    expect(screen.getByText('Autres supports')).toBeInTheDocument();
    expect(
      screen
        .getByRole('list', {
          name: 'Familles et supports dans la répartition',
        })
        .closest('[data-slot="scroll-area"]'),
    ).toHaveClass('max-h-[32rem]');
  });
});
