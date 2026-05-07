import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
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
        positionShells={[]}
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
        positionShells={[]}
      />,
    );

    expect(
      screen.queryByText(
        'Position soldée. Archivez-la si elle ne doit plus apparaître dans le suivi courant.',
      ),
    ).not.toBeInTheDocument();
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
