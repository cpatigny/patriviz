/**
 * @fileoverview Service layer for staging fiscal import files before review.
 */

import { PORTFOLIO_TAX_IMPORT_KINDS } from '@/lib/constants/portfolio';

import { parseCryptoTaxImportCsv } from './portfolio-tax-import-csv';
import {
  createPrismaPortfolioTaxImportBatch,
  type PortfolioTaxImportBatchSummary,
} from './portfolio-tax-import-repository';

export type StageCryptoTaxImportCsvInput = {
  fileName?: string | null;
  portfolioAccountId?: string | null;
  profileId: string;
  text: string;
};

/**
 * Parses a crypto CSV and stages every row for user review.
 *
 * @param input Profile, optional account scope, source file name, and raw CSV.
 * @returns Created import batch summary, or `null` when the account scope is
 * inaccessible.
 */
export async function stageCryptoTaxImportCsv(
  input: StageCryptoTaxImportCsvInput,
): Promise<PortfolioTaxImportBatchSummary | null> {
  const rows = parseCryptoTaxImportCsv({ text: input.text });

  return createPrismaPortfolioTaxImportBatch({
    kind: PORTFOLIO_TAX_IMPORT_KINDS.cryptoCsv,
    metadata: {
      parser: 'CRYPTO_CSV_V1',
    },
    ...(input.fileName !== undefined ? { fileName: input.fileName } : {}),
    ...(input.portfolioAccountId !== undefined
      ? { portfolioAccountId: input.portfolioAccountId }
      : {}),
    profileId: input.profileId,
    rows,
  });
}
