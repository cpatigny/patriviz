import { beforeAll, describe, expect, it } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';

import type {
  PortfolioPositionHoldingSummary,
  PortfolioPositionSummary,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';

import { ValuationHistorySection } from './valuations-section';

jest.mock('./add-portfolio-position-dialog', () => ({
  AddPortfolioPositionDialog: () => <button>Ajouter un support</button>,
}));
jest.mock('./add-portfolio-valuation-dialog', () => ({
  AddPortfolioValuationDialog: ({
    initialValuedAt,
    positions,
    triggerLabel = 'Ajouter des valorisations',
  }: {
    initialValuedAt?: string;
    positions: PortfolioPositionSummary[];
    triggerLabel?: string;
  }) => (
    <div>
      <button>{triggerLabel}</button>
      {initialValuedAt ? (
        <>
          <span data-testid="completion-date">{initialValuedAt}</span>
          <span data-testid="completion-positions">
            {positions.map((position) => position.label).join(', ')}
          </span>
        </>
      ) : null}
    </div>
  ),
}));
jest.mock('./portfolio-import-dialog', () => ({
  PortfolioImportDialog: ({ triggerLabel = 'Importer' }) => (
    <button>{triggerLabel}</button>
  ),
}));
jest.mock('./portfolio-valuation-row-actions', () => ({
  PortfolioValuationRowActions: () => <button>Actions</button>,
}));

describe('ValuationHistorySection', () => {
  beforeAll(() => {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: (query: string) => ({
        addEventListener: () => undefined,
        addListener: () => undefined,
        dispatchEvent: () => false,
        matches: false,
        media: query,
        onchange: null,
        removeEventListener: () => undefined,
        removeListener: () => undefined,
      }),
    });
  });

  it('explains how valuations feed account calculations', () => {
    render(
      <ValuationHistorySection
        accountId="account-1"
        accountKind="PEA"
        currency="EUR"
        positions={positionsFixture}
        valuationSnapshots={[valuationSnapshotFixture]}
      />,
    );

    expect(
      screen.getByRole('heading', { name: 'Historique des valorisations' }),
    ).toBeVisible();
    expect(screen.getByText(/graphiques et la performance/i)).toBeVisible();
  });

  it('uses balance wording in the empty valuation guidance', () => {
    render(
      <ValuationHistorySection
        accountId="account-1"
        accountKind="LIVRET_A"
        currency="EUR"
        positions={[positionsFixture[0]!]}
        valuationSnapshots={[]}
      />,
    );

    expect(screen.getByText(/devient la référence du compte/i)).toBeVisible();
  });

  it('uses full-width mobile actions when the valuation history is empty', () => {
    render(
      <ValuationHistorySection
        accountId="account-1"
        accountKind="PEA"
        currency="EUR"
        positions={positionsFixture}
        valuationSnapshots={[]}
      />,
    );

    const importButton = screen.getByRole('button', {
      name: 'Importer des valorisations',
    });

    expect(importButton.parentElement).toHaveClass('w-full');
    expect(importButton.parentElement).toHaveClass('flex-col');
  });

  it('keeps valuation data and actions in independently bounded phone cards', () => {
    render(
      <ValuationHistorySection
        accountId="account-1"
        accountKind="PEA"
        currency="EUR"
        positions={positionsFixture}
        valuationSnapshots={[valuationSnapshotFixture]}
      />,
    );

    expect(screen.getByRole('table')).toBeVisible();
    expect(screen.getAllByRole('button', { name: 'Actions' }).length).toBe(2);

    const mobileValue = screen
      .getAllByText(valuationSnapshotFixture.positionLabel)
      .find((item) => item.closest('div[class*="min-[75rem]:hidden"]'));

    expect(mobileValue).toHaveClass('text-foreground');
    expect(mobileValue?.closest('article')).toHaveClass(
      'rounded-xl',
      'border',
      'border-border',
      'bg-card',
    );
  });

  it('offers to complete a partial valuation date with only missing positions', () => {
    render(
      <ValuationHistorySection
        accountId="account-1"
        accountKind="PEA"
        currency="EUR"
        positions={positionsFixture}
        transactions={[
          createTransaction({
            amount: '1000.00',
            executedAt: new Date('2026-01-01T00:00:00.000Z'),
            id: 'transaction-world',
            portfolioPositionId: 'position-world',
            quantity: '10.00000000',
          }),
          createTransaction({
            amount: '500.00',
            executedAt: new Date('2026-01-01T00:00:00.000Z'),
            id: 'transaction-small-cap',
            portfolioPositionId: 'position-small-cap',
            quantity: '5.00000000',
          }),
        ]}
        valuationSnapshots={[valuationSnapshotFixture]}
      />,
    );

    expect(
      screen.getAllByText('Valorisation incomplète').length,
    ).toBeGreaterThan(0);
    expect(screen.getAllByText(/Amundi Small Cap/i).length).toBeGreaterThan(0);
    expect(
      screen.getAllByRole('button', { name: /Compléter cette date/i }).length,
    ).toBeGreaterThan(0);
    expect(screen.getAllByTestId('completion-date')[0]).toHaveTextContent(
      '2026-05-02',
    );
    expect(screen.getAllByTestId('completion-positions')[1]).toHaveTextContent(
      'Amundi Small Cap',
    );
  });

  it('does not mark older valuations incomplete for positions first valued later', () => {
    render(
      <ValuationHistorySection
        accountId="account-1"
        accountKind="PEA"
        currency="EUR"
        positions={positionsFixture}
        valuationSnapshots={[
          valuationSnapshotFixture,
          createValuationSnapshot({
            id: 'snapshot-world-later',
            portfolioPositionId: 'position-world',
            positionLabel: 'Amundi MSCI World',
            valuedAt: new Date('2026-06-02T00:00:00.000Z'),
            value: '1100.00',
          }),
          createValuationSnapshot({
            id: 'snapshot-small-cap-later',
            portfolioPositionId: 'position-small-cap',
            positionLabel: 'Amundi Small Cap',
            valuedAt: new Date('2026-06-02T00:00:00.000Z'),
            value: '600.00',
          }),
        ]}
      />,
    );

    expect(
      screen.queryByText('Valorisation incomplète'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Compléter cette date/i }),
    ).not.toBeInTheDocument();
  });

  it('can warn about archived positions that were expected historically', () => {
    render(
      <ValuationHistorySection
        accountId="account-1"
        accountKind="PEA"
        coveragePositions={[
          positionsFixture[0]!,
          {
            ...positionsFixture[1]!,
            id: 'archived-position',
            isArchived: true,
            label: 'Ancienne ligne archivée',
          },
        ]}
        currency="EUR"
        positions={[positionsFixture[0]!]}
        transactions={[
          createTransaction({
            amount: '1000.00',
            executedAt: new Date('2026-01-01T00:00:00.000Z'),
            id: 'transaction-world',
            portfolioPositionId: 'position-world',
            quantity: '10.00000000',
          }),
          createTransaction({
            amount: '500.00',
            executedAt: new Date('2026-01-01T00:00:00.000Z'),
            id: 'transaction-archived',
            portfolioPositionId: 'archived-position',
            quantity: '5.00000000',
          }),
        ]}
        valuationSnapshots={[valuationSnapshotFixture]}
      />,
    );

    expect(
      screen.getAllByText('Valorisation incomplète').length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByText(/Ancienne ligne archivée/i).length,
    ).toBeGreaterThan(0);
  });

  it('does not show completion actions on read-only archived accounts', () => {
    render(
      <ValuationHistorySection
        accountId="account-1"
        accountKind="PEA"
        currency="EUR"
        positions={positionsFixture}
        readOnly
        valuationSnapshots={[valuationSnapshotFixture]}
      />,
    );

    expect(
      screen.queryByText('Valorisation incomplète'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Compléter cette date/i }),
    ).not.toBeInTheDocument();
  });

  it('shows type-aware valuation metadata in history rows', () => {
    render(
      <ValuationHistorySection
        accountId="account-1"
        accountKind="PEA"
        currency="EUR"
        positions={positionsFixture}
        valuationSnapshots={[
          valuationSnapshotFixture,
          {
            ...valuationSnapshotFixture,
            id: 'snapshot-scpi',
            portfolioPositionId: 'position-scpi',
            positionAssetType: 'SCPI',
            positionLabel: 'SCPI Corum Origin',
            positionSymbol: null,
            value: '5675.00',
          },
          {
            ...valuationSnapshotFixture,
            id: 'snapshot-bond',
            portfolioPositionId: 'position-bond',
            positionAssetType: 'BOND',
            positionLabel: 'OAT 2034',
            positionSymbol: null,
            value: '2500.00',
          },
        ]}
      />,
    );

    expect(screen.getAllByText('Valeur totale').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/ETF · CW8/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/^SCPI$/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/^Obligation$/i).length).toBeGreaterThan(0);
    expect(
      screen.queryByText(/valeur de marché totale|valeur totale des parts/i),
    ).not.toBeInTheDocument();
  });

  it('labels the valuation history section separately from the chart', () => {
    render(
      <ValuationHistorySection
        accountId="account-1"
        accountKind="PEA"
        currency="EUR"
        positions={positionsFixture}
        valuationSnapshots={[valuationSnapshotFixture]}
      />,
    );

    expect(
      screen.getByRole('heading', { name: 'Historique des valorisations' }),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Comprendre les valorisations' }),
    ).toBeVisible();
    fireEvent.click(
      screen.getByRole('button', { name: 'Comprendre les valorisations' }),
    );
    expect(screen.getByTestId('account-faq-active-topic')).toHaveTextContent(
      'Valorisations',
    );
    expect(
      screen.getByRole('button', {
        name: 'Pourquoi un achat ne suffit pas à connaître la valeur actuelle ?',
      }),
    ).toBeVisible();
  });

  it('hides actions and flags valuations linked to archived positions', () => {
    render(
      <ValuationHistorySection
        accountId="account-1"
        accountKind="PEA"
        currency="EUR"
        positions={positionsFixture}
        valuationSnapshots={[
          {
            ...valuationSnapshotFixture,
            id: 'snapshot-archived-position',
            portfolioPositionId: 'archived-position-1',
            positionLabel: 'SCPI Corum Origin',
            positionAssetType: 'SCPI',
            positionSymbol: null,
            value: '5675.00',
          },
        ]}
      />,
    );

    expect(document.body).toHaveTextContent('Support archivé');
    expect(
      screen.queryByRole('button', { name: 'Actions' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Support archivé' }),
    ).toBeNull();
  });

  it('does not offer manual position creation for bank savings without a balance', () => {
    render(
      <ValuationHistorySection
        accountId="account-1"
        accountKind="LIVRET_A"
        currency="EUR"
        positions={[]}
        valuationSnapshots={[]}
      />,
    );

    expect(
      screen.getByText('Aucun solde relevé pour le moment'),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Ajouter un support' }),
    ).not.toBeInTheDocument();
  });

  it('offers valuation creation for bank savings with an existing balance', () => {
    render(
      <ValuationHistorySection
        accountId="account-1"
        accountKind="LIVRET_A"
        currency="EUR"
        positions={[singleBalancePositionFixture]}
        valuationSnapshots={[]}
      />,
    );

    expect(
      screen.getByRole('button', { name: 'Ajouter un solde relevé' }),
    ).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Importer des valorisations' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Ajouter un support' }),
    ).not.toBeInTheDocument();
  });

  it('uses balance wording for bank-savings valuation history', () => {
    render(
      <ValuationHistorySection
        accountId="account-1"
        accountKind="LIVRET_A"
        currency="EUR"
        positions={[singleBalancePositionFixture]}
        valuationSnapshots={[
          {
            ...valuationSnapshotFixture,
            id: 'snapshot-balance',
            portfolioPositionId: singleBalancePositionFixture.id,
            positionAssetType: 'CASH',
            positionLabel: 'Solde du compte',
            positionSymbol: null,
            value: '1200.00',
          },
        ]}
      />,
    );

    expect(screen.getAllByText('Solde relevé').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Solde').length).toBeGreaterThan(0);
    expect(screen.queryByText(/support valorisé/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Liquidités ·/i)).not.toBeInTheDocument();
  });

  it('filters valuation history by search text', () => {
    render(
      <ValuationHistorySection
        accountId="account-1"
        accountKind="PEA"
        currency="EUR"
        positions={positionsFixture}
        valuationSnapshots={[
          valuationSnapshotFixture,
          {
            ...valuationSnapshotFixture,
            id: 'snapshot-small-cap',
            portfolioPositionId: 'position-small-cap',
            positionLabel: 'Amundi Small Cap',
            positionSymbol: null,
            valuedAt: new Date('2026-06-10T00:00:00.000Z'),
            value: '540.00',
          },
        ]}
      />,
    );

    fireEvent.change(screen.getByRole('searchbox', { name: 'Recherche' }), {
      target: { value: 'small cap' },
    });

    expect(document.body).toHaveTextContent('Amundi Small Cap');
    expect(document.body).not.toHaveTextContent('Amundi MSCI World');
    expect(
      screen.queryByText('Valorisation incomplète'),
    ).not.toBeInTheDocument();

    expect(screen.getByRole('button', { name: /Période/i })).toBeVisible();
  });

  it('shows a dedicated empty state when valuation filters match nothing', () => {
    render(
      <ValuationHistorySection
        accountId="account-1"
        accountKind="PEA"
        currency="EUR"
        positions={positionsFixture}
        valuationSnapshots={[valuationSnapshotFixture]}
      />,
    );

    fireEvent.change(screen.getByRole('searchbox', { name: 'Recherche' }), {
      target: { value: 'introuvable' },
    });

    expect(
      screen.getByText('Aucune valorisation ne correspond à votre recherche'),
    ).toBeVisible();
  });

  it('paginates valuation history by complete date groups', () => {
    render(
      <ValuationHistorySection
        accountId="account-1"
        accountKind="PEA"
        currency="EUR"
        positions={positionsFixture}
        valuationSnapshots={[
          createValuationSnapshot({
            id: 'snapshot-world-page-1',
            portfolioPositionId: 'position-world',
            positionLabel: 'Amundi MSCI World',
            valuedAt: new Date('2026-05-01T00:00:00.000Z'),
          }),
          createValuationSnapshot({
            id: 'snapshot-small-cap-page-1',
            portfolioPositionId: 'position-small-cap',
            positionLabel: 'Amundi Small Cap',
            positionSymbol: null,
            valuedAt: new Date('2026-05-01T00:00:00.000Z'),
          }),
          ...Array.from({ length: 5 }, (_, index) =>
            createValuationSnapshot({
              id: `snapshot-page-${index + 2}`,
              positionLabel: `Position page ${index + 2}`,
              valuedAt: new Date(Date.UTC(2026, 4, Math.min(index + 2, 28))),
            }),
          ),
        ]}
      />,
    );

    expect(screen.getByText('7 valorisations')).toBeVisible();
    expect(document.body).toHaveTextContent('Amundi MSCI World');
    expect(document.body).toHaveTextContent('Amundi Small Cap');
    expect(document.body).not.toHaveTextContent('Position page 4');

    fireEvent.click(screen.getByRole('button', { name: 'Page 2' }));

    expect(document.body).toHaveTextContent('Position page 4');
    expect(document.body).not.toHaveTextContent('Valorisation du 01/05/2026');
    expect(document.body).not.toHaveTextContent('Amundi MSCI World');
  });
});

const positionsFixture: PortfolioPositionHoldingSummary[] = [
  {
    assetType: 'ETF',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    hasLinkedHistory: true,
    holdingMetric: 'QUANTITY',
    holdingValue: '10.00000000',
    id: 'position-world',
    isin: 'LU1681043599',
    label: 'Amundi MSCI World',
    symbol: 'CW8',
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  },
  {
    assetType: 'ETF',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    hasLinkedHistory: true,
    holdingMetric: 'QUANTITY',
    holdingValue: '5.00000000',
    id: 'position-small-cap',
    isin: 'FR0010127530',
    label: 'Amundi Small Cap',
    symbol: null,
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  },
];

const singleBalancePositionFixture: PortfolioPositionHoldingSummary = {
  assetType: 'CASH',
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  hasLinkedHistory: true,
  holdingMetric: 'AMOUNT',
  holdingValue: '1200.00',
  id: 'position-balance',
  isin: null,
  label: 'Solde du compte',
  symbol: null,
  updatedAt: new Date('2026-01-01T00:00:00.000Z'),
};

const valuationSnapshotFixture: PortfolioValuationSnapshotSummary = {
  createdAt: new Date('2026-05-02T00:00:00.000Z'),
  id: 'snapshot-world',
  portfolioPositionId: 'position-world',
  positionAssetType: 'ETF',
  positionLabel: 'Amundi MSCI World',
  positionSymbol: 'CW8',
  source: 'MANUAL',
  updatedAt: new Date('2026-05-02T00:00:00.000Z'),
  valuedAt: new Date('2026-05-02T00:00:00.000Z'),
  value: '1000.00',
};

function createValuationSnapshot(
  overrides: Partial<PortfolioValuationSnapshotSummary>,
): PortfolioValuationSnapshotSummary {
  return {
    ...valuationSnapshotFixture,
    createdAt: new Date('2026-05-01T00:00:00.000Z'),
    id: 'snapshot-generated',
    portfolioPositionId: 'position-world',
    positionAssetType: 'ETF',
    positionLabel: 'Amundi MSCI World',
    positionSymbol: 'CW8',
    updatedAt: new Date('2026-05-01T00:00:00.000Z'),
    valuedAt: new Date('2026-05-01T00:00:00.000Z'),
    value: '1000.00',
    ...overrides,
  };
}

function createTransaction(
  overrides: Partial<PortfolioTransactionSummary> &
    Pick<
      PortfolioTransactionSummary,
      'amount' | 'executedAt' | 'id' | 'portfolioPositionId' | 'quantity'
    >,
): PortfolioTransactionSummary {
  return {
    ...overrides,
    amount: overrides.amount,
    assetIsin: null,
    assetLabel: null,
    assetSymbol: null,
    assetType: 'ETF',
    createdAt: overrides.executedAt,
    currency: 'EUR',
    description: null,
    executedAt: overrides.executedAt,
    feeAmount: null,
    id: overrides.id,
    kind: 'BUY',
    portfolioPositionId: overrides.portfolioPositionId,
    quantity: overrides.quantity,
    unitPrice: null,
    updatedAt: overrides.executedAt,
  };
}
