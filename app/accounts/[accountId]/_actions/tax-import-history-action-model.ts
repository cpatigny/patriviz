/**
 * @fileoverview Shared fiscal import history action contracts.
 */

import type { PortfolioTaxImportBatchWithRows } from '@/lib/portfolio/tax/imports/portfolio-tax-import-repository';

/**
 * Result returned by the lazy fiscal import history server action.
 */
export type LoadPortfolioTaxImportBatchesActionResult =
  | {
      message: string;
      status: 'error';
    }
  | {
      currentPage: number;
      importBatches: PortfolioTaxImportBatchWithRows[];
      pageCount: number;
      status: 'success';
      totalCount: number;
    };
