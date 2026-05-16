import { render, screen } from '@testing-library/react';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_TAX_EXIT_MODES,
} from '@/lib/constants/portfolio';
import type { PortfolioAccountSummary } from '@/lib/types/portfolio';

import { AccountFiscalCard } from './account-fiscal-card';

jest.mock('../../actions', () => ({
  updatePortfolioAccountTaxAssumptionsAction: jest.fn(),
}));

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

describe('AccountFiscalCard', () => {
  it('combines employee-savings fiscal assumptions and history into one fiscal card', () => {
    render(
      <AccountFiscalCard
        account={{
          ...createAccount(PORTFOLIO_ACCOUNT_KINDS.pee),
          taxExitMode: PORTFOLIO_TAX_EXIT_MODES.standardUnlocking,
        }}
        positions={[]}
        readOnly={false}
        taxLots={[]}
      />,
    );

    expect(screen.getAllByText('Fiscalité')).toHaveLength(1);
    expect(
      screen.getByRole('heading', { name: 'Fiscalité du compte' }),
    ).toBeTruthy();
    expect(
      screen.getByRole('heading', { name: 'Paramètres fiscaux du compte' }),
    ).toBeTruthy();
    expect(
      screen.getByRole('heading', {
        name: 'Données fiscales utilisées pour l’estimation',
      }),
    ).toBeTruthy();
  });

  it('does not render when an account kind has no fiscal controls', () => {
    const { container } = render(
      <AccountFiscalCard
        account={createAccount(PORTFOLIO_ACCOUNT_KINDS.livretA)}
        positions={[]}
        readOnly={false}
        taxLots={[]}
      />,
    );

    expect(container.innerHTML).toBe('');
  });
});

function createAccount(kind: PortfolioAccountSummary['kind']) {
  return {
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    currency: 'EUR',
    id: 'account-1',
    institution: null,
    isArchived: false,
    kind,
    name: 'Compte retraite',
    openedAt: new Date('2021-04-12T00:00:00.000Z'),
    perAnnuityStartAge: null,
    perAnnuityType: null,
    perContributionDeductibility: null,
    perDeductedContributionShareBps: null,
    taxExitMode: null,
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  } satisfies PortfolioAccountSummary;
}
