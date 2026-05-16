'use server';

/**
 * @fileoverview Server actions for lazy-loaded fiscal import history data.
 */

import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import {
  listPrismaPortfolioTaxImportBatchesByAccountIdForProfile,
  type PortfolioTaxImportBatchWithRows,
} from '@/lib/portfolio/tax/imports/portfolio-tax-import-repository';

export type LoadPortfolioTaxImportBatchesActionResult =
  | {
      message: string;
      status: 'error';
    }
  | {
      importBatches: PortfolioTaxImportBatchWithRows[];
      status: 'success';
    };

const TAX_IMPORT_BATCHES_NOT_FOUND_MESSAGE =
  'Les imports fiscaux de ce compte ne sont pas accessibles.';

/**
 * Loads fiscal import batches for one account only when the import accordion is
 * opened.
 *
 * @param input Account identifier selected by the fiscal-history UI.
 * @returns Import batches with staged rows, or an error state.
 */
export async function loadPortfolioTaxImportBatchesAction(input: {
  accountId: string;
}): Promise<LoadPortfolioTaxImportBatchesActionResult> {
  if (!input.accountId.trim()) {
    return {
      message: TAX_IMPORT_BATCHES_NOT_FOUND_MESSAGE,
      status: 'error',
    };
  }

  const currentProfile = await requireCurrentProfile();
  const importBatches =
    await listPrismaPortfolioTaxImportBatchesByAccountIdForProfile({
      accountId: input.accountId,
      profileId: currentProfile.profile.id,
    });

  return {
    importBatches: serializeTaxImportBatches(importBatches),
    status: 'success',
  };
}

function serializeTaxImportBatches(
  importBatches: readonly PortfolioTaxImportBatchWithRows[],
): PortfolioTaxImportBatchWithRows[] {
  return JSON.parse(
    JSON.stringify(importBatches),
  ) as PortfolioTaxImportBatchWithRows[];
}
