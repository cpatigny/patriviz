'use server';

/**
 * @fileoverview Server actions for lazy-loaded fiscal import history data.
 */

import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import {
  listPrismaPortfolioTaxImportBatchPageByAccountIdForProfile,
  type PortfolioTaxImportBatchWithRows,
} from '@/lib/portfolio/tax/imports/portfolio-tax-import-repository';
import { enforceCurrentProfileRateLimit } from '@/lib/rate-limit/actions';
import { RATE_LIMIT_POLICY_NAMES } from '@/lib/rate-limit/policies';

import type { LoadPortfolioTaxImportBatchesActionResult } from './tax-import-history-action-model';

const TAX_IMPORT_BATCH_HISTORY_PAGE_SIZE = 5;
const TAX_IMPORT_ROW_PREVIEW_SIZE = 25;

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
  page?: number | undefined;
}): Promise<LoadPortfolioTaxImportBatchesActionResult> {
  if (!input.accountId.trim()) {
    return {
      message: TAX_IMPORT_BATCHES_NOT_FOUND_MESSAGE,
      status: 'error',
    };
  }

  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'loadPortfolioTaxImportBatchesAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.readExpensive,
    scope: input.accountId,
  });

  if (!rateLimit.ok) {
    return {
      message: rateLimit.message,
      status: 'error',
    };
  }

  const importBatchPage =
    await listPrismaPortfolioTaxImportBatchPageByAccountIdForProfile({
      accountId: input.accountId,
      currentPage: normalizeTaxImportBatchPage(input.page),
      pageSize: TAX_IMPORT_BATCH_HISTORY_PAGE_SIZE,
      profileId: currentProfile.profile.id,
      rowPreviewSize: TAX_IMPORT_ROW_PREVIEW_SIZE,
    });

  return {
    currentPage: importBatchPage.currentPage,
    importBatches: serializeTaxImportBatches(importBatchPage.items),
    pageCount: importBatchPage.pageCount,
    status: 'success',
    totalCount: importBatchPage.totalCount,
  };
}

function serializeTaxImportBatches(
  importBatches: readonly PortfolioTaxImportBatchWithRows[],
): PortfolioTaxImportBatchWithRows[] {
  return JSON.parse(
    JSON.stringify(importBatches),
  ) as PortfolioTaxImportBatchWithRows[];
}

function normalizeTaxImportBatchPage(page?: number) {
  return Number.isInteger(page) && page && page > 0 ? page : 1;
}
