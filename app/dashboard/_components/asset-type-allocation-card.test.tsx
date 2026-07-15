import { beforeAll, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen, within } from '@testing-library/react';

import { AssetTypeAllocationCard } from './asset-type-allocation-card';

describe('AssetTypeAllocationCard', () => {
  beforeAll(() => {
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
              percentage: 25,
              totalValue: '1500.00',
            },
            {
              detail: 'Actifs numériques',
              family: 'crypto',
              label: 'Crypto',
              percentage: 8.3333,
              totalValue: '500.00',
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
              percentage: 25,
              symbol: 'AI',
              totalValue: '1500.00',
            },
            {
              assetType: 'CRYPTO',
              detail: null,
              family: 'crypto',
              id: 'crypto:btc',
              isin: null,
              label: 'Bitcoin',
              percentage: 8.3333,
              symbol: 'BTC',
              totalValue: '500.00',
            },
          ],
          totalSupportCount: 3,
          totalValue: 6000,
        }}
      />,
    );

    expect(screen.getByText('Par classe d’actifs')).toBeInTheDocument();
    expect(screen.getByText('6 000,00 €')).toBeInTheDocument();

    expect(
      screen.getByRole('img', {
        name: 'Graphique de répartition par classe d’actifs',
      }),
    ).toBeInTheDocument();

    const allocationList = screen.getByLabelText(
      'Classes d’actifs dans la répartition',
    );
    const families = within(allocationList).getAllByRole('button');

    expect(families).toHaveLength(3);
    expect(within(families[0]!).getByText('ETF')).toBeInTheDocument();
    expect(within(families[1]!).getByText('Actions')).toBeInTheDocument();
    expect(within(families[2]!).getByText('Crypto')).toBeInTheDocument();
    const legend = screen.getByLabelText(
      'Légende de la répartition par classe d’actifs',
    );
    expect(within(legend).getByText('Crypto')).toBeInTheDocument();

    const supportList = screen.getAllByRole('list', {
      name: 'Supports ETF dans la répartition',
    })[0]!;
    expect(
      within(supportList).getByText('Amundi MSCI World'),
    ).toBeInTheDocument();
    expect(
      within(supportList).getByText('ETF · CW8 · LU1681043599'),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('meter').length).toBeGreaterThanOrEqual(2);
  });

  it('opens selected family details in a mobile drawer', () => {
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

    const detailButtons = screen.getAllByRole('button', {
      name: 'Voir le détail',
    });
    fireEvent.click(detailButtons[1]!);

    expect(
      screen.getByRole('heading', { name: 'Actions' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Fermer le détail Actions' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Valeur')).toBeInTheDocument();
    expect(screen.getByText('Part')).toBeInTheDocument();
    expect(
      screen.getAllByRole('list', {
        name: 'Supports Actions dans la répartition',
      }).length,
    ).toBeGreaterThan(0);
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

    expect(screen.getAllByText('Liquidités').length).toBeGreaterThan(0);
    expect(screen.getAllByText('PEA Core').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Liquidités · PEA').length).toBeGreaterThan(0);
    expect(screen.getAllByText('CTO Income').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Liquidités · CTO').length).toBeGreaterThan(0);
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
      screen.getAllByText(/3 supports regroupés dans “Autres supports”/).length,
    ).toBeGreaterThan(0);
    expect(
      screen
        .getAllByRole('list', {
          name: 'Supports ETF dans la répartition',
        })[0]!
        .closest('[data-slot="scroll-area"]'),
    ).toHaveClass('max-h-[24rem]');
    expect(
      screen
        .getAllByRole('list', {
          name: 'Supports ETF dans la répartition',
        })[0]!
        .closest('[data-slot="scroll-area-viewport"]'),
    ).toHaveClass('overscroll-auto');
  });
});
