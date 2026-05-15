import { describe, expect, it } from '@jest/globals';
import { render, screen, within } from '@testing-library/react';

import { PORTFOLIO_POSITION_ASSET_TYPES } from '@/lib/constants/portfolio';
import type {
  PortfolioPositionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';

import { AssetTypeAllocationCard } from './asset-type-allocation-card';

describe('AssetTypeAllocationCard', () => {
  it('renders latest position values grouped by practical asset family', () => {
    render(
      <AssetTypeAllocationCard
        currency="EUR"
        positions={positionsFixture}
        valuationSnapshots={valuationSnapshotsFixture}
      />,
    );

    expect(screen.getByText('Valeur par type d’actif')).toBeInTheDocument();
    expect(screen.getByText('10 000,00 €')).toBeInTheDocument();

    const allocationList = screen.getByRole('list', {
      name: 'Types d’actifs dans la répartition',
    });
    const rows = within(allocationList).getAllByRole('listitem');

    expect(rows).toHaveLength(6);
    expect(within(rows[0]!).getByText('ETF')).toBeInTheDocument();
    expect(
      within(rows[0]!).getByText('Trackers indiciels'),
    ).toBeInTheDocument();
    expect(within(rows[0]!).getByText('40 %')).toBeInTheDocument();
    expect(within(rows[1]!).getByText('Actions')).toBeInTheDocument();
    expect(within(rows[1]!).getByText('20 %')).toBeInTheDocument();
    expect(within(rows[2]!).getByText('Fonds')).toBeInTheDocument();
    expect(
      within(rows[2]!).getByText('Fonds, OPCVM, SICAV, FCP'),
    ).toBeInTheDocument();
    expect(within(rows[3]!).getByText('Immobilier papier')).toBeInTheDocument();
    expect(within(rows[4]!).getByText('Obligations')).toBeInTheDocument();
    expect(within(rows[5]!).getByText('Crypto')).toBeInTheDocument();
    expect(screen.queryByText('Solde bancaire')).not.toBeInTheDocument();
    expect(screen.getAllByRole('meter')).toHaveLength(6);
  });

  it('renders an empty state without position valuations', () => {
    render(
      <AssetTypeAllocationCard
        currency="EUR"
        positions={[]}
        valuationSnapshots={[]}
      />,
    );

    expect(
      screen.getByText(/Ajoutez des valorisations sur vos positions/i),
    ).toBeInTheDocument();
  });
});

const positionsFixture: PortfolioPositionSummary[] = [
  createPosition('position-etf', PORTFOLIO_POSITION_ASSET_TYPES.etf),
  createPosition('position-stock', PORTFOLIO_POSITION_ASSET_TYPES.stock),
  createPosition('position-fund', PORTFOLIO_POSITION_ASSET_TYPES.opcvm),
  createPosition('position-scpi', PORTFOLIO_POSITION_ASSET_TYPES.scpi),
  createPosition('position-bond', PORTFOLIO_POSITION_ASSET_TYPES.bond),
  createPosition('position-crypto', PORTFOLIO_POSITION_ASSET_TYPES.crypto),
  createPosition('position-cash', PORTFOLIO_POSITION_ASSET_TYPES.cash),
];

const valuationSnapshotsFixture: PortfolioValuationSnapshotSummary[] = [
  createSnapshot('snapshot-etf', 'position-etf', '4000.00'),
  createSnapshot('snapshot-stock', 'position-stock', '2000.00'),
  createSnapshot('snapshot-fund', 'position-fund', '1500.00'),
  createSnapshot('snapshot-scpi', 'position-scpi', '1000.00'),
  createSnapshot('snapshot-bond', 'position-bond', '900.00'),
  createSnapshot('snapshot-crypto', 'position-crypto', '600.00'),
  createSnapshot('snapshot-cash', 'position-cash', '5000.00', 'CASH'),
];

function createPosition(
  id: string,
  assetType: PortfolioPositionSummary['assetType'],
): PortfolioPositionSummary {
  return {
    assetType,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    id,
    isin: null,
    label: id,
    symbol: null,
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  };
}

function createSnapshot(
  id: string,
  portfolioPositionId: string,
  value: string,
  positionAssetType: PortfolioValuationSnapshotSummary['positionAssetType'] = 'ETF',
): PortfolioValuationSnapshotSummary {
  return {
    createdAt: new Date('2026-05-02T00:00:00.000Z'),
    id,
    portfolioPositionId,
    positionAssetType,
    positionLabel: portfolioPositionId,
    positionSymbol: null,
    source: 'MANUAL',
    updatedAt: new Date('2026-05-02T00:00:00.000Z'),
    valuedAt: new Date('2026-05-02T00:00:00.000Z'),
    value,
  };
}
