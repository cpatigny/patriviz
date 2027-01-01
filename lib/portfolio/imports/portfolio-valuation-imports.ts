/**
 * @fileoverview Staging and application service for portfolio valuation CSV
 * imports.
 */

import { z } from 'zod';

import {
  PORTFOLIO_IMPORT_KINDS,
  PORTFOLIO_VALUATION_SOURCES,
} from '@/lib/constants/portfolio';
import type { PortfolioAccountSummary } from '@/lib/types/portfolio';
import {
  isDateOnlyOnOrBeforeToday,
  isDateOnlyOnOrAfterDate,
  parseDateOnlyToUtcDate,
} from '@/lib/validation/date-only';

import { normalizeValuationValue } from '../portfolio-valuation-normalization';
import { findPrismaPortfolioAccountByIdForProfile } from '../portfolio-account-repository';
import { listPrismaPortfolioPositionsByAccountIdForProfile } from '../portfolio-position-repository';
import type { PersistPortfolioValuationSnapshotInput } from '../portfolio-valuations';
import { upsertPrismaPortfolioValuationSnapshotsInTransaction } from '../portfolio-valuation-repository';
import {
  normalizePortfolioImportCsvDate,
  normalizePortfolioImportCsvPositiveMoney,
  normalizePortfolioImportCurrency,
  normalizePortfolioImportCsvToken,
  parsePortfolioImportCsvRecords,
  readPortfolioImportCsvValue,
  type PortfolioImportCsvRecord,
} from './portfolio-import-csv';
import { finishPortfolioImport } from './portfolio-import-result';
import { hashPortfolioImportRow } from './portfolio-import-hash';
import {
  applyPrismaPortfolioImportBatchTransaction,
  createPrismaPortfolioImportBatch,
  type PortfolioImportBatchSummary,
  type PortfolioImportBatchWithRows,
  type PortfolioImportRowInput,
} from './portfolio-import-repository';

export type StagePortfolioValuationsCsvInput = {
  fileName?: string | null;
  portfolioAccountId: string;
  profileId: string;
  text: string;
};

export type ApplyPortfolioValuationsImportBatchResult =
  | {
      appliedRows: number;
      batchId: string;
      failedRows: number;
      ok: true;
    }
  | {
      code: 'BATCH_NOT_FOUND' | 'INVALID_BATCH_KIND';
      ok: false;
    };

/**
 * Parses and stages a Patriviz valuation CSV for review.
 *
 * @param input Profile/account scope plus raw CSV content.
 * @returns Created import batch summary, or null when the account is
 * inaccessible.
 */
export async function stagePortfolioValuationsCsv(
  input: StagePortfolioValuationsCsvInput,
): Promise<PortfolioImportBatchSummary | null> {
  const account = await findPrismaPortfolioAccountByIdForProfile(
    input.profileId,
    input.portfolioAccountId,
  );

  if (!account) {
    return null;
  }

  const positions = (
    await listPrismaPortfolioPositionsByAccountIdForProfile(
      input.profileId,
      input.portfolioAccountId,
    )
  ).filter((position) => !position.isArchived);
  const rows = parsePortfolioImportCsvRecords(input.text).map((record, index) =>
    parseValuationImportRow({
      account,
      positions,
      record,
      rowIndex: index + 1,
    }),
  );

  return createPrismaPortfolioImportBatch({
    fileName: input.fileName ?? null,
    kind: PORTFOLIO_IMPORT_KINDS.valuationsCsv,
    metadata: { parser: 'VALUATIONS_CSV_V1' },
    portfolioAccountId: input.portfolioAccountId,
    profileId: input.profileId,
    rows: rejectValuationConflicts(rows),
  });
}

/**
 * Applies all ready rows from a staged valuation import batch.
 *
 * @param input Scoped profile/account/batch identifiers.
 * @returns Application summary, or a stable error when inaccessible.
 */
export async function applyPortfolioValuationsImportBatch(input: {
  batchId: string;
  portfolioAccountId: string;
  profileId: string;
}): Promise<ApplyPortfolioValuationsImportBatchResult> {
  const result = await applyPrismaPortfolioImportBatchTransaction(
    {
      batchId: input.batchId,
      profileId: input.profileId,
    },
    async (context, transaction) => {
      if (
        context.batch.kind !== PORTFOLIO_IMPORT_KINDS.valuationsCsv ||
        context.batch.portfolioAccountId !== input.portfolioAccountId
      ) {
        return { code: 'INVALID_BATCH_KIND', ok: false } as const;
      }

      const rowResults = await getValuationImportRowsToApply({
        batch: context.batch,
        openedAt: context.openedAt,
        currency: context.currency,
        portfolioAccountId: input.portfolioAccountId,
        profileId: input.profileId,
        transaction,
      });

      if (rowResults.inputs.length > 0) {
        await upsertPrismaPortfolioValuationSnapshotsInTransaction(
          transaction,
          rowResults.inputs,
        );
      }

      return finishPortfolioImport(context, rowResults);
    },
  );

  return result ?? { code: 'BATCH_NOT_FOUND', ok: false };
}

function parseValuationImportRow({
  account,
  positions,
  record,
  rowIndex,
}: {
  account: Pick<PortfolioAccountSummary, 'currency' | 'openedAt'>;
  positions: PositionResolutionCandidate[];
  record: PortfolioImportCsvRecord;
  rowIndex: number;
}): PortfolioImportRowInput {
  const valuedAt = normalizePortfolioImportCsvDate(
    readPortfolioImportCsvValue(record, 'date'),
  );
  const value = normalizePortfolioImportCsvPositiveMoney(
    readPortfolioImportCsvValue(record, 'value'),
  );
  const currency = normalizePortfolioImportCurrency(
    readPortfolioImportCsvValue(record, 'currency'),
    account.currency,
  );

  if (!valuedAt || !value || !currency) {
    return {
      errorMessage:
        'Ligne invalide : renseignez une date, une valeur positive et la devise du compte.',
      rawData: record,
      rowIndex,
      status: 'ERROR',
    };
  }

  if (!isDateOnlyOnOrBeforeToday(valuedAt)) {
    return {
      errorMessage:
        'Ligne invalide : la date de valorisation ne peut pas être dans le futur.',
      rawData: record,
      rowIndex,
      status: 'ERROR',
    };
  }

  if (!isDateOnlyOnOrAfterDate(valuedAt, account.openedAt)) {
    return {
      errorMessage: 'La valorisation précède l’ouverture du compte.',
      rawData: record,
      rowIndex,
      status: 'ERROR',
    };
  }

  const positionResolution = resolveImportedPosition({
    isin: readPortfolioImportCsvValue(record, 'isin'),
    label: readPortfolioImportCsvValue(record, 'position_label'),
    positions,
    symbol: readPortfolioImportCsvValue(record, 'symbol'),
  });

  if (!positionResolution.ok) {
    return {
      errorMessage: positionResolution.message,
      rawData: record,
      rowIndex,
      status: 'NEEDS_RESOLUTION',
    };
  }

  const normalizedData = {
    currency,
    positionId: positionResolution.position.id,
    positionLabel: positionResolution.position.label,
    value,
    valuedAt,
  };

  return {
    normalizedData,
    rawData: record,
    rowHash: hashPortfolioImportRow(normalizedData),
    rowIndex,
    status: 'READY',
  };
}

/** Reject every conflicting row so CSV order never chooses the surviving value. */
function rejectValuationConflicts<
  T extends {
    status: PortfolioImportRowInput['status'];
    normalizedData?: unknown;
  },
>(rows: readonly T[]) {
  const keys = rows.map((row) => {
    if (row.status !== 'READY') return null;
    const parsed = valuationImportNormalizedDataSchema.safeParse(
      row.normalizedData,
    );
    return parsed.success
      ? parsed.data.positionId + ':' + parsed.data.valuedAt
      : null;
  });
  const seen = new Set<string>();
  const conflicts = new Set<string>();
  for (const key of keys) {
    if (!key) continue;
    if (seen.has(key)) conflicts.add(key);
    seen.add(key);
  }
  return rows.map((row, index) => {
    const key = keys[index];
    return key && conflicts.has(key)
      ? {
          ...row,
          status: 'ERROR' as const,
          errorMessage:
            'Plusieurs valeurs pour ce support à la même date. Conservez une seule ligne.',
        }
      : row;
  });
}

async function getValuationImportRowsToApply(input: {
  openedAt: Date;
  currency: string;
  batch: PortfolioImportBatchWithRows;
  portfolioAccountId: string;
  profileId: string;
  transaction: Parameters<
    typeof upsertPrismaPortfolioValuationSnapshotsInTransaction
  >[0];
}) {
  const appliedRowIds: string[] = [];
  const invalidRows: Array<{ errorMessage: string; rowId: string }> = [];
  const inputs: PersistPortfolioValuationSnapshotInput[] = [];
  let failedRows = 0;

  const positions = await input.transaction.portfolioPosition.findMany({
    select: { id: true },
    where: {
      isArchived: false,
      portfolioAccountId: input.portfolioAccountId,
      portfolioAccount: { profileId: input.profileId, isArchived: false },
    },
  });
  const available = new Set(positions.map((position) => position.id));
  const rows = rejectValuationConflicts(input.batch.rows);
  rows.forEach((row, index) => {
    if (row.status === 'ERROR' && input.batch.rows[index]?.status === 'READY') {
      invalidRows.push({
        rowId: row.id,
        errorMessage: row.errorMessage ?? 'Conflit de valorisation.',
      });
    }
  });
  for (const row of rows) {
    if (row.status === 'ERROR' || row.status === 'NEEDS_RESOLUTION') {
      failedRows += 1;
      continue;
    }

    if (row.status !== 'READY') {
      continue;
    }

    const normalizedData = valuationImportNormalizedDataSchema.safeParse(
      row.normalizedData,
    );

    if (!normalizedData.success) {
      invalidRows.push({
        errorMessage: 'Donnée de valorisation normalisée invalide.',
        rowId: row.id,
      });
      failedRows += 1;
      continue;
    }

    if (!available.has(normalizedData.data.positionId)) {
      invalidRows.push({
        errorMessage:
          'Support introuvable : corrigez le CSV ou recréez le support avant application.',
        rowId: row.id,
      });
      failedRows += 1;
      continue;
    }

    const valuedAt = parseDateOnlyToUtcDate(normalizedData.data.valuedAt);

    if (
      !valuedAt ||
      !isDateOnlyOnOrAfterDate(normalizedData.data.valuedAt, input.openedAt) ||
      normalizedData.data.currency !== input.currency
    ) {
      invalidRows.push({
        errorMessage:
          'Date ou devise de valorisation incompatible avec le compte.',
        rowId: row.id,
      });
      failedRows += 1;
      continue;
    }

    inputs.push({
      portfolioPositionId: normalizedData.data.positionId,
      source: PORTFOLIO_VALUATION_SOURCES.manual,
      value: normalizedData.data.value,
      valuedAt,
    });
    appliedRowIds.push(row.id);
  }

  return { appliedRowIds, failedRows, inputs, invalidRows };
}

type PositionResolutionCandidate = {
  id: string;
  isin: string | null;
  label: string;
  symbol: string | null;
};

function resolveImportedPosition(input: {
  isin: string;
  label: string;
  positions: readonly PositionResolutionCandidate[];
  symbol: string;
}):
  | { ok: true; position: PositionResolutionCandidate }
  | { message: string; ok: false } {
  const isin = input.isin.trim().toUpperCase();
  const symbol = input.symbol.trim().toUpperCase();
  const label = normalizePortfolioImportCsvToken(input.label);

  const isinMatch = getUniquePositionMatch(
    input.positions.filter((position) => position.isin?.toUpperCase() === isin),
  );

  if (isin && isinMatch) {
    return { ok: true, position: isinMatch };
  }

  const symbolMatch = getUniquePositionMatch(
    input.positions.filter(
      (position) => position.symbol?.toUpperCase() === symbol,
    ),
  );

  if (symbol && symbolMatch) {
    return { ok: true, position: symbolMatch };
  }

  const labelMatch = getUniquePositionMatch(
    input.positions.filter(
      (position) => normalizePortfolioImportCsvToken(position.label) === label,
    ),
  );

  if (label && labelMatch) {
    return { ok: true, position: labelMatch };
  }

  return {
    message:
      'Support introuvable ou ambigu : renseignez un ISIN, un symbole ou un libellé unique.',
    ok: false,
  };
}

function getUniquePositionMatch<T>(positions: readonly T[]) {
  return positions.length === 1 ? positions[0] : null;
}

const valuationImportNormalizedDataSchema = z.object({
  currency: z.string().length(3),
  positionId: z.string().min(1),
  positionLabel: z.string().min(1),
  value: z.string().refine((value) => normalizeValuationValue(value) !== null),
  valuedAt: z
    .string()
    .refine((value) => parseDateOnlyToUtcDate(value) !== null)
    .refine(isDateOnlyOnOrBeforeToday),
});

export type PortfolioValuationImportNormalizedData = z.infer<
  typeof valuationImportNormalizedDataSchema
>;
