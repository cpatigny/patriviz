import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
} from '@/lib/constants/portfolio';
import type { PortfolioPositionHoldingSummary } from '@/lib/types/portfolio';

import { PositionsSection } from './positions-section';

jest.mock('./account-position-valuation-chart', () => ({
  AccountPositionValuationChart: () => (
    <div data-testid="account-position-valuation-chart" />
  ),
}));
jest.mock('./add-portfolio-position-dialog', () => ({
  AddPortfolioPositionDialog: () => <button>Ajouter une position</button>,
}));
jest.mock('./archive-portfolio-position-button', () => ({
  ArchivePortfolioPositionButton: () => <button>Archiver</button>,
}));
jest.mock('./portfolio-position-row-actions', () => ({
  PortfolioPositionRowActions: () => <button>Actions</button>,
}));

describe('PositionsSection', () => {
  it('suggests archiving active positions sold or cleared through history', () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        accountValuationTimeline={[]}
        currency="EUR"
        latestPositionValuations={new Map()}
        positions={[
          positionFixture,
          {
            ...positionFixture,
            holdingValue: '0.00000000',
            id: 'position-sold',
            label: 'Air Liquide',
          },
        ]}
      />,
    );

    expect(
      screen.getAllByText(
        'Position soldée. Archivez-la si elle ne doit plus apparaître dans le suivi courant.',
      ).length,
    ).toBeGreaterThan(0);
  });

  it('does not suggest archiving positions without operation history', () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        accountValuationTimeline={[]}
        currency="EUR"
        latestPositionValuations={new Map()}
        positions={[
          {
            ...positionFixture,
            hasLinkedHistory: false,
            holdingValue: '0.00000000',
            id: 'position-scripted',
            label: 'Scripted position',
          },
        ]}
      />,
    );

    expect(
      screen.queryByText(
        'Position soldée. Archivez-la si elle ne doit plus apparaître dans le suivi courant.',
      ),
    ).not.toBeInTheDocument();
  });

  it('shows type-specific metadata for French portfolio instruments', () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.brokerage}
        accountValuationTimeline={[]}
        currency="EUR"
        latestPositionValuations={new Map()}
        positions={[
          {
            ...positionFixture,
            assetType: 'SCPI',
            holdingMetric: 'AMOUNT',
            holdingValue: '5000.00',
            label: 'SCPI Corum Origin',
            scpiSharePrice: '1135.00',
            scpiWithdrawalPrice: '1021.50',
          },
        ]}
      />,
    );

    expect(document.body).toHaveTextContent('Souscription');
    expect(document.body).toHaveTextContent('1 135,00 €');
    expect(document.body).toHaveTextContent('Retrait');
    expect(document.body).toHaveTextContent('1 021,50 €');
  });

  it('shows labeled metadata for asset-family specific fields', () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.brokerage}
        accountValuationTimeline={[]}
        currency="EUR"
        latestPositionValuations={new Map()}
        positions={[
          {
            ...positionFixture,
            assetType: PORTFOLIO_POSITION_ASSET_TYPES.bond,
            bondCouponRate: '2.4500',
            bondIssuer: 'État français',
            bondMaturityDate: new Date('2034-05-25T00:00:00.000Z'),
            bondNominalValue: '1000.00',
            id: 'position-bond',
            label: 'OAT 2034',
            symbol: null,
          },
          {
            ...positionFixture,
            assetType: PORTFOLIO_POSITION_ASSET_TYPES.crypto,
            cryptoCustody: 'Ledger',
            cryptoNetwork: 'Bitcoin',
            id: 'position-crypto',
            label: 'Bitcoin',
            symbol: 'BTC',
          },
          {
            ...positionFixture,
            assetType: PORTFOLIO_POSITION_ASSET_TYPES.opcvm,
            fundProvider: 'Amundi',
            fundShareClass: 'Part C',
            holdingMetric: 'AMOUNT',
            holdingValue: '12000.00',
            id: 'position-fund',
            label: 'Amundi Obligations',
            symbol: null,
          },
        ]}
      />,
    );

    expect(document.body).toHaveTextContent('Émetteur');
    expect(document.body).toHaveTextContent('État français');
    expect(document.body).toHaveTextContent('Nominal');
    expect(document.body).toHaveTextContent('1 000,00 €');
    expect(document.body).toHaveTextContent('Coupon');
    expect(document.body).toHaveTextContent('2,45 %');
    expect(document.body).toHaveTextContent('Échéance');
    expect(document.body).toHaveTextContent('25/05/2034');
    expect(document.body).toHaveTextContent('Réseau');
    expect(document.body).toHaveTextContent('Bitcoin');
    expect(document.body).toHaveTextContent('Conservation');
    expect(document.body).toHaveTextContent('Ledger');
    expect(document.body).toHaveTextContent('Société de gestion');
    expect(document.body).toHaveTextContent('Amundi');
    expect(document.body).toHaveTextContent('Classe / support');
    expect(document.body).toHaveTextContent('Part C');
  });

  it('groups followed positions by practical asset family', () => {
    render(
      <PositionsSection
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.brokerage}
        accountValuationTimeline={[]}
        currency="EUR"
        latestPositionValuations={new Map()}
        positions={[
          {
            ...positionFixture,
            assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
            id: 'position-stock',
            label: 'Air Liquide',
          },
          {
            ...positionFixture,
            assetType: PORTFOLIO_POSITION_ASSET_TYPES.opcvm,
            holdingMetric: 'AMOUNT',
            holdingValue: '12000.00',
            id: 'position-opcvm',
            label: 'Moneta Multi Caps',
          },
          {
            ...positionFixture,
            assetType: PORTFOLIO_POSITION_ASSET_TYPES.scpi,
            holdingMetric: 'AMOUNT',
            holdingValue: '5000.00',
            id: 'position-scpi',
            label: 'Corum Origin',
          },
          {
            ...positionFixture,
            assetType: PORTFOLIO_POSITION_ASSET_TYPES.bond,
            id: 'position-bond',
            label: 'OAT 2034',
          },
          {
            ...positionFixture,
            assetType: PORTFOLIO_POSITION_ASSET_TYPES.crypto,
            id: 'position-crypto',
            label: 'Bitcoin',
          },
          {
            ...positionFixture,
            assetType: PORTFOLIO_POSITION_ASSET_TYPES.cash,
            holdingMetric: 'AMOUNT',
            holdingValue: '1500.00',
            id: 'position-cash',
            label: 'Liquidités CTO',
          },
        ]}
      />,
    );

    expect(
      screen.getByRole('heading', { name: 'Titres cotés' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Fonds et supports' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Immobilier papier' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Obligations' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Crypto-actifs' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Autres et liquidités' }),
    ).toBeInTheDocument();
  });
});

const positionFixture: PortfolioPositionHoldingSummary = {
  assetType: 'STOCK',
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  hasLinkedHistory: true,
  holdingMetric: 'QUANTITY',
  holdingValue: '10.00000000',
  id: 'position-world',
  isin: null,
  label: 'Amundi MSCI World',
  symbol: 'CW8',
  updatedAt: new Date('2026-01-01T00:00:00.000Z'),
};
