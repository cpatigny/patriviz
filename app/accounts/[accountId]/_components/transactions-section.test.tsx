import { beforeAll, describe, expect, it } from '@jest/globals';
import { fireEvent, render, screen, within } from '@testing-library/react';

import { PORTFOLIO_TRANSACTION_KINDS } from '@/lib/constants/portfolio';
import type {
  PortfolioCorporateActionSummary,
  PortfolioPositionHoldingSummary,
  PortfolioTransactionSummary,
} from '@/lib/types/portfolio';

import { TransactionsSection } from './transactions-section';

jest.mock('./add-portfolio-transaction-dialog', () => ({
  AddPortfolioTransactionDialog: () => <button>Ajouter une opération</button>,
}));

jest.mock('./add-portfolio-corporate-action-dialog', () => ({
  AddPortfolioCorporateActionDialog: () => (
    <button>Ajouter un fractionnement</button>
  ),
}));

jest.mock('./add-portfolio-arbitrage-dialog', () => ({
  AddPortfolioArbitrageDialog: () => <button>Ajouter un arbitrage</button>,
}));
jest.mock('./portfolio-import-dialog', () => ({
  PortfolioImportDialog: ({ triggerLabel = 'Importer' }) => (
    <button>{triggerLabel}</button>
  ),
}));
jest.mock('./portfolio-transaction-row-actions', () => ({
  PortfolioTransactionRowActions: () => <button>Actions</button>,
}));
jest.mock('./portfolio-corporate-action-row-actions', () => ({
  PortfolioCorporateActionRowActions: () => (
    <button>Actions opération sur titres</button>
  ),
}));

describe('TransactionsSection', () => {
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

  it('explains how operations feed account calculations', () => {
    render(
      <TransactionsSection
        accountId="account-1"
        accountKind="PEA"
        positions={positionsFixture}
        transactions={[
          createTransaction({
            amount: '500.00',
            id: 'transaction-cash-deposit',
            kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
          }),
        ]}
      />,
    );

    expect(screen.getByRole('heading', { name: 'Opérations' })).toBeVisible();
    expect(screen.getByText(/prix de revient/i)).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Comprendre les opérations' }),
    ).toBeVisible();
    fireEvent.click(
      screen.getByRole('button', { name: 'Comprendre les opérations' }),
    );
    expect(screen.getByTestId('account-faq-active-topic')).toHaveTextContent(
      'Opérations',
    );
    expect(
      screen.getByRole('button', { name: 'À quoi servent les opérations ?' }),
    ).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Ajouter un fractionnement' }),
    ).not.toBeInTheDocument();
  });

  it('renders corporate actions as regular rows in the unified monthly history', () => {
    const stockPosition = createPosition({
      assetType: 'STOCK',
      holdingValue: '3.00000000',
      id: 'position-stock',
      label: 'Action Test',
    });
    render(
      <TransactionsSection
        accountId="account-1"
        accountKind="PEA"
        corporateActions={[createCorporateAction()]}
        positions={[stockPosition]}
        transactions={[
          createTransaction({
            amount: '100.00',
            assetLabel: 'Action Test',
            assetType: 'STOCK',
            executedAt: new Date('2026-05-02T00:00:00.000Z'),
            id: 'transaction-buy',
            kind: PORTFOLIO_TRANSACTION_KINDS.buy,
            portfolioPositionId: 'position-stock',
            quantity: '10.00000000',
            unitPrice: '10.00000000',
          }),
        ]}
      />,
    );

    const desktopRows = document.querySelectorAll('tbody tr');
    expect(desktopRows).toHaveLength(2);
    expect(desktopRows[0]).toHaveTextContent('Regroupement');
    expect(desktopRows[0]).toHaveTextContent('Ratio 1/10');
    expect(desktopRows[0]).toHaveTextContent('+50,00 €');
    expect(screen.queryByText('Fractionnements et regroupements')).toBeNull();
    expect(screen.getAllByText('2 opérations').length).toBeGreaterThan(0);
  });

  it('keeps reported and calculated corporate-action details available in compact cards', () => {
    const reportedAction = createCorporateAction({
      description: 'Note fournie par l’émetteur',
      id: 'corporate-action-reported',
      kind: 'REVERSE_SPLIT',
      resultingQuantity: '3.00000000',
      resultingQuantitySource: 'REPORTED',
      theoreticalQuantity: '3.70000000',
    });
    const calculatedAction = createCorporateAction({
      cashInLieuAmount: null,
      description: 'Calcul automatique du ratio',
      id: 'corporate-action-calculated',
      kind: 'SPLIT',
      resultingQuantity: '30.00000000',
      resultingQuantitySource: 'CALCULATED',
      theoreticalQuantity: '30.00000000',
    });
    const { container } = render(
      <TransactionsSection
        accountId="account-1"
        accountKind="PEA"
        corporateActions={[reportedAction, calculatedAction]}
        positions={positionsFixture}
        transactions={[]}
      />,
    );

    const desktopRegister = findResponsiveRegister(
      container,
      'min-[75rem]:block',
    );
    const compactRegister = findResponsiveRegister(
      container,
      'min-[75rem]:hidden',
    );

    expect(desktopRegister).not.toBeNull();
    expect(compactRegister).not.toBeNull();
    expect(
      within(desktopRegister!).getByText('Note fournie par l’émetteur'),
    ).toBeVisible();
    expect(
      within(desktopRegister!).getByText('Calcul automatique du ratio'),
    ).toBeVisible();
    expect(
      within(desktopRegister!).getByText(/Indiquée sur le relevé/),
    ).toBeVisible();
    expect(
      within(desktopRegister!).getByText('Calculée à partir du ratio'),
    ).toBeVisible();
    expect(
      within(desktopRegister!).getByText(/Soulte pour 0,7 part/),
    ).toBeVisible();

    const detailButtons = within(compactRegister!).getAllByRole('button', {
      name: 'Détails de l’opération',
    });

    expect(detailButtons).toHaveLength(2);
    detailButtons.forEach((button) => fireEvent.click(button));

    expect(
      within(compactRegister!).getByText('Note fournie par l’émetteur'),
    ).toBeVisible();
    expect(
      within(compactRegister!).getByText('Calcul automatique du ratio'),
    ).toBeVisible();
    expect(
      within(compactRegister!).getByText(/Indiquée sur le relevé/),
    ).toBeVisible();
    expect(
      within(compactRegister!).getByText('Calculée à partir du ratio'),
    ).toBeVisible();
    expect(
      within(compactRegister!).getByText(/Soulte pour 0,7 part/),
    ).toBeVisible();
    expect(
      within(compactRegister!).getAllByRole('button', {
        name: 'Actions opération sur titres',
      }),
    ).toHaveLength(2);
  });

  it('keeps read-only compact corporate-action detail available without actions', () => {
    const longToken = 'REFERENCEEMETTEURSANSSEPARATEUR20260503ABCDEFGHIJKLMN';
    const longNote = `L’émetteur confirme que cette opération sur titres a été rapprochée du relevé de conservation et doit rester consultable dans son intégralité, y compris la référence ${longToken}.`;
    const { container } = render(
      <TransactionsSection
        accountId="account-1"
        accountKind="PEA"
        corporateActions={[
          createCorporateAction({
            description: longNote,
            id: 'corporate-action-read-only',
            kind: 'SPLIT',
            resultingQuantitySource: 'CALCULATED',
          }),
        ]}
        positions={positionsFixture}
        readOnly
        transactions={[]}
      />,
    );

    const compactRegister = findResponsiveRegister(
      container,
      'min-[75rem]:hidden',
    );

    expect(compactRegister).not.toBeNull();
    fireEvent.click(
      within(compactRegister!).getByRole('button', {
        name: 'Détails de l’opération',
      }),
    );
    expect(within(compactRegister!).getByText(longNote)).toBeVisible();
    expect(within(compactRegister!).getByText(longNote)).toHaveClass(
      'min-w-0',
      'break-all',
      'whitespace-normal',
    );
    expect(
      within(compactRegister!).getByText(longNote).closest('dd'),
    ).toHaveClass('min-w-0');
    expect(
      within(compactRegister!).getByText(/Calculée à partir du ratio/),
    ).toBeVisible();
    expect(
      within(compactRegister!).queryByRole('button', {
        name: 'Actions opération sur titres',
      }),
    ).toBeNull();
  });

  it('uses a neutral amount tone when a corporate action has no cash flow', () => {
    render(
      <TransactionsSection
        accountId="account-1"
        accountKind="PEA"
        corporateActions={[
          createCorporateAction({ cashInLieuAmount: null, kind: 'SPLIT' }),
        ]}
        positions={positionsFixture}
        readOnly
        transactions={[]}
      />,
    );

    const amountCell = document.querySelector('tbody tr td:last-child');
    expect(amountCell).toHaveTextContent('—');
    expect(amountCell).toHaveClass('text-muted-foreground');
    expect(amountCell).not.toHaveClass('text-accent');
  });

  it('uses balance wording in the empty operation guidance', () => {
    render(
      <TransactionsSection
        accountId="account-1"
        accountKind="LIVRET_A"
        positions={[]}
        transactions={[]}
      />,
    );

    expect(
      screen.getByText(/expliquent l’évolution du solde relevé/i),
    ).toBeVisible();
  });

  it('uses full-width mobile actions when the operation history is empty', () => {
    render(
      <TransactionsSection
        accountId="account-1"
        accountKind="PEA"
        positions={positionsFixture}
        transactions={[]}
      />,
    );

    const importButton = screen.getByRole('button', {
      name: /Importer des op.rations/i,
    });

    expect(importButton.parentElement).toHaveClass('w-full');
    expect(importButton.parentElement).toHaveClass('flex-col');
  });

  it('keeps operation data and actions in tokenized desktop and phone registers', () => {
    render(
      <TransactionsSection
        accountId="account-1"
        accountKind="PEA"
        positions={positionsFixture}
        transactions={[
          createTransaction({
            amount: '250.00',
            assetLabel: 'ETF Monde',
            id: 'transaction-responsive',
            kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          }),
        ]}
      />,
    );

    expect(screen.getByRole('table')).toBeVisible();
    expect(screen.getByText('ETF Monde')).toBeVisible();
    const mobileAction = screen
      .getAllByRole('button', { name: 'Actions' })
      .find((action) => action.closest('div[class*="min-[75rem]:hidden"]'));

    expect(mobileAction?.closest('.rounded-xl')).toHaveClass(
      'border',
      'border-border',
      'bg-card',
    );
    expect(screen.getByText('ETF Monde')).toHaveClass('text-foreground');
  });

  it('shows asset-family labels for quantity and unit price metadata', () => {
    render(
      <TransactionsSection
        accountId="account-1"
        accountKind="BROKERAGE"
        positions={positionsFixture}
        transactions={[
          createTransaction({
            amount: '4552.50',
            assetLabel: 'SCPI Corum Origin',
            assetType: 'SCPI',
            feeAmount: '12.50',
            id: 'transaction-scpi',
            kind: PORTFOLIO_TRANSACTION_KINDS.buy,
            portfolioPositionId: 'position-scpi',
            quantity: '4.00000000',
            unitPrice: '1135.00000000',
          }),
          createTransaction({
            amount: '2500.00',
            assetLabel: 'OAT 2034',
            assetType: 'BOND',
            id: 'transaction-bond',
            kind: PORTFOLIO_TRANSACTION_KINDS.buy,
            portfolioPositionId: 'position-bond',
            quantity: '2.00000000',
            unitPrice: '1250.00000000',
          }),
          createTransaction({
            amount: '4212.51',
            assetLabel: 'Bitcoin',
            assetSymbol: 'BTC',
            assetType: 'CRYPTO',
            id: 'transaction-crypto',
            kind: PORTFOLIO_TRANSACTION_KINDS.buy,
            portfolioPositionId: 'position-crypto',
            quantity: '0.05000000',
            unitPrice: '84250.12500000',
          }),
        ]}
      />,
    );

    expect(document.body).toHaveTextContent('Parts');
    expect(document.body).toHaveTextContent('Prix par part');
    expect(document.body).toHaveTextContent('1 135,00 €');
    expect(document.body).toHaveTextContent('Frais');
    expect(document.body).toHaveTextContent('12,50 €');
    expect(document.body).toHaveTextContent('Obligations');
    expect(document.body).toHaveTextContent('Prix par obligation');
    expect(document.body).toHaveTextContent('1 250,00 €');
    expect(document.body).toHaveTextContent('Quantité crypto');
    expect(document.body).toHaveTextContent('Prix unitaire');
    expect(document.body).toHaveTextContent('BTC');
  });

  it('keeps amount-based fund transactions free of empty quantity metadata', () => {
    render(
      <TransactionsSection
        accountId="account-1"
        accountKind="PEA"
        positions={positionsFixture}
        transactions={[
          createTransaction({
            amount: '251.50',
            assetLabel: 'Fonds daté',
            assetType: 'FUND',
            feeAmount: '1.50',
            id: 'transaction-fund',
            kind: PORTFOLIO_TRANSACTION_KINDS.buy,
            portfolioPositionId: 'position-fund',
            quantity: null,
            unitPrice: null,
          }),
        ]}
      />,
    );

    expect(screen.getAllByText('Fonds daté').length).toBeGreaterThan(0);
    expect(document.body).not.toHaveTextContent('Quantité');
    expect(document.body).not.toHaveTextContent('Prix unitaire');
    expect(document.body).toHaveTextContent('Frais');
    expect(document.body).toHaveTextContent('1,50 €');
  });

  it('moves mobile-only operation notes into the operation details disclosure', () => {
    render(
      <TransactionsSection
        accountId="account-1"
        accountKind="PEA"
        positions={positionsFixture}
        transactions={[
          createTransaction({
            amount: '500.00',
            description: 'Versement mensuel',
            id: 'transaction-cash-deposit',
            kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
          }),
        ]}
      />,
    );

    expect(
      screen.getByRole('button', { name: /D.tails de l.op.ration/i }),
    ).toBeVisible();
    expect(document.body).toHaveTextContent('Versement mensuel');
  });

  it('keeps desktop operation notes only in the dedicated note column', () => {
    const { container } = render(
      <TransactionsSection
        accountId="account-1"
        accountKind="PEA"
        positions={positionsFixture}
        transactions={[
          createTransaction({
            amount: '500.00',
            description: 'Versement mensuel',
            id: 'transaction-cash-deposit',
            kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
          }),
        ]}
      />,
    );

    const desktopRow = container.querySelector('tbody tr');
    const detailCell = desktopRow?.querySelectorAll('td')[2];
    const noteCell = desktopRow?.querySelectorAll('td')[3];

    expect(detailCell).toHaveTextContent('—');
    expect(detailCell).not.toHaveTextContent('Versement mensuel');
    expect(noteCell).toHaveTextContent('Versement mensuel');
  });

  it('uses asset-family income wording in transaction history', () => {
    render(
      <TransactionsSection
        accountId="account-1"
        accountKind="BROKERAGE"
        positions={positionsFixture}
        transactions={[
          createTransaction({
            amount: '80.00',
            assetLabel: 'OAT 2034',
            assetType: 'BOND',
            id: 'transaction-bond-income',
            kind: PORTFOLIO_TRANSACTION_KINDS.dividend,
            portfolioPositionId: 'position-bond',
          }),
          createTransaction({
            amount: '120.00',
            assetLabel: 'SCPI Corum Origin',
            assetType: 'SCPI',
            id: 'transaction-scpi-income',
            kind: PORTFOLIO_TRANSACTION_KINDS.dividend,
            portfolioPositionId: 'position-scpi',
          }),
        ]}
      />,
    );

    expect(document.body).toHaveTextContent('Coupon');
    expect(document.body).toHaveTextContent('Revenu SCPI');
    expect(document.body).not.toHaveTextContent('Dividende');
  });

  it('shows single-balance savings withdrawals as negative movements', () => {
    render(
      <TransactionsSection
        accountId="account-1"
        accountKind="LIVRET_A"
        positions={[
          createPosition({
            assetType: 'CASH',
            holdingMetric: 'AMOUNT',
            holdingValue: '1200.00',
            id: 'position-livret-a',
            label: 'Solde Livret A',
          }),
        ]}
        transactions={[
          createTransaction({
            amount: '500.00',
            assetLabel: 'Solde Livret A',
            assetType: 'CASH',
            id: 'transaction-livret-a-withdrawal',
            kind: PORTFOLIO_TRANSACTION_KINDS.sell,
            portfolioPositionId: 'position-livret-a',
          }),
        ]}
      />,
    );

    expect(document.body).toHaveTextContent('-500,00');
    expect(document.body).not.toHaveTextContent('+500,00');
  });

  it('shows single-balance savings deposits as positive movements', () => {
    render(
      <TransactionsSection
        accountId="account-1"
        accountKind="LIVRET_A"
        positions={[
          createPosition({
            assetType: 'CASH',
            holdingMetric: 'AMOUNT',
            holdingValue: '1200.00',
            id: 'position-livret-a',
            label: 'Solde Livret A',
          }),
        ]}
        transactions={[
          createTransaction({
            amount: '250.00',
            assetLabel: 'Solde Livret A',
            assetType: 'CASH',
            id: 'transaction-livret-a-deposit',
            kind: PORTFOLIO_TRANSACTION_KINDS.buy,
            portfolioPositionId: 'position-livret-a',
          }),
        ]}
      />,
    );

    expect(document.body).toHaveTextContent('+250,00');
    expect(document.body).not.toHaveTextContent('-250,00');
  });

  it('shows single-balance savings opening operations as initial balances', () => {
    render(
      <TransactionsSection
        accountId="account-1"
        accountKind="LIVRET_A"
        positions={[
          createPosition({
            assetType: 'CASH',
            holdingMetric: 'AMOUNT',
            holdingValue: '1200.00',
            id: 'position-livret-a',
            label: 'Solde Livret A',
          }),
        ]}
        transactions={[
          createTransaction({
            amount: '1200.00',
            assetLabel: 'Solde Livret A',
            assetType: 'CASH',
            id: 'transaction-livret-a-opening',
            kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
            portfolioPositionId: 'position-livret-a',
          }),
        ]}
      />,
    );

    expect(document.body).toHaveTextContent('Solde initial');
    expect(document.body).not.toHaveTextContent('Position initiale');
  });

  it('hides actions and flags transactions linked to archived positions', () => {
    render(
      <TransactionsSection
        accountId="account-1"
        accountKind="PEA"
        positions={positionsFixture}
        transactions={[
          createTransaction({
            amount: '4540.00',
            assetLabel: 'SCPI Corum Origin',
            assetType: 'SCPI',
            id: 'transaction-archived-position',
            kind: PORTFOLIO_TRANSACTION_KINDS.buy,
            portfolioPositionId: 'archived-position-1',
            quantity: '4.00000000',
            unitPrice: '1135.00000000',
          }),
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

  it('filters operations by search text', () => {
    render(
      <TransactionsSection
        accountId="account-1"
        accountKind="CRYPTO"
        positions={positionsFixture}
        transactions={[
          createTransaction({
            amount: '4212.51',
            assetLabel: 'Bitcoin',
            assetSymbol: 'BTC',
            assetType: 'CRYPTO',
            description: 'Achat Coinbase',
            id: 'transaction-bitcoin',
            kind: PORTFOLIO_TRANSACTION_KINDS.buy,
            portfolioPositionId: 'position-crypto',
          }),
          createTransaction({
            amount: '2500.00',
            assetLabel: 'OAT 2034',
            assetType: 'BOND',
            executedAt: new Date('2026-06-10T00:00:00.000Z'),
            id: 'transaction-bond',
            kind: PORTFOLIO_TRANSACTION_KINDS.buy,
            portfolioPositionId: 'position-bond',
          }),
        ]}
      />,
    );

    fireEvent.change(screen.getByRole('searchbox', { name: 'Recherche' }), {
      target: { value: 'bitcoin' },
    });

    expect(document.body).toHaveTextContent('Bitcoin');
    expect(document.body).not.toHaveTextContent('OAT 2034');

    expect(screen.getByRole('button', { name: /Période/i })).toBeVisible();
  });

  it('shows a dedicated empty state when operation filters match nothing', () => {
    render(
      <TransactionsSection
        accountId="account-1"
        accountKind="PEA"
        positions={positionsFixture}
        transactions={[
          createTransaction({
            amount: '4212.51',
            assetLabel: 'Bitcoin',
            assetType: 'CRYPTO',
            id: 'transaction-bitcoin',
            kind: PORTFOLIO_TRANSACTION_KINDS.buy,
            portfolioPositionId: 'position-crypto',
          }),
        ]}
      />,
    );

    fireEvent.change(screen.getByRole('searchbox', { name: 'Recherche' }), {
      target: { value: 'introuvable' },
    });

    expect(
      screen.getByText('Aucune opération ne correspond à votre recherche'),
    ).toBeVisible();
  });

  it('paginates filtered operations and shows the result count', () => {
    render(
      <TransactionsSection
        accountId="account-1"
        accountKind="PEA"
        positions={positionsFixture}
        transactions={Array.from({ length: 11 }, (_, index) =>
          createTransaction({
            amount: String(100 + index),
            description: `Opération ${index + 1}`,
            executedAt: new Date(Date.UTC(2026, 4, Math.min(index + 1, 28))),
            id: `transaction-${index + 1}`,
            kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
          }),
        )}
      />,
    );

    expect(screen.getByText('11 opérations')).toBeVisible();
    expect(document.body).toHaveTextContent('Opération 1');
    expect(document.body).not.toHaveTextContent('Opération 11');

    fireEvent.click(screen.getByRole('button', { name: 'Page 2' }));

    expect(document.body).toHaveTextContent('Opération 11');
    expect(screen.queryByText('Opération 1', { exact: true })).toBeNull();
  });
});

const positionsFixture: PortfolioPositionHoldingSummary[] = [
  createPosition({
    assetType: 'SCPI',
    id: 'position-scpi',
    label: 'SCPI Corum Origin',
  }),
  createPosition({ assetType: 'BOND', id: 'position-bond', label: 'OAT 2034' }),
  createPosition({
    assetType: 'CRYPTO',
    id: 'position-crypto',
    label: 'Bitcoin',
  }),
  createPosition({
    assetType: 'FUND',
    id: 'position-fund',
    label: 'Fonds daté',
  }),
];

function findResponsiveRegister(
  container: HTMLElement,
  visibilityClass: string,
) {
  return Array.from(container.querySelectorAll('div')).find((element) =>
    element.classList.contains(visibilityClass),
  );
}

function createPosition(
  overrides: Partial<PortfolioPositionHoldingSummary> &
    Pick<PortfolioPositionHoldingSummary, 'assetType' | 'id' | 'label'>,
): PortfolioPositionHoldingSummary {
  const now = new Date('2026-01-01T00:00:00.000Z');

  return {
    createdAt: now,
    hasLinkedHistory: true,
    holdingMetric: 'QUANTITY',
    holdingValue: '1.00000000',
    isin: null,
    symbol: null,
    updatedAt: now,
    ...overrides,
  };
}

function createTransaction(
  overrides: Partial<PortfolioTransactionSummary> &
    Pick<PortfolioTransactionSummary, 'id' | 'kind'>,
): PortfolioTransactionSummary {
  const now = new Date('2026-05-01T00:00:00.000Z');

  return {
    amount: '0.00',
    assetIsin: null,
    assetLabel: null,
    assetSymbol: null,
    assetType: null,
    createdAt: now,
    currency: 'EUR',
    description: null,
    executedAt: now,
    feeAmount: null,
    portfolioPositionId: null,
    quantity: null,
    unitPrice: null,
    updatedAt: now,
    ...overrides,
  };
}

function createCorporateAction(
  overrides: Partial<PortfolioCorporateActionSummary> = {},
): PortfolioCorporateActionSummary {
  const now = new Date('2026-05-03T00:00:00.000Z');
  return {
    cashInLieuAmount: '50.00',
    createdAt: now,
    description: null,
    effectiveAt: now,
    externalId: null,
    id: 'corporate-action-1',
    intradayOrder: 1,
    kind: 'REVERSE_SPLIT',
    portfolioAccountId: 'account-1',
    portfolioPositionId: 'position-stock',
    positionLabel: 'Action Test',
    positionSymbol: null,
    quantityBefore: '37.00000000',
    ratioDenominator: 10,
    ratioNumerator: 1,
    resultingQuantity: '3.00000000',
    resultingQuantitySource: 'REPORTED',
    source: 'MANUAL',
    theoreticalQuantity: '3.70000000',
    updatedAt: now,
    ...overrides,
  };
}
