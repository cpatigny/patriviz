import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import type {
  PortfolioPositionSummary,
  PortfolioTaxLotSummary,
} from '@/lib/types/portfolio';

import { AccountTaxHistoryCard } from './account-tax-history-card';
import { loadPortfolioTaxImportBatchesAction } from '../_actions/tax-import-history-actions';
import {
  stageBrokerageTaxImportCsvAction,
  stageCryptoTaxImportCsvAction,
  stageEmployeeSavingsTaxImportCsvAction,
  stageLifeInsuranceTaxImportCsvAction,
} from '../_actions/tax-import-actions';

jest.mock('../_actions/tax-history-actions', () => ({
  createPortfolioTaxHistoryAction: jest.fn(),
  deletePortfolioTaxHistoryAction: jest.fn(),
  updatePortfolioTaxHistoryAction: jest.fn(),
}));

jest.mock('../_actions/tax-import-actions', () => ({
  applyPortfolioTaxImportBatchAction: jest.fn(),
  rejectPortfolioTaxImportBatchAction: jest.fn(),
  rejectPortfolioTaxImportRowAction: jest.fn(),
  stageBrokerageTaxImportCsvAction: jest.fn(),
  stageCryptoTaxImportCsvAction: jest.fn(),
  stageEmployeeSavingsTaxImportCsvAction: jest.fn(),
  stageLifeInsuranceTaxImportCsvAction: jest.fn(),
}));

jest.mock('../_actions/tax-import-history-actions', () => ({
  loadPortfolioTaxImportBatchesAction: jest.fn(),
}));

const mockLoadPortfolioTaxImportBatchesAction =
  loadPortfolioTaxImportBatchesAction as jest.MockedFunction<
    typeof loadPortfolioTaxImportBatchesAction
  >;
const mockStageBrokerageTaxImportCsvAction =
  stageBrokerageTaxImportCsvAction as jest.MockedFunction<
    typeof stageBrokerageTaxImportCsvAction
  >;
const mockStageCryptoTaxImportCsvAction =
  stageCryptoTaxImportCsvAction as jest.MockedFunction<
    typeof stageCryptoTaxImportCsvAction
  >;
const mockStageEmployeeSavingsTaxImportCsvAction =
  stageEmployeeSavingsTaxImportCsvAction as jest.MockedFunction<
    typeof stageEmployeeSavingsTaxImportCsvAction
  >;
const mockStageLifeInsuranceTaxImportCsvAction =
  stageLifeInsuranceTaxImportCsvAction as jest.MockedFunction<
    typeof stageLifeInsuranceTaxImportCsvAction
  >;

describe('AccountTaxHistoryCard', () => {
  beforeEach(() => {
    mockLoadPortfolioTaxImportBatchesAction.mockReset();
    mockLoadPortfolioTaxImportBatchesAction.mockResolvedValue({
      currentPage: 1,
      importBatches: [],
      pageCount: 1,
      status: 'success',
      totalCount: 0,
    });
    mockStageBrokerageTaxImportCsvAction.mockReset();
    mockStageBrokerageTaxImportCsvAction.mockResolvedValue({
      message: 'Import fiscal pret a verifier.',
      status: 'success',
    });
    mockStageCryptoTaxImportCsvAction.mockReset();
    mockStageCryptoTaxImportCsvAction.mockResolvedValue({
      message: 'Import fiscal pret a verifier.',
      status: 'success',
    });
    mockStageEmployeeSavingsTaxImportCsvAction.mockReset();
    mockStageEmployeeSavingsTaxImportCsvAction.mockResolvedValue({
      message: 'Import fiscal pret a verifier.',
      status: 'success',
    });
    mockStageLifeInsuranceTaxImportCsvAction.mockReset();
    mockStageLifeInsuranceTaxImportCsvAction.mockResolvedValue({
      message: 'Import fiscal pret a verifier.',
      status: 'success',
    });
  });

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
      screen.getAllByText('1 élément d’historique fiscal utilisé.').length,
    ).toBeGreaterThan(0);
    expect(screen.getByText('1 prix de revient')).toBeTruthy();

    openFiscalHistoryList();

    expect(
      screen.getAllByText('Prix de revient de titres').length,
    ).toBeGreaterThan(0);
    expect(screen.getByText('Date de référence : 10/05/2026')).toBeTruthy();
    expect(screen.getByText('Prix de revient')).toBeTruthy();
    expect(screen.getByText('1000.00 EUR')).toBeTruthy();
    expect(screen.getByText('Frais')).toBeTruthy();
    expect(screen.getByText('12.50 EUR')).toBeTruthy();
    expect(screen.getByText('Quantité')).toBeTruthy();
    expect(screen.getByText('10.00000000')).toBeTruthy();
    expect(screen.getByText('Relevé annuel')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Supprimer/i })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Enregistrer/i })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Supprimer/i }));

    expect(
      screen.getByRole('alertdialog', {
        name: 'Supprimer cette donnée fiscale ?',
      }),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Confirmer' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));

    openTaxHistoryEditor();

    expect(screen.getAllByDisplayValue('1000.00').length).toBeGreaterThan(0);
    expect(screen.getAllByDisplayValue('12.50').length).toBeGreaterThan(0);
    expect(screen.getAllByDisplayValue('10.00000000').length).toBeGreaterThan(
      0,
    );
    expect(screen.getAllByLabelText(/Frais/).length).toBeGreaterThan(0);
    expect(screen.getByDisplayValue('Relevé annuel')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Enregistrer/i })).toBeTruthy();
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

    openFiscalHistoryForm();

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

  it('loads import batches lazily when no batches were preloaded', async () => {
    const importBatchPage = {
      currentPage: 1,
      importBatches: [],
      pageCount: 1,
      status: 'success',
      totalCount: 0,
    } satisfies Awaited<ReturnType<typeof loadPortfolioTaxImportBatchesAction>>;
    let resolveLoad: ((value: typeof importBatchPage) => void) | undefined;

    mockLoadPortfolioTaxImportBatchesAction.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveLoad = resolve;
        }),
    );

    render(
      <AccountTaxHistoryCard
        account={{ id: 'account-1', kind: PORTFOLIO_ACCOUNT_KINDS.crypto }}
        positions={[]}
        readOnly={false}
        taxLots={[]}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: /Importer un fichier/i }),
    );

    await waitFor(() => {
      expect(mockLoadPortfolioTaxImportBatchesAction).toHaveBeenCalledWith({
        accountId: 'account-1',
        page: 1,
      });
    });
    await act(async () => {
      resolveLoad?.(importBatchPage);
    });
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

    openFiscalHistoryForm();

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

  it('embeds supported fiscal imports in the fiscal history accordion', async () => {
    const importBatchPage = {
      currentPage: 1,
      importBatches: [],
      pageCount: 1,
      status: 'success',
      totalCount: 0,
    } satisfies Awaited<ReturnType<typeof loadPortfolioTaxImportBatchesAction>>;
    let resolveLoad: ((value: typeof importBatchPage) => void) | undefined;

    mockLoadPortfolioTaxImportBatchesAction.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveLoad = resolve;
        }),
    );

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

    fireEvent.click(
      screen.getByRole('button', {
        name: /Importer un fichier.*Importer un historique fiscal assurance-vie/i,
      }),
    );
    await act(async () => {
      resolveLoad?.(importBatchPage);
    });

    expect(screen.getByText(/export CSV assurance-vie/i)).toBeTruthy();
    expect(screen.getByLabelText(/CSV assurance-vie/i)).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /Préparer l’import/i }),
    ).toBeTruthy();
  });

  it.each([
    {
      accountKind: PORTFOLIO_ACCOUNT_KINDS.crypto,
      csvLabel: /CSV crypto/i,
      stageAction: mockStageCryptoTaxImportCsvAction,
    },
    {
      accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
      csvLabel: /CSV CTO/i,
      stageAction: mockStageBrokerageTaxImportCsvAction,
    },
    {
      accountKind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
      csvLabel: /CSV assurance-vie/i,
      stageAction: mockStageLifeInsuranceTaxImportCsvAction,
    },
    {
      accountKind: PORTFOLIO_ACCOUNT_KINDS.pee,
      csvLabel: /CSV .*pargne salariale/i,
      stageAction: mockStageEmployeeSavingsTaxImportCsvAction,
    },
  ])(
    'reloads fiscal import batches after staging a $accountKind CSV import',
    async ({ accountKind, csvLabel, stageAction }) => {
      const importBatchPage = {
        currentPage: 1,
        importBatches: [],
        pageCount: 1,
        status: 'success',
        totalCount: 0,
      } satisfies Awaited<
        ReturnType<typeof loadPortfolioTaxImportBatchesAction>
      >;
      const pendingLoadResolvers: Array<
        (value: typeof importBatchPage) => void
      > = [];

      mockLoadPortfolioTaxImportBatchesAction.mockImplementation(
        () =>
          new Promise((resolve) => {
            pendingLoadResolvers.push(resolve);
          }),
      );

      render(
        <AccountTaxHistoryCard
          account={{ id: 'account-1', kind: accountKind }}
          positions={[]}
          readOnly={false}
          taxLots={[]}
        />,
      );

      await act(async () => {
        fireEvent.click(
          screen.getByRole('button', { name: /Importer un fichier/i }),
        );
      });

      await waitFor(() => {
        expect(mockLoadPortfolioTaxImportBatchesAction).toHaveBeenCalledTimes(
          1,
        );
      });
      await act(async () => {
        pendingLoadResolvers.shift()?.(importBatchPage);
      });

      fireEvent.change(await screen.findByLabelText(csvLabel), {
        target: {
          value: 'date;type;montant\n2026-05-12;achat;1000,00',
        },
      });
      await act(async () => {
        fireEvent.click(
          screen.getByRole('button', { name: /Preparer|Préparer/i }),
        );
      });

      await waitFor(() => {
        expect(stageAction).toHaveBeenCalled();
      });
      await waitFor(() => {
        expect(mockLoadPortfolioTaxImportBatchesAction).toHaveBeenCalledTimes(
          2,
        );
      });
      await act(async () => {
        pendingLoadResolvers.shift()?.(importBatchPage);
      });
    },
  );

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

    openFiscalHistoryForm();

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

    openFiscalHistoryList();
    openTaxHistoryEditor();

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
    render(
      <AccountTaxHistoryCard
        account={{ id: 'account-1', kind: PORTFOLIO_ACCOUNT_KINDS.pee }}
        positions={[]}
        readOnly={false}
        taxLots={[createEmployeeSavingsPaymentTaxLot()]}
      />,
    );

    openFiscalHistoryList();
    openTaxHistoryEditor();

    expect(
      screen.getAllByText('Versement épargne salariale').length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByLabelText(/Date de disponibilité/).length,
    ).toBeGreaterThan(0);
    expect(screen.getAllByDisplayValue('2031-05-10').length).toBeGreaterThan(0);
    expect(
      document.querySelector<HTMLInputElement>('input[name="productType"]')
        ?.value,
    ).toBe('EMPLOYEE_SAVINGS_UNIT');
    expect(
      document.querySelector<HTMLInputElement>('input[name="taxRegime"]')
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

    openFiscalHistoryList();
    openTaxHistoryEditor();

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

function openFiscalHistoryList() {
  fireEvent.click(
    screen.getByRole('button', { name: /Données déjà utilisées/i }),
  );
}

function openFiscalHistoryForm() {
  fireEvent.click(
    screen.getByRole('button', { name: /Compléter l’historique fiscal/i }),
  );
}

function openTaxHistoryEditor() {
  fireEvent.click(screen.getByRole('button', { name: /Modifier/i }));
}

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
    sourceImportRowId: null,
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
