import { render, screen } from '@testing-library/react';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import type { PortfolioTaxImportBatchSummary } from '@/lib/portfolio/portfolio-tax-import-repository';
import { AccountTaxImportCard } from './account-tax-import-card';

jest.mock('./tax-import-actions', () => ({
  applyPortfolioTaxImportBatchAction: jest.fn(),
  stageCryptoTaxImportCsvAction: jest.fn(),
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
    expect(screen.getByText('Import CSV crypto')).toBeTruthy();
    expect(
      screen.getByText(/crypto.csv · 2 lignes · à appliquer/),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: /Appliquer/i })).toBeTruthy();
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
  });
});

function createImportBatch(): PortfolioTaxImportBatchSummary {
  return {
    createdAt: new Date('2026-05-12T00:00:00.000Z'),
    fileName: 'crypto.csv',
    id: 'batch-1',
    kind: 'CRYPTO_CSV',
    portfolioAccountId: 'account-1',
    profileId: 'profile-1',
    rowCount: 2,
    status: 'STAGED',
    updatedAt: new Date('2026-05-12T00:00:00.000Z'),
  };
}
