import { describe, expect, it, jest } from '@jest/globals';

import { PORTFOLIO_TAX_IMPORT_KINDS } from '@/lib/constants/portfolio';
import type * as PortfolioTaxImportRepositoryModule from './portfolio-tax-import-repository';

type CreatePortfolioTaxImportBatchMock =
  typeof PortfolioTaxImportRepositoryModule.createPrismaPortfolioTaxImportBatch;

const createPrismaPortfolioTaxImportBatchMock =
  jest.fn() as jest.MockedFunction<CreatePortfolioTaxImportBatchMock>;

jest.mock('./portfolio-tax-import-repository', () => ({
  createPrismaPortfolioTaxImportBatch: createPrismaPortfolioTaxImportBatchMock,
}));

describe('portfolio tax import services', () => {
  it('stages parsed crypto CSV rows into an import batch', async () => {
    createPrismaPortfolioTaxImportBatchMock.mockResolvedValueOnce({
      createdAt: new Date('2026-05-12T00:00:00.000Z'),
      fileName: 'crypto.csv',
      id: 'batch-1',
      kind: PORTFOLIO_TAX_IMPORT_KINDS.cryptoCsv,
      portfolioAccountId: 'account-1',
      profileId: 'profile-1',
      rowCount: 1,
      status: 'STAGED',
      updatedAt: new Date('2026-05-12T00:00:00.000Z'),
    });
    const { stageCryptoTaxImportCsv } = await import('./portfolio-tax-imports');

    await expect(
      stageCryptoTaxImportCsv({
        fileName: 'crypto.csv',
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
        text: [
          'Date;Type;Montant;Frais',
          '2026-01-10;Achat;1000.00;12.50',
        ].join('\n'),
      }),
    ).resolves.toMatchObject({ id: 'batch-1' });
    expect(createPrismaPortfolioTaxImportBatchMock).toHaveBeenCalledWith(
      expect.objectContaining({
        fileName: 'crypto.csv',
        kind: PORTFOLIO_TAX_IMPORT_KINDS.cryptoCsv,
        metadata: { parser: 'CRYPTO_CSV_V1' },
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
        rows: [
          expect.objectContaining({
            normalizedData: expect.objectContaining({
              amount: '1000.00',
            }),
            rowIndex: 1,
          }),
        ],
      }),
    );
  });
});
