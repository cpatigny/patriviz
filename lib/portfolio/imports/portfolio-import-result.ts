/**
 * @fileoverview Shared terminal transitions for locked portfolio imports.
 */
import type { ApplyPortfolioImportBatchTransactionContext } from './portfolio-import-repository';

/**
 * Groups equal failure messages so invalid rows don't add one query per line.
 * @param context Locked batch and its scoped status writers.
 * @param result Rows actually persisted plus blocked rows from preview/apply.
 * @returns Final counts after the batch becomes terminal.
 */
export async function finishPortfolioImport(
  context: ApplyPortfolioImportBatchTransactionContext,
  result: {
    appliedRowIds: string[];
    failedRows: number;
    invalidRows: { errorMessage: string; rowId: string }[];
  },
) {
  const failures = new Map<string, string[]>();
  for (const row of result.invalidRows) {
    const ids = failures.get(row.errorMessage) ?? [];
    ids.push(row.rowId);
    failures.set(row.errorMessage, ids);
  }
  await context.updateRowsStatus({
    rowIds: result.appliedRowIds,
    status: 'APPLIED',
  });
  for (const [errorMessage, rowIds] of failures) {
    await context.updateRowsStatus({ errorMessage, rowIds, status: 'ERROR' });
  }
  const updated = await context.updateBatchStatus(
    result.failedRows ? 'FAILED' : 'APPLIED',
  );
  if (!updated) throw new Error('Locked portfolio import state changed.');
  return {
    appliedRows: result.appliedRowIds.length,
    batchId: context.batch.id,
    failedRows: result.failedRows,
    ok: true,
  } as const;
}
