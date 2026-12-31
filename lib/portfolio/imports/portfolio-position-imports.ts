/**
 * @fileoverview Staging and application service for portfolio position CSV
 * imports.
 */

import { z } from 'zod';

import {
  PORTFOLIO_IMPORT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
} from '@/lib/constants/portfolio';
import type { Prisma } from '@/lib/generated/prisma/client';
import { isPortfolioPositionAssetTypeAllowedForAccountKind } from '@/lib/portfolio/portfolio-position-capabilities';
import type {
  PortfolioAccountKind,
  PortfolioPositionAssetType,
} from '@/lib/types/portfolio';
import { parseDateOnlyToUtcDate } from '@/lib/validation/date-only';

import { findPrismaPortfolioAccountByIdForProfile } from '../portfolio-account-repository';
import {
  createPrismaPortfolioPositionInTransaction,
  listPrismaPortfolioPositionsByAccountIdForProfile,
} from '../portfolio-position-repository';
import {
  createPortfolioPosition,
  type CreatePortfolioPositionInput,
} from '../portfolio-positions';
import {
  normalizePortfolioImportCsvDate,
  normalizePortfolioImportCsvToken,
  normalizePortfolioImportOptionalNonNegativeDecimal,
  normalizePortfolioImportOptionalPositiveDecimal,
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

export type StagePortfolioPositionsCsvInput = {
  fileName?: string | null;
  portfolioAccountId: string;
  profileId: string;
  text: string;
};

export type ApplyPortfolioPositionsImportBatchResult =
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
 * Parses and stages a Patriviz position CSV for review.
 *
 * @param input Profile/account scope plus raw CSV content.
 * @returns Created import batch summary, or null when the account is
 * inaccessible.
 */
export async function stagePortfolioPositionsCsv(
  input: StagePortfolioPositionsCsvInput,
): Promise<PortfolioImportBatchSummary | null> {
  const account = await findPrismaPortfolioAccountByIdForProfile(
    input.profileId,
    input.portfolioAccountId,
  );

  if (!account) {
    return null;
  }

  const existingPositions =
    await listPrismaPortfolioPositionsByAccountIdForProfile(
      input.profileId,
      input.portfolioAccountId,
    );
  const duplicateScope = createPositionDuplicateScope(existingPositions);
  const rows = parsePortfolioImportCsvRecords(input.text).map((record, index) =>
    parsePositionImportRow({
      accountId: input.portfolioAccountId,
      accountKind: account.kind,
      duplicateScope,
      profileId: input.profileId,
      record,
      rowIndex: index + 1,
    }),
  );

  return createPrismaPortfolioImportBatch({
    fileName: input.fileName ?? null,
    kind: PORTFOLIO_IMPORT_KINDS.positionsCsv,
    metadata: { parser: 'POSITIONS_CSV_V1' },
    portfolioAccountId: input.portfolioAccountId,
    profileId: input.profileId,
    rows,
  });
}

/**
 * Applies all ready rows from a staged position import batch.
 *
 * @param input Scoped profile/account/batch identifiers.
 * @returns Application summary, or a stable error when inaccessible.
 */
export async function applyPortfolioPositionsImportBatch(input: {
  batchId: string;
  portfolioAccountId: string;
  profileId: string;
}): Promise<ApplyPortfolioPositionsImportBatchResult> {
  const result = await applyPrismaPortfolioImportBatchTransaction(
    {
      batchId: input.batchId,
      profileId: input.profileId,
    },
    async (context, transaction) => {
      if (
        context.batch.kind !== PORTFOLIO_IMPORT_KINDS.positionsCsv ||
        context.batch.portfolioAccountId !== input.portfolioAccountId
      ) {
        return { code: 'INVALID_BATCH_KIND', ok: false } as const;
      }

      const rowResults = await applyPositionImportRows({
        batch: context.batch,
        portfolioAccountId: input.portfolioAccountId,
        profileId: input.profileId,
        transaction,
      });

      return finishPortfolioImport(context, rowResults);
    },
  );

  return result ?? { code: 'BATCH_NOT_FOUND', ok: false };
}

function parsePositionImportRow({
  accountId,
  accountKind,
  duplicateScope,
  profileId,
  record,
  rowIndex,
}: {
  accountId: string;
  accountKind: PortfolioAccountKind;
  duplicateScope: PositionDuplicateScope;
  profileId: string;
  record: PortfolioImportCsvRecord;
  rowIndex: number;
}): PortfolioImportRowInput {
  const normalizedDataResult = getPositionImportNormalizedData({
    accountId,
    accountKind,
    profileId,
    record,
  });

  if (!normalizedDataResult.ok) {
    return {
      errorMessage: normalizedDataResult.message,
      rawData: record,
      rowIndex,
      status: 'ERROR',
    };
  }

  const duplicateMessage = getPositionImportDuplicateMessage(
    duplicateScope,
    normalizedDataResult.data,
  );

  if (duplicateMessage) {
    return {
      errorMessage: duplicateMessage,
      normalizedData: normalizedDataResult.data,
      rawData: record,
      rowIndex,
      status: 'ERROR',
    };
  }

  rememberPositionImportDuplicateKeys(
    duplicateScope,
    normalizedDataResult.data,
  );

  return {
    normalizedData: normalizedDataResult.data,
    rawData: record,
    rowHash: hashPortfolioImportRow(normalizedDataResult.data),
    rowIndex,
    status: 'READY',
  };
}

function getPositionImportNormalizedData(input: {
  accountId: string;
  accountKind: PortfolioAccountKind;
  profileId: string;
  record: PortfolioImportCsvRecord;
}):
  | { data: PortfolioPositionImportNormalizedData; ok: true }
  | { message: string; ok: false } {
  const label = readPortfolioImportCsvValue(input.record, 'position_label');
  const assetType = readPortfolioImportCsvValue(input.record, 'asset_type')
    .trim()
    .toUpperCase();

  if (!label || !assetType) {
    return {
      message: 'Ligne invalide : renseignez un libellé et un type de support.',
      ok: false,
    };
  }

  if (!isPortfolioPositionAssetType(assetType)) {
    return {
      message: 'Ligne invalide : ce type de support n’est pas reconnu.',
      ok: false,
    };
  }

  if (
    !isPortfolioPositionAssetTypeAllowedForAccountKind(
      input.accountKind,
      assetType,
    )
  ) {
    return {
      message: 'Ce type de support n’est pas disponible pour ce compte.',
      ok: false,
    };
  }

  const metadata = getPositionImportMetadata(input.record);

  if (!metadata.ok) {
    return metadata;
  }

  return {
    data: {
      accountId: input.accountId,
      assetType,
      fundProvider: readOptionalImportText(input.record, 'fund_provider'),
      fundShareClass: readOptionalImportText(input.record, 'fund_share_class'),
      isin: normalizeOptionalImportIsin(input.record),
      label: label.trim(),
      profileId: input.profileId,
      symbol: readOptionalImportText(input.record, 'symbol'),
      ...metadata.data,
    },
    ok: true,
  };
}

function getPositionImportMetadata(record: PortfolioImportCsvRecord):
  | {
      data: Pick<
        CreatePortfolioPositionInput,
        | 'bondCouponRate'
        | 'bondIssuer'
        | 'bondMaturityDate'
        | 'bondNominalValue'
        | 'cryptoCustody'
        | 'cryptoNetwork'
        | 'scpiSharePrice'
        | 'scpiWithdrawalPrice'
      >;
      ok: true;
    }
  | { message: string; ok: false } {
  const scpiSharePrice = normalizeOptionalMoneyField(
    record,
    'scpi_share_price',
  );
  const scpiWithdrawalPrice = normalizeOptionalMoneyField(
    record,
    'scpi_withdrawal_price',
  );
  const bondNominalValue = normalizeOptionalMoneyField(
    record,
    'bond_nominal_value',
  );
  const bondCouponRate = normalizeOptionalPercentageField(
    record,
    'bond_coupon_rate',
  );
  const bondMaturityDate = normalizeOptionalDateField(
    record,
    'bond_maturity_date',
  );

  if (
    scpiSharePrice === 'INVALID' ||
    scpiWithdrawalPrice === 'INVALID' ||
    bondNominalValue === 'INVALID' ||
    bondCouponRate === 'INVALID' ||
    bondMaturityDate === 'INVALID'
  ) {
    return {
      message: getPositionImportMetadataErrorMessage({
        bondCouponRate,
        bondMaturityDate,
        bondNominalValue,
        scpiSharePrice,
        scpiWithdrawalPrice,
      }),
      ok: false,
    };
  }

  return {
    data: {
      bondCouponRate,
      bondIssuer: readOptionalImportText(record, 'bond_issuer'),
      bondMaturityDate,
      bondNominalValue,
      cryptoCustody: readOptionalImportText(record, 'crypto_custody'),
      cryptoNetwork: readOptionalImportText(record, 'crypto_network'),
      scpiSharePrice,
      scpiWithdrawalPrice,
    },
    ok: true,
  };
}

function getPositionImportMetadataErrorMessage(input: {
  bondCouponRate: string | null;
  bondMaturityDate: string | null;
  bondNominalValue: string | null;
  scpiSharePrice: string | null;
  scpiWithdrawalPrice: string | null;
}) {
  if (input.scpiSharePrice === 'INVALID') {
    return 'Ligne invalide : le prix de part SCPI (scpi_share_price) doit être vide ou strictement positif.';
  }

  if (input.scpiWithdrawalPrice === 'INVALID') {
    return 'Ligne invalide : le prix de retrait SCPI (scpi_withdrawal_price) doit être vide ou strictement positif.';
  }

  if (input.bondNominalValue === 'INVALID') {
    return 'Ligne invalide : le nominal obligation (bond_nominal_value) doit être vide ou strictement positif.';
  }

  if (input.bondCouponRate === 'INVALID') {
    return 'Ligne invalide : le coupon annuel (bond_coupon_rate) doit être vide ou compris entre 0 et 100.';
  }

  if (input.bondMaturityDate === 'INVALID') {
    return 'Ligne invalide : l’échéance obligation (bond_maturity_date) doit être une date AAAA-MM-JJ ou JJ/MM/AAAA.';
  }

  return 'Ligne invalide : corrigez les champs spécifiques au type de support.';
}

async function applyPositionImportRows(input: {
  batch: PortfolioImportBatchWithRows;
  portfolioAccountId: string;
  profileId: string;
  transaction: Prisma.TransactionClient;
}) {
  const appliedRowIds: string[] = [];
  const invalidRows: Array<{ errorMessage: string; rowId: string }> = [];
  let failedRows = 0;

  const existing = await input.transaction.portfolioPosition.findMany({
    where: {
      portfolioAccountId: input.portfolioAccountId,
      portfolioAccount: { profileId: input.profileId, isArchived: false },
      isArchived: false,
    },
    select: { label: true, isin: true },
  });
  const scope = createPositionDuplicateScope(existing);
  for (const row of input.batch.rows) {
    if (row.status === 'ERROR' || row.status === 'NEEDS_RESOLUTION') {
      failedRows += 1;
      continue;
    }

    if (row.status !== 'READY') {
      continue;
    }

    const normalizedData = positionImportNormalizedDataSchema.safeParse(
      row.normalizedData,
    );

    if (
      !normalizedData.success ||
      normalizedData.data.accountId !== input.portfolioAccountId ||
      normalizedData.data.profileId !== input.profileId
    ) {
      invalidRows.push({
        errorMessage: 'Donnée de support normalisée invalide.',
        rowId: row.id,
      });
      failedRows += 1;
      continue;
    }

    const duplicate = getPositionImportDuplicateMessage(
      scope,
      normalizedData.data,
    );
    if (duplicate) {
      invalidRows.push({ errorMessage: duplicate, rowId: row.id });
      failedRows++;
      continue;
    }
    const result = await createPortfolioPosition(
      (profileId, accountId) =>
        findPortfolioImportAccountInTransaction(input.transaction, {
          accountId,
          profileId,
        }),
      (positionInput) =>
        createPrismaPortfolioPositionInTransaction(
          input.transaction,
          positionInput,
        ),
      normalizedData.data,
    );

    if (!result.ok) {
      invalidRows.push({
        errorMessage: getPositionImportApplyErrorMessage(result.code),
        rowId: row.id,
      });
      failedRows += 1;
      continue;
    }

    rememberPositionImportDuplicateKeys(scope, normalizedData.data);
    appliedRowIds.push(row.id);
  }

  return { appliedRowIds, failedRows, invalidRows };
}

async function findPortfolioImportAccountInTransaction(
  transaction: Prisma.TransactionClient,
  input: { accountId: string; profileId: string },
) {
  return transaction.portfolioAccount.findFirst({
    select: { id: true, kind: true },
    where: {
      id: input.accountId,
      isArchived: false,
      profileId: input.profileId,
    },
  });
}

function getPositionImportApplyErrorMessage(code: string) {
  if (code === 'DUPLICATE_ISIN') {
    return 'Cet ISIN est déjà utilisé par un autre support de ce compte.';
  }

  if (code === 'ASSET_TYPE_NOT_ALLOWED_FOR_ACCOUNT') {
    return 'Ce type de support n’est pas disponible pour ce compte.';
  }

  if (code === 'SINGLE_BALANCE_POSITION_ALREADY_EXISTS') {
    return 'Ce compte suit un solde unique et ne peut pas recevoir de support importé.';
  }

  return 'Support impossible à créer : vérifiez le libellé, le type et les champs requis.';
}

type PositionDuplicateScope = {
  labels: Set<string>;
  isins: Set<string>;
};

function createPositionDuplicateScope(
  positions: ReadonlyArray<{ isin: string | null; label: string }>,
): PositionDuplicateScope {
  return {
    isins: new Set(
      positions
        .map((position) => position.isin?.trim().toUpperCase() ?? '')
        .filter(Boolean),
    ),
    labels: new Set(
      positions.map((position) =>
        normalizePortfolioImportCsvToken(position.label),
      ),
    ),
  };
}

function getPositionImportDuplicateMessage(
  scope: PositionDuplicateScope,
  position: PortfolioPositionImportNormalizedData,
) {
  if (position.isin && scope.isins.has(position.isin)) {
    return 'Un support existe déjà avec cet ISIN sur ce compte.';
  }

  if (scope.labels.has(normalizePortfolioImportCsvToken(position.label))) {
    return 'Un support existe déjà avec ce libellé sur ce compte.';
  }

  return null;
}

function isPortfolioPositionAssetType(
  value: string,
): value is PortfolioPositionAssetType {
  return Object.values(PORTFOLIO_POSITION_ASSET_TYPES).includes(
    value as PortfolioPositionAssetType,
  );
}

function rememberPositionImportDuplicateKeys(
  scope: PositionDuplicateScope,
  position: PortfolioPositionImportNormalizedData,
) {
  if (position.isin) {
    scope.isins.add(position.isin);
  }

  scope.labels.add(normalizePortfolioImportCsvToken(position.label));
}

function readOptionalImportText(
  record: PortfolioImportCsvRecord,
  header: string,
) {
  const value = readPortfolioImportCsvValue(record, header).trim();

  return value ? value : null;
}

function normalizeOptionalImportIsin(record: PortfolioImportCsvRecord) {
  const value = readPortfolioImportCsvValue(record, 'isin')
    .trim()
    .toUpperCase();

  return value || null;
}

function normalizeOptionalMoneyField(
  record: PortfolioImportCsvRecord,
  header: string,
) {
  return normalizePortfolioImportOptionalPositiveDecimal(
    readPortfolioImportCsvValue(record, header),
    2,
  );
}

function normalizeOptionalNonNegativeDecimalField(
  record: PortfolioImportCsvRecord,
  header: string,
  fractionDigits: number,
) {
  return normalizePortfolioImportOptionalNonNegativeDecimal(
    readPortfolioImportCsvValue(record, header),
    fractionDigits,
  );
}

function normalizeOptionalPercentageField(
  record: PortfolioImportCsvRecord,
  header: string,
) {
  const value = normalizeOptionalNonNegativeDecimalField(record, header, 4);

  if (value === null || value === 'INVALID') {
    return value;
  }

  return Number(value) <= 100 ? value : 'INVALID';
}

function normalizeOptionalDateField(
  record: PortfolioImportCsvRecord,
  header: string,
) {
  const value = readPortfolioImportCsvValue(record, header);

  if (!value.trim()) {
    return null;
  }

  return normalizePortfolioImportCsvDate(value) ?? 'INVALID';
}

const positionImportNormalizedDataSchema = z.object({
  accountId: z.string().min(1),
  assetType: z.string().min(1),
  bondCouponRate: z.string().nullable().optional(),
  bondIssuer: z.string().nullable().optional(),
  bondMaturityDate: z
    .string()
    .refine((value) => parseDateOnlyToUtcDate(value) !== null)
    .nullable()
    .optional(),
  bondNominalValue: z.string().nullable().optional(),
  cryptoCustody: z.string().nullable().optional(),
  cryptoNetwork: z.string().nullable().optional(),
  fundProvider: z.string().nullable().optional(),
  fundShareClass: z.string().nullable().optional(),
  isin: z.string().nullable(),
  label: z.string().min(1),
  profileId: z.string().min(1),
  scpiSharePrice: z.string().nullable().optional(),
  scpiWithdrawalPrice: z.string().nullable().optional(),
  symbol: z.string().nullable(),
});

export type PortfolioPositionImportNormalizedData = z.infer<
  typeof positionImportNormalizedDataSchema
>;
