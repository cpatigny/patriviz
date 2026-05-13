import { fireEvent, render, screen } from '@testing-library/react';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import type {
  PortfolioPositionSummary,
  PortfolioTaxLotSummary,
} from '@/lib/types/portfolio';

import { AccountTaxHistoryCard } from './account-tax-history-card';

jest.mock('./tax-history-actions', () => ({
  createPortfolioTaxHistoryAction: jest.fn(),
  deletePortfolioTaxHistoryAction: jest.fn(),
  updatePortfolioTaxHistoryAction: jest.fn(),
}));

describe('AccountTaxHistoryCard', () => {
  it('renders fiscal history entries and delete controls', () => {
    render(
      <AccountTaxHistoryCard
        account={{ id: 'account-1', kind: PORTFOLIO_ACCOUNT_KINDS.brokerage }}
        positions={[createPosition()]}
        readOnly={false}
        taxLots={[createTaxLot()]}
      />,
    );

    expect(
      screen.getByRole('heading', {
        name: 'Données fiscales utilisées pour l’estimation',
      }),
    ).toBeTruthy();
    expect(
      screen.getAllByText('Prix de revient de titres').length,
    ).toBeGreaterThan(0);
    expect(
      screen.getByText(/prix de revient 1000.00 EUR.*frais 12.50 EUR/),
    ).toBeTruthy();
    expect(screen.getAllByDisplayValue('1000.00').length).toBeGreaterThan(0);
    expect(screen.getAllByDisplayValue('12.50').length).toBeGreaterThan(0);
    expect(screen.getAllByDisplayValue('10.00000000').length).toBeGreaterThan(
      0,
    );
    expect(screen.getAllByLabelText(/Frais/).length).toBeGreaterThan(0);
    expect(screen.getByDisplayValue('Relevé annuel')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Enregistrer/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Supprimer/i })).toBeTruthy();
  });

  it('prevents zero manual fiscal-history amounts and quantities client-side', () => {
    const { container } = render(
      <AccountTaxHistoryCard
        account={{ id: 'account-1', kind: PORTFOLIO_ACCOUNT_KINDS.brokerage }}
        positions={[createPosition()]}
        readOnly={false}
        taxLots={[]}
      />,
    );

    const decimalInputs = Array.from(
      container.querySelectorAll<HTMLInputElement>(
        'input[inputmode="decimal"]',
      ),
    );

    expect(decimalInputs.map((input) => input.getAttribute('min'))).toEqual([
      '0.01',
      '0.01',
      '0.00000001',
    ]);
  });

  it('renders life-insurance fiscal history choices', () => {
    render(
      <AccountTaxHistoryCard
        account={{
          id: 'account-1',
          kind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
        }}
        positions={[]}
        readOnly={false}
        taxLots={[]}
      />,
    );

    expect(screen.getByText('Prime avant 27/09/2017')).toBeTruthy();
    expect(screen.getByLabelText(/Montant/)).toBeTruthy();

    fireEvent.click(screen.getByRole('combobox', { name: /Type de donnée/i }));

    expect(
      screen.getByRole('option', { name: 'Produits taxables' }),
    ).toBeTruthy();
    expect(
      screen.getByRole('option', {
        name: 'Prélèvements sociaux déjà payés',
      }),
    ).toBeTruthy();
  });

  it('renders crypto taxable event choices', () => {
    render(
      <AccountTaxHistoryCard
        account={{
          id: 'account-1',
          kind: PORTFOLIO_ACCOUNT_KINDS.crypto,
        }}
        positions={[createPosition({ assetType: 'CRYPTO' })]}
        readOnly={false}
        taxLots={[]}
      />,
    );

    expect(screen.getByText('Acquisition crypto')).toBeTruthy();

    fireEvent.click(screen.getByRole('combobox', { name: /Type de donnée/i }));

    expect(screen.getByRole('option', { name: 'Cession crypto' })).toBeTruthy();
    expect(
      screen.getByRole('option', { name: 'Conversion crypto' }),
    ).toBeTruthy();
  });

  it('renders crypto disposal formula inputs from metadata', () => {
    render(
      <AccountTaxHistoryCard
        account={{
          id: 'account-1',
          kind: PORTFOLIO_ACCOUNT_KINDS.crypto,
        }}
        positions={[createPosition({ assetType: 'CRYPTO' })]}
        readOnly={false}
        taxLots={[createCryptoDisposalTaxLot()]}
      />,
    );

    expect(
      screen.getAllByLabelText(
        /Prix total d’acquisition du portefeuille crypto/,
      ).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByLabelText(/Valeur globale du portefeuille avant cession/)
        .length,
    ).toBeGreaterThan(0);
    expect(screen.getAllByDisplayValue('25000.00').length).toBeGreaterThan(0);
    expect(screen.getAllByDisplayValue('30000.00').length).toBeGreaterThan(0);
  });

  it('renders employee savings availability date fields', () => {
    const { container } = render(
      <AccountTaxHistoryCard
        account={{ id: 'account-1', kind: PORTFOLIO_ACCOUNT_KINDS.pee }}
        positions={[]}
        readOnly={false}
        taxLots={[createEmployeeSavingsPaymentTaxLot()]}
      />,
    );

    expect(
      screen.getAllByText('Versement épargne salariale').length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByLabelText(/Date de disponibilité/).length,
    ).toBeGreaterThan(0);
    expect(screen.getAllByDisplayValue('2031-05-10').length).toBeGreaterThan(0);
    expect(
      container.querySelector<HTMLInputElement>('input[name="productType"]')
        ?.value,
    ).toBe('EMPLOYEE_SAVINGS_UNIT');
    expect(
      container.querySelector<HTMLInputElement>('input[name="taxRegime"]')
        ?.value,
    ).toBe('EMPLOYEE_SAVINGS_LOCKED');
  });

  it('renders the life-insurance product type editor for product history', () => {
    render(
      <AccountTaxHistoryCard
        account={{
          id: 'account-1',
          kind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
        }}
        positions={[]}
        readOnly={false}
        taxLots={[createLifeInsuranceProductTaxLot()]}
      />,
    );

    expect(screen.getByText('Support du contrat')).toBeTruthy();
    expect(screen.getAllByText('Fonds euros').length).toBeGreaterThan(0);
    expect(screen.getAllByDisplayValue('450.00').length).toBeGreaterThan(0);
  });

  it('does not render for unsupported tax history account kinds', () => {
    const { container } = render(
      <AccountTaxHistoryCard
        account={{ id: 'account-1', kind: PORTFOLIO_ACCOUNT_KINDS.livretA }}
        positions={[]}
        readOnly={false}
        taxLots={[]}
      />,
    );

    expect(container.childElementCount).toBe(0);
  });
});

function createPosition(
  overrides: Partial<PortfolioPositionSummary> = {},
): PortfolioPositionSummary {
  return {
    assetType: 'STOCK',
    bondCouponRate: null,
    bondIssuer: null,
    bondMaturityDate: null,
    bondNominalValue: null,
    createdAt: new Date('2026-05-10T00:00:00.000Z'),
    cryptoCustody: null,
    cryptoNetwork: null,
    fundProvider: null,
    fundShareClass: null,
    id: 'position-1',
    isin: null,
    isArchived: false,
    label: 'Action test',
    scpiSharePrice: null,
    scpiWithdrawalPrice: null,
    symbol: null,
    updatedAt: new Date('2026-05-10T00:00:00.000Z'),
    ...overrides,
  };
}

function createTaxLot(): PortfolioTaxLotSummary {
  return {
    acquiredAt: new Date('2026-05-10T00:00:00.000Z'),
    amount: null,
    availableAt: null,
    costBasisAmount: '1000.00',
    createdAt: new Date('2026-05-10T00:00:00.000Z'),
    currency: 'EUR',
    disposedAt: null,
    feeAmount: '12.50',
    id: 'tax-lot-1',
    kind: 'SECURITY_ACQUISITION',
    notes: 'Relevé annuel',
    portfolioAccountId: 'account-1',
    portfolioPositionId: 'position-1',
    productType: 'SECURITY',
    quantity: '10.00000000',
    socialContributionsPaidAmount: null,
    sourceTransactionId: null,
    taxableProductAmount: null,
    taxRegime: 'CAPITAL_GAINS',
    unitPrice: null,
    updatedAt: new Date('2026-05-10T00:00:00.000Z'),
  };
}

function createLifeInsuranceProductTaxLot(): PortfolioTaxLotSummary {
  return {
    ...createTaxLot(),
    costBasisAmount: null,
    id: 'life-product-1',
    kind: 'LIFE_INSURANCE_PRODUCT',
    notes: null,
    portfolioPositionId: null,
    productType: 'EURO_FUND',
    quantity: null,
    taxableProductAmount: '450.00',
    taxRegime: 'LIFE_INSURANCE_POST_2017',
  };
}

function createCryptoDisposalTaxLot(): PortfolioTaxLotSummary {
  return {
    ...createTaxLot(),
    amount: '5000.00',
    costBasisAmount: null,
    feeAmount: '12.50',
    id: 'crypto-disposal-1',
    kind: 'CRYPTO_DISPOSAL',
    metadata: {
      cryptoDisposal: {
        globalAcquisitionCostAmount: '25000.00',
        globalPortfolioValueBeforeDisposalAmount: '30000.00',
      },
      recordedAt: '2026-05-12T00:00:00.000Z',
      source: 'USER_MANUAL_CORRECTION',
    },
    notes: null,
    portfolioPositionId: null,
    productType: 'CRYPTO_ASSET',
    quantity: null,
    taxRegime: 'CAPITAL_GAINS',
  };
}

function createEmployeeSavingsPaymentTaxLot(): PortfolioTaxLotSummary {
  return {
    ...createTaxLot(),
    amount: '1000.00',
    availableAt: new Date('2031-05-10T00:00:00.000Z'),
    costBasisAmount: null,
    feeAmount: null,
    id: 'employee-payment-1',
    kind: 'EMPLOYEE_SAVINGS_PAYMENT',
    notes: null,
    portfolioPositionId: null,
    productType: 'EMPLOYEE_SAVINGS_UNIT',
    quantity: null,
    taxRegime: 'EMPLOYEE_SAVINGS_LOCKED',
  };
}
