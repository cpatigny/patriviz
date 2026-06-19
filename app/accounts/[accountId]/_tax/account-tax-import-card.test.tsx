import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import {
  PORTFOLIO_TAX_IMPORT_LIMIT_ERROR_MESSAGE,
  PORTFOLIO_TAX_IMPORT_LIMIT_HELP_TEXT,
  PORTFOLIO_TAX_IMPORT_MAX_CSV_BYTES,
  PORTFOLIO_TAX_IMPORT_MAX_DATA_ROWS,
} from '@/lib/portfolio/tax/imports/portfolio-tax-import-limits';
import type { PortfolioTaxImportBatchWithRows } from '@/lib/portfolio/tax/imports/portfolio-tax-import-repository';
import { createTaxImportCsvWithDataRows } from '@/tests/support/csv';
import { AccountTaxImportCard } from './account-tax-import-card';

jest.mock('../_actions/tax-import-actions', () => ({
  applyPortfolioTaxImportBatchAction: jest.fn(),
  rejectPortfolioTaxImportBatchAction: jest.fn(),
  rejectPortfolioTaxImportRowAction: jest.fn(),
  stageBrokerageTaxImportCsvAction: jest.fn(),
  stageCryptoTaxImportCsvAction: jest.fn(),
  stageEmployeeSavingsTaxImportCsvAction: jest.fn(),
  stageLifeInsuranceTaxImportCsvAction: jest.fn(),
}));

describe('AccountTaxImportCard', () => {
  it('renders crypto CSV staging controls and staged batches', () => {
    render(
      <AccountTaxImportCard
        account={{ id: 'account-1', kind: PORTFOLIO_ACCOUNT_KINDS.crypto }}
        importBatches={[createImportBatch()]}
        readOnly={false}
      />,
    );

    expect(
      screen.getByText('Importer un historique fiscal crypto'),
    ).toBeTruthy();
    expect(screen.getByLabelText(/CSV crypto/)).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /Préparer l’import/i }),
    ).toBeTruthy();
    expect(screen.getByText('À quoi sert cet import ?')).toBeTruthy();
    expect(screen.getByText(/Ce n’est pas un import de valorisations/));
    expect(screen.getByText(/aucune donnée fiscale n’est appliquée/));
    expect(screen.getByText('Format attendu et exemple')).toBeTruthy();
    expect(screen.getByText(/Colonne type : achat .*conversion/)).toBeTruthy();
    expect(screen.getByText(/2026-05-12;achat;1000,00/)).toBeTruthy();
    expect(screen.getByText('Import CSV crypto')).toBeTruthy();
    expect(
      screen.getByText(/crypto.csv · 2 lignes · à appliquer/),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: /Appliquer/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Ignorer$/i })).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /Ignorer la ligne/i }),
    ).toBeTruthy();
    expect(
      screen.getByRole('columnheader', { name: 'Opération (type)' }),
    ).toBeTruthy();
    expect(
      screen.getByRole('columnheader', { name: 'Support (support)' }),
    ).toBeTruthy();
    expect(screen.getByText('Acquisition')).toBeTruthy();
    expect(screen.getByText('Bitcoin')).toBeTruthy();
    expect(screen.getByText('1000.00')).toBeTruthy();
    expect(screen.getByText('12.50')).toBeTruthy();
    expect(screen.getByText('prête')).toBeTruthy();
    expect(screen.getAllByText('prêtes').length).toBeGreaterThan(0);
  });

  it('renders import batch pagination and limited row preview messaging', () => {
    const onPageChange = jest.fn();

    render(
      <AccountTaxImportCard
        account={{ id: 'account-1', kind: PORTFOLIO_ACCOUNT_KINDS.crypto }}
        importBatches={[
          {
            ...createImportBatch(),
            rowCount: 50,
            rowStatusCounts: {
              APPLIED: 0,
              ERROR: 0,
              IGNORED: 0,
              PENDING: 0,
              READY: 50,
            },
            visibleRowCount: 25,
          },
        ]}
        onImportBatchPageChange={onPageChange}
        pagination={{ currentPage: 1, pageCount: 2, totalCount: 6 }}
        readOnly={false}
      />,
    );

    expect(screen.getByText('6 imports fiscaux.')).toBeTruthy();
    expect(
      screen.getByText(
        (content) =>
          content.includes('25') &&
          content.includes('50') &&
          content.toLowerCase().includes('aper'),
      ),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Page 2' }));

    expect(onPageChange).toHaveBeenCalledWith(2);
  });

  it('shows and enforces pasted CSV import limits before submit', () => {
    render(
      <AccountTaxImportCard
        account={{ id: 'account-1', kind: PORTFOLIO_ACCOUNT_KINDS.crypto }}
        importBatches={[]}
        readOnly={false}
      />,
    );

    const csvTextarea = screen.getByLabelText(/CSV crypto/);

    expect(csvTextarea.getAttribute('maxLength')).toBe(
      String(PORTFOLIO_TAX_IMPORT_MAX_CSV_BYTES),
    );
    expect(screen.getByText(new RegExp(PORTFOLIO_TAX_IMPORT_LIMIT_HELP_TEXT)));

    fireEvent.change(csvTextarea, {
      target: {
        value: createTaxImportCsvWithDataRows(
          PORTFOLIO_TAX_IMPORT_MAX_DATA_ROWS + 1,
        ),
      },
    });

    expect(screen.getByText(PORTFOLIO_TAX_IMPORT_LIMIT_ERROR_MESSAGE));
    expect(
      (
        screen.getByRole('button', {
          name: /Préparer l’import/i,
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
  });

  it('loads fiscal CSV content from an uploaded file before staging', async () => {
    render(
      <AccountTaxImportCard
        account={{ id: 'account-1', kind: PORTFOLIO_ACCOUNT_KINDS.crypto }}
        importBatches={[]}
        readOnly={false}
      />,
    );

    const csvText = 'date;type;montant\n2026-05-12;achat;1000,00';
    const file = new File([csvText], 'crypto-import.csv', {
      type: 'text/csv',
    });

    fireEvent.change(screen.getByLabelText(/Fichier CSV/), {
      target: { files: [file] },
    });

    await waitFor(() => {
      expect(
        (screen.getByLabelText(/CSV crypto/) as HTMLTextAreaElement).value,
      ).toBe(csvText);
    });
    expect(
      (screen.getByLabelText(/Nom du fichier/) as HTMLInputElement).value,
    ).toBe('crypto-import.csv');
  });

  it('renders CTO CSV staging controls for brokerage accounts', () => {
    render(
      <AccountTaxImportCard
        account={{ id: 'account-cto', kind: PORTFOLIO_ACCOUNT_KINDS.brokerage }}
        importBatches={[createBrokerageImportBatch()]}
        readOnly={false}
      />,
    );

    expect(screen.getByText('Importer un historique fiscal CTO')).toBeTruthy();
    expect(screen.getByLabelText(/CSV CTO/)).toBeTruthy();
    expect(
      screen.getByText(/Colonne type : achat .*transfert entrant/),
    ).toBeTruthy();
    expect(screen.getByText('Import CSV CTO')).toBeTruthy();
    expect(screen.getByText('Transfert entrant')).toBeTruthy();
    expect(
      screen.getByText(
        'PRU manquant : ce transfert entrant rendra l’estimation fiscale partielle · Quantité : 10 · Prix unitaire : 100.00',
      ),
    ).toBeTruthy();
  });

  it('renders CTO disposal rows in import review', () => {
    render(
      <AccountTaxImportCard
        account={{ id: 'account-cto', kind: PORTFOLIO_ACCOUNT_KINDS.brokerage }}
        importBatches={[createBrokerageDisposalImportBatch()]}
        readOnly={false}
      />,
    );

    expect(screen.getByText('Import CSV CTO')).toBeTruthy();
    expect(screen.getByText('Cession')).toBeTruthy();
    expect(screen.getByText('400.00')).toBeTruthy();
    expect(screen.getByText('8.50')).toBeTruthy();
  });

  it('renders assurance-vie CSV staging controls for life-insurance accounts', () => {
    render(
      <AccountTaxImportCard
        account={{
          id: 'account-av',
          kind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
        }}
        importBatches={[createLifeInsuranceImportBatch()]}
        readOnly={false}
      />,
    );

    expect(
      screen.getByText('Importer un historique fiscal assurance-vie'),
    ).toBeTruthy();
    expect(screen.getByLabelText(/CSV assurance-vie/)).toBeTruthy();
    expect(
      screen.getByText(/Colonne type : prime avant 2017.*CSG/),
    ).toBeTruthy();
    expect(screen.getByText('Import CSV assurance-vie')).toBeTruthy();
    expect(screen.getByText('Produit taxable')).toBeTruthy();
    expect(
      screen.getByText(
        'Régime : assurance-vie avant 27/09/2017 · Support : unités de compte',
      ),
    ).toBeTruthy();
  });

  it('renders employee savings CSV staging controls and availability dates', () => {
    render(
      <AccountTaxImportCard
        account={{ id: 'account-pee', kind: PORTFOLIO_ACCOUNT_KINDS.pee }}
        importBatches={[createEmployeeSavingsImportBatch()]}
        readOnly={false}
      />,
    );

    expect(
      screen.getByText('Importer un historique fiscal épargne salariale'),
    ).toBeTruthy();
    expect(screen.getByLabelText(/CSV épargne salariale/)).toBeTruthy();
    expect(screen.getByText(/Colonne type : versement.*revenu/)).toBeTruthy();
    expect(screen.getByText('Import CSV épargne salariale')).toBeTruthy();
    expect(screen.getByText('Versement')).toBeTruthy();
    expect(
      screen.getByText(
        'Disponible le : 2031-01-10 · Régime : épargne salariale bloquée · Support : épargne salariale',
      ),
    ).toBeTruthy();
  });

  it('hides unsupported account kinds', () => {
    const { container } = render(
      <AccountTaxImportCard
        account={{ id: 'account-1', kind: PORTFOLIO_ACCOUNT_KINDS.pea }}
        importBatches={[]}
        readOnly={false}
      />,
    );

    expect(container.childElementCount).toBe(0);
  });

  it('does not show apply controls in read-only mode', () => {
    render(
      <AccountTaxImportCard
        account={{ id: 'account-1', kind: PORTFOLIO_ACCOUNT_KINDS.crypto }}
        importBatches={[createImportBatch()]}
        readOnly
      />,
    );

    expect(
      screen.queryByRole('button', { name: /Préparer l’import/i }),
    ).toBeNull();
    expect(screen.queryByRole('button', { name: /Appliquer/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Ignorer/i })).toBeNull();
  });

  it('blocks applying staged imports that still contain row errors', () => {
    render(
      <AccountTaxImportCard
        account={{ id: 'account-1', kind: PORTFOLIO_ACCOUNT_KINDS.crypto }}
        importBatches={[createImportBatchWithRowError()]}
        readOnly={false}
      />,
    );

    expect(screen.queryByRole('button', { name: /Appliquer/i })).toBeNull();
    expect(screen.getByRole('button', { name: /^Ignorer$/i })).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /Ignorer la ligne/i }),
    ).toBeTruthy();
    expect(
      screen.getByText(/Corrigez ou retirez les lignes en erreur/i),
    ).toBeTruthy();
    expect(screen.getByText('Date invalide')).toBeTruthy();
    expect(screen.getAllByText('en erreur').length).toBeGreaterThan(0);
  });

  it('shows invalid fiscal import amount errors without apply controls', () => {
    render(
      <AccountTaxImportCard
        account={{ id: 'account-1', kind: PORTFOLIO_ACCOUNT_KINDS.crypto }}
        importBatches={[createImportBatchWithInvalidAmountError()]}
        readOnly={false}
      />,
    );

    expect(screen.queryByRole('button', { name: /Appliquer/i })).toBeNull();
    expect(
      screen.getByText(
        'Donnée fiscale invalide : renseignez un montant strictement positif.',
      ),
    ).toBeTruthy();
    expect(screen.getAllByText('en erreur').length).toBeGreaterThan(0);
  });

  it('allows applying ready rows after other rows have been ignored', () => {
    render(
      <AccountTaxImportCard
        account={{ id: 'account-1', kind: PORTFOLIO_ACCOUNT_KINDS.crypto }}
        importBatches={[createImportBatchWithIgnoredRow()]}
        readOnly={false}
      />,
    );

    expect(screen.getByRole('button', { name: /Appliquer/i })).toBeTruthy();
    expect(screen.getByText('ignorée')).toBeTruthy();
    expect(screen.getAllByText('prêtes').length).toBeGreaterThan(0);
    expect(screen.getAllByText('ignorées').length).toBeGreaterThan(0);
    expect(
      screen.getByRole('button', { name: /Ignorer la ligne/i }),
    ).toBeTruthy();
  });

  it('renders crypto disposal fiscal inputs in staged import rows', () => {
    render(
      <AccountTaxImportCard
        account={{ id: 'account-1', kind: PORTFOLIO_ACCOUNT_KINDS.crypto }}
        importBatches={[createCryptoDisposalImportBatch()]}
        readOnly={false}
      />,
    );

    expect(
      screen.getByRole('columnheader', { name: 'Données fiscales' }),
    ).toBeTruthy();
    expect(
      screen.getByText(
        "Prix total d'acquisition : 5800.00 · Valeur avant cession : 7600.00",
      ),
    ).toBeTruthy();
  });

  it('warns when a crypto disposal import row misses global portfolio values', () => {
    render(
      <AccountTaxImportCard
        account={{ id: 'account-1', kind: PORTFOLIO_ACCOUNT_KINDS.crypto }}
        importBatches={[createIncompleteCryptoDisposalImportBatch()]}
        readOnly={false}
      />,
    );

    expect(screen.getByText('Cession')).toBeTruthy();
    expect(
      screen.getByText(
        'Données crypto incomplètes : indiquez le prix total d’acquisition et la valeur du portefeuille avant cession pour éviter une estimation partielle',
      ),
    ).toBeTruthy();
  });
});

function createImportBatch(): PortfolioTaxImportBatchWithRows {
  return {
    createdAt: new Date('2026-05-12T00:00:00.000Z'),
    fileName: 'crypto.csv',
    id: 'batch-1',
    kind: 'CRYPTO_CSV',
    portfolioAccountId: 'account-1',
    profileId: 'profile-1',
    rowCount: 2,
    rows: [
      {
        errorMessage: null,
        id: 'row-1',
        normalizedData: {
          acquiredAt: '2026-05-12',
          amount: '1000.00',
          costBasisAmount: '900.00',
          feeAmount: '12.50',
          kind: 'CRYPTO_ACQUISITION',
          positionLabel: 'Bitcoin',
        },
        rawData: { Amount: '1000.00' },
        rowIndex: 1,
        status: 'READY',
      },
    ],
    status: 'STAGED',
    updatedAt: new Date('2026-05-12T00:00:00.000Z'),
  };
}

function createImportBatchWithRowError(): PortfolioTaxImportBatchWithRows {
  return {
    ...createImportBatch(),
    rows: [
      {
        errorMessage: 'Date invalide',
        id: 'row-error',
        normalizedData: null,
        rawData: { Date: 'bad-date' },
        rowIndex: 1,
        status: 'ERROR',
      },
    ],
  };
}

function createImportBatchWithInvalidAmountError(): PortfolioTaxImportBatchWithRows {
  return {
    ...createImportBatch(),
    rows: [
      {
        errorMessage:
          'Donnée fiscale invalide : renseignez un montant strictement positif.',
        id: 'row-invalid-amount',
        normalizedData: {
          acquiredAt: '2026-05-12',
          amount: '0.00',
          kind: 'CRYPTO_ACQUISITION',
          productType: 'CRYPTO_ASSET',
          taxRegime: 'CAPITAL_GAINS',
        },
        rawData: { Montant: '0.00' },
        rowIndex: 1,
        status: 'ERROR',
      },
    ],
  };
}

function createImportBatchWithIgnoredRow(): PortfolioTaxImportBatchWithRows {
  return {
    ...createImportBatch(),
    rows: [
      ...createImportBatch().rows,
      {
        errorMessage: 'Date invalide',
        id: 'row-ignored',
        normalizedData: null,
        rawData: { Date: 'bad-date' },
        rowIndex: 2,
        status: 'IGNORED',
      },
    ],
  };
}

function createCryptoDisposalImportBatch(): PortfolioTaxImportBatchWithRows {
  return {
    ...createImportBatch(),
    rows: [
      {
        errorMessage: null,
        id: 'row-disposal',
        normalizedData: {
          acquiredAt: '2026-03-18',
          amount: '900.00',
          feeAmount: '6.00',
          kind: 'CRYPTO_DISPOSAL',
          metadata: {
            cryptoDisposal: {
              globalAcquisitionCostAmount: '5800.00',
              globalPortfolioValueBeforeDisposalAmount: '7600.00',
            },
          },
          positionLabel: 'Bitcoin',
        },
        rawData: { Montant: '900.00' },
        rowIndex: 1,
        status: 'READY',
      },
    ],
  };
}

function createIncompleteCryptoDisposalImportBatch(): PortfolioTaxImportBatchWithRows {
  return {
    ...createImportBatch(),
    rows: [
      {
        errorMessage: null,
        id: 'row-incomplete-disposal',
        normalizedData: {
          acquiredAt: '2026-03-18',
          amount: '900.00',
          feeAmount: '6.00',
          kind: 'CRYPTO_DISPOSAL',
          metadata: {
            cryptoDisposal: {
              globalAcquisitionCostAmount: null,
              globalPortfolioValueBeforeDisposalAmount: null,
            },
          },
          positionLabel: 'Bitcoin',
        },
        rawData: { Montant: '900.00' },
        rowIndex: 1,
        status: 'READY',
      },
    ],
  };
}

function createBrokerageImportBatch(): PortfolioTaxImportBatchWithRows {
  return {
    ...createImportBatch(),
    fileName: 'cto.csv',
    id: 'batch-cto',
    kind: 'BROKERAGE_CSV',
    portfolioAccountId: 'account-cto',
    rows: [
      {
        errorMessage: null,
        id: 'row-cto',
        normalizedData: {
          acquiredAt: '2026-05-12',
          amount: '1000.00',
          costBasisAmount: null,
          feeAmount: null,
          kind: 'TRANSFER_IN',
          quantity: '10',
          unitPrice: '100.00',
        },
        rawData: { Montant: '1000.00' },
        rowIndex: 1,
        status: 'READY',
      },
    ],
  };
}

function createBrokerageDisposalImportBatch(): PortfolioTaxImportBatchWithRows {
  return {
    ...createBrokerageImportBatch(),
    rows: [
      {
        errorMessage: null,
        id: 'row-cto-disposal',
        normalizedData: {
          acquiredAt: '2026-03-18',
          amount: '480.00',
          costBasisAmount: '400.00',
          feeAmount: '8.50',
          kind: 'SECURITY_DISPOSAL',
          positionLabel: 'ETF World',
        },
        rawData: { Montant: '480.00' },
        rowIndex: 1,
        status: 'READY',
      },
    ],
  };
}

function createLifeInsuranceImportBatch(): PortfolioTaxImportBatchWithRows {
  return {
    ...createImportBatch(),
    fileName: 'assurance-vie.csv',
    id: 'batch-av',
    kind: 'LIFE_INSURANCE_CSV',
    portfolioAccountId: 'account-av',
    rows: [
      {
        errorMessage: null,
        id: 'row-av',
        normalizedData: {
          acquiredAt: '2026-05-12',
          amount: '800.00',
          kind: 'LIFE_INSURANCE_PRODUCT',
          productType: 'UNIT_LINKED',
          taxableProductAmount: '800.00',
          taxRegime: 'LIFE_INSURANCE_PRE_2017',
        },
        rawData: { Montant: '800.00' },
        rowIndex: 1,
        status: 'READY',
      },
    ],
  };
}

function createEmployeeSavingsImportBatch(): PortfolioTaxImportBatchWithRows {
  return {
    ...createImportBatch(),
    fileName: 'pee.csv',
    id: 'batch-pee',
    kind: 'EMPLOYEE_SAVINGS_CSV',
    portfolioAccountId: 'account-pee',
    rows: [
      {
        errorMessage: null,
        id: 'row-pee',
        normalizedData: {
          acquiredAt: '2026-01-10',
          amount: '1200.00',
          availableAt: '2031-01-10',
          kind: 'EMPLOYEE_SAVINGS_PAYMENT',
          positionLabel: 'PEE World',
          productType: 'EMPLOYEE_SAVINGS_UNIT',
          taxRegime: 'EMPLOYEE_SAVINGS_LOCKED',
        },
        rawData: { Montant: '1200.00' },
        rowIndex: 1,
        status: 'READY',
      },
    ],
  };
}
