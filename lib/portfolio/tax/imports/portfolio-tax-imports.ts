/**
 * @fileoverview Service layer for staging fiscal import files before review.
 */

import { z } from 'zod';

import { PORTFOLIO_TAX_IMPORT_KINDS } from '@/lib/constants/portfolio';
import {
  isValidDateOnlyString,
  parseDateOnlyToUtcDate,
} from '@/lib/validation/date-only';

import { findPrismaPortfolioPositionByLabelForProfileAndAccount } from '../../portfolio-position-repository';
import {
  parseBrokerageTaxImportCsv,
  parseCryptoTaxImportCsv,
  parseEmployeeSavingsTaxImportCsv,
  parseLifeInsuranceTaxImportCsv,
} from './portfolio-tax-import-csv';
import { getCryptoDisposalImportValidationError } from './crypto-tax-import-validation';
import { moneyAmountToSafeNumberCents } from '../../money';
import { findPrismaDuplicatePortfolioTaxLotForProfile } from '../lots/portfolio-tax-lot-repository';
import {
  applyPrismaPortfolioTaxImportBatchTransaction,
  createPrismaPortfolioTaxImportBatch,
  getPrismaPortfolioTaxImportBatchWithRowsForProfile,
  type PortfolioTaxImportBatchSummary,
  type PortfolioTaxImportRowSummary,
  type ApplyPortfolioTaxImportBatchTransactionContext,
  updatePrismaPortfolioTaxImportBatchStatus,
  updatePrismaPortfolioTaxImportRowsStatus,
} from './portfolio-tax-import-repository';

export type StageCryptoTaxImportCsvInput = {
  fileName?: string | null;
  portfolioAccountId?: string | null;
  profileId: string;
  text: string;
};

export type StageBrokerageTaxImportCsvInput = StageCryptoTaxImportCsvInput;
export type StageEmployeeSavingsTaxImportCsvInput =
  StageCryptoTaxImportCsvInput;
export type StageLifeInsuranceTaxImportCsvInput = StageCryptoTaxImportCsvInput;

export type ApplyPortfolioTaxImportBatchResult =
  | {
      appliedRows: number;
      batchId: string;
      failedRows: number;
      ok: true;
    }
  | {
      code: 'BATCH_NOT_FOUND' | 'MISSING_ACCOUNT_SCOPE';
      ok: false;
    };

export type RejectPortfolioTaxImportBatchResult =
  | {
      batchId: string;
      ignoredRows: number;
      ok: true;
    }
  | {
      code: 'BATCH_NOT_FOUND';
      ok: false;
    };

export type RejectPortfolioTaxImportRowResult =
  | {
      batchId: string;
      ok: true;
      rowId: string;
    }
  | {
      code: 'ROW_NOT_FOUND';
      ok: false;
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
  const rows = await validateImportRowsAgainstAccount({
    portfolioAccountId: input.portfolioAccountId,
    profileId: input.profileId,
    rows: parseCryptoTaxImportCsv({ text: input.text }),
  });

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

/**
 * Parses a CTO CSV and stages every row for user review.
 *
 * @param input Profile, optional account scope, source file name, and raw CSV.
 * @returns Created import batch summary, or `null` when the account scope is
 * inaccessible.
 */
export async function stageBrokerageTaxImportCsv(
  input: StageBrokerageTaxImportCsvInput,
): Promise<PortfolioTaxImportBatchSummary | null> {
  const rows = await validateImportRowsAgainstAccount({
    portfolioAccountId: input.portfolioAccountId,
    profileId: input.profileId,
    rows: parseBrokerageTaxImportCsv({ text: input.text }),
  });

  return createPrismaPortfolioTaxImportBatch({
    kind: PORTFOLIO_TAX_IMPORT_KINDS.brokerageCsv,
    metadata: {
      parser: 'BROKERAGE_CSV_V1',
    },
    ...(input.fileName !== undefined ? { fileName: input.fileName } : {}),
    ...(input.portfolioAccountId !== undefined
      ? { portfolioAccountId: input.portfolioAccountId }
      : {}),
    profileId: input.profileId,
    rows,
  });
}

/**
 * Parses an assurance-vie CSV and stages every row for user review.
 *
 * @param input Profile, optional account scope, source file name, and raw CSV.
 * @returns Created import batch summary, or `null` when the account scope is
 * inaccessible.
 */
export async function stageLifeInsuranceTaxImportCsv(
  input: StageLifeInsuranceTaxImportCsvInput,
): Promise<PortfolioTaxImportBatchSummary | null> {
  const rows = await validateImportRowsAgainstAccount({
    portfolioAccountId: input.portfolioAccountId,
    profileId: input.profileId,
    rows: parseLifeInsuranceTaxImportCsv({ text: input.text }),
  });

  return createPrismaPortfolioTaxImportBatch({
    kind: PORTFOLIO_TAX_IMPORT_KINDS.lifeInsuranceCsv,
    metadata: {
      parser: 'LIFE_INSURANCE_CSV_V1',
    },
    ...(input.fileName !== undefined ? { fileName: input.fileName } : {}),
    ...(input.portfolioAccountId !== undefined
      ? { portfolioAccountId: input.portfolioAccountId }
      : {}),
    profileId: input.profileId,
    rows,
  });
}

/**
 * Parses a PEE/PERCO CSV and stages every row for user review.
 *
 * @param input Profile, optional account scope, source file name, and raw CSV.
 * @returns Created import batch summary, or `null` when the account scope is
 * inaccessible.
 */
export async function stageEmployeeSavingsTaxImportCsv(
  input: StageEmployeeSavingsTaxImportCsvInput,
): Promise<PortfolioTaxImportBatchSummary | null> {
  const rows = await validateImportRowsAgainstAccount({
    portfolioAccountId: input.portfolioAccountId,
    profileId: input.profileId,
    rows: parseEmployeeSavingsTaxImportCsv({ text: input.text }),
  });

  return createPrismaPortfolioTaxImportBatch({
    kind: PORTFOLIO_TAX_IMPORT_KINDS.employeeSavingsCsv,
    metadata: {
      parser: 'EMPLOYEE_SAVINGS_CSV_V1',
    },
    ...(input.fileName !== undefined ? { fileName: input.fileName } : {}),
    ...(input.portfolioAccountId !== undefined
      ? { portfolioAccountId: input.portfolioAccountId }
      : {}),
    profileId: input.profileId,
    rows,
  });
}

/**
 * Applies every ready row from one staged fiscal import batch.
 *
 * @param input Scoped profile and batch identifiers.
 * @returns Apply summary, or a stable error when the batch cannot be applied.
 */
export async function applyPortfolioTaxImportBatch(input: {
  batchId: string;
  profileId: string;
}): Promise<ApplyPortfolioTaxImportBatchResult> {
  const result = await applyPrismaPortfolioTaxImportBatchTransaction(
    input,
    async (context) => {
      if (!context.batch.portfolioAccountId) {
        return { code: 'MISSING_ACCOUNT_SCOPE', ok: false } as const;
      }

      const rowResults = await applyReadyTaxImportRows({
        context,
        portfolioAccountId: context.batch.portfolioAccountId,
        profileId: input.profileId,
        rows: context.batch.rows,
      });

      await context.updateRowsStatus({
        rowIds: rowResults.appliedRowIds,
        status: 'APPLIED',
      });
      for (const invalidRow of rowResults.invalidReadyRows) {
        await context.updateRowsStatus({
          errorMessage: invalidRow.errorMessage,
          rowIds: [invalidRow.rowId],
          status: 'ERROR',
        });
      }
      await context.updateBatchStatus(
        rowResults.failedRows > 0 ? 'FAILED' : 'APPLIED',
      );

      return {
        appliedRows: rowResults.appliedRowIds.length,
        batchId: input.batchId,
        failedRows: rowResults.failedRows,
        ok: true,
      } as const;
    },
  );

  return result ?? { code: 'BATCH_NOT_FOUND', ok: false };
}

/**
 * Rejects one staged fiscal import batch without creating fiscal history.
 *
 * @param input Scoped profile and batch identifiers.
 * @returns Rejection summary, or a stable error when the batch is inaccessible.
 */
export async function rejectPortfolioTaxImportBatch(input: {
  batchId: string;
  profileId: string;
}): Promise<RejectPortfolioTaxImportBatchResult> {
  const batch = await getPrismaPortfolioTaxImportBatchWithRowsForProfile(input);

  if (!batch) {
    return { code: 'BATCH_NOT_FOUND', ok: false };
  }

  const rejectableRowIds = batch.rows
    .filter((row) => row.status !== 'APPLIED')
    .map((row) => row.id);

  await updatePrismaPortfolioTaxImportRowsStatus({
    batchId: input.batchId,
    profileId: input.profileId,
    rowIds: rejectableRowIds,
    status: 'IGNORED',
  });
  await updatePrismaPortfolioTaxImportBatchStatus({
    batchId: input.batchId,
    profileId: input.profileId,
    status: 'REJECTED',
  });

  return {
    batchId: input.batchId,
    ignoredRows: rejectableRowIds.length,
    ok: true,
  };
}

/**
 * Ignores one staged import row without touching the rest of the batch.
 *
 * @param input Scoped profile, batch, and row identifiers.
 * @returns Row rejection result, or a stable error when inaccessible.
 */
export async function rejectPortfolioTaxImportRow(input: {
  batchId: string;
  profileId: string;
  rowId: string;
}): Promise<RejectPortfolioTaxImportRowResult> {
  const updatedRows = await updatePrismaPortfolioTaxImportRowsStatus({
    batchId: input.batchId,
    profileId: input.profileId,
    rowIds: [input.rowId],
    status: 'IGNORED',
  });

  if (updatedRows === 0) {
    return { code: 'ROW_NOT_FOUND', ok: false };
  }

  return {
    batchId: input.batchId,
    ok: true,
    rowId: input.rowId,
  };
}

async function applyReadyTaxImportRows(input: {
  context: ApplyPortfolioTaxImportBatchTransactionContext;
  portfolioAccountId: string;
  profileId: string;
  rows: readonly PortfolioTaxImportRowSummary[];
}) {
  const appliedRowIds: string[] = [];
  const invalidReadyRows: Array<{ errorMessage: string; rowId: string }> = [];
  let failedRows = 0;

  for (const row of input.rows) {
    if (row.status === 'ERROR') {
      failedRows += 1;
      continue;
    }

    if (row.status !== 'READY') {
      continue;
    }

    const normalizedData = taxImportNormalizedDataSchema.safeParse(
      row.normalizedData,
    );

    if (!normalizedData.success) {
      invalidReadyRows.push({
        errorMessage: 'Donnée normalisée invalide.',
        rowId: row.id,
      });
      failedRows += 1;
      continue;
    }

    const normalizedDataError = getNormalizedTaxImportDataError(
      normalizedData.data,
    );

    if (normalizedDataError) {
      invalidReadyRows.push({
        errorMessage: normalizedDataError,
        rowId: row.id,
      });
      failedRows += 1;
      continue;
    }

    const appliedTaxLot = await input.context.findTaxLotBySourceImportRowId(
      row.id,
    );

    if (appliedTaxLot) {
      appliedRowIds.push(row.id);
      continue;
    }

    const taxLotInputResult = await getTaxLotInputFromImportData({
      data: normalizedData.data,
      findPortfolioPositionByLabel: input.context.findPortfolioPositionByLabel,
      portfolioAccountId: input.portfolioAccountId,
      profileId: input.profileId,
    });

    if (taxLotInputResult.status === 'error') {
      invalidReadyRows.push({
        errorMessage: taxLotInputResult.errorMessage,
        rowId: row.id,
      });
      failedRows += 1;
      continue;
    }

    const taxLotInput = {
      ...taxLotInputResult.input,
      sourceImportRowId: row.id,
    };

    const existingTaxLot = await input.context.findDuplicatePortfolioTaxLot(
      taxLotInputResult.input,
    );

    if (existingTaxLot) {
      invalidReadyRows.push({
        errorMessage:
          'Donnée fiscale déjà présente : ignorez cette ligne ou corrigez le CSV.',
        rowId: row.id,
      });
      failedRows += 1;
      continue;
    }

    const created = await input.context.createPortfolioTaxLot(taxLotInput);

    if (created) {
      appliedRowIds.push(row.id);
    } else {
      invalidReadyRows.push({
        errorMessage: 'Donnée normalisée invalide.',
        rowId: row.id,
      });
      failedRows += 1;
    }
  }

  return { appliedRowIds, failedRows, invalidReadyRows };
}

/**
 * Marks staged import rows as errors when account-scoped reconciliation finds
 * an unmatched position label, invalid normalized data, or an existing
 * duplicate fiscal-history entry.
 *
 * @param input Parsed rows plus profile/account scope available during staging.
 * @returns Rows with reconciliation failures converted to row-level errors.
 */
async function validateImportRowsAgainstAccount(input: {
  portfolioAccountId?: string | null | undefined;
  profileId: string;
  rows: ReturnType<typeof parseCryptoTaxImportCsv>;
}) {
  if (!input.portfolioAccountId) {
    return input.rows;
  }

  const validatedRows = [];

  for (const row of input.rows) {
    if (row.status !== 'READY') {
      validatedRows.push(row);
      continue;
    }

    const normalizedData = taxImportNormalizedDataSchema.safeParse(
      row.normalizedData,
    );

    if (!normalizedData.success) {
      validatedRows.push({
        ...row,
        errorMessage: 'Donnée normalisée invalide.',
        status: 'ERROR' as const,
      });
      continue;
    }

    const normalizedDataError = getNormalizedTaxImportDataError(
      normalizedData.data,
    );

    if (normalizedDataError) {
      validatedRows.push({
        ...row,
        errorMessage: normalizedDataError,
        status: 'ERROR' as const,
      });
      continue;
    }

    const taxLotInputResult = await getTaxLotInputFromImportData({
      data: normalizedData.data,
      findPortfolioPositionByLabel:
        findPrismaPortfolioPositionByLabelForProfileAndAccount,
      portfolioAccountId: input.portfolioAccountId,
      profileId: input.profileId,
    });

    if (taxLotInputResult.status === 'error') {
      validatedRows.push({
        ...row,
        errorMessage: taxLotInputResult.errorMessage,
        status: 'ERROR' as const,
      });
      continue;
    }

    const existingTaxLot = await findPrismaDuplicatePortfolioTaxLotForProfile(
      taxLotInputResult.input,
    );

    if (existingTaxLot) {
      validatedRows.push({
        ...row,
        errorMessage:
          'Donnée fiscale déjà présente : ignorez cette ligne ou corrigez le CSV.',
        status: 'ERROR' as const,
      });
      continue;
    }

    validatedRows.push(row);
  }

  return validatedRows;
}

/**
 * Converts validated normalized import data into the repository payload used to
 * create account fiscal history.
 *
 * @param input Validated import data plus scoped profile and account ids.
 * @returns Repository input for a portfolio tax history entry, or an error when
 * a provided position label does not resolve to an active account position.
 */
async function getTaxLotInputFromImportData({
  data,
  findPortfolioPositionByLabel,
  portfolioAccountId,
  profileId,
}: {
  data: TaxImportNormalizedData;
  findPortfolioPositionByLabel: FindPortfolioPositionByLabel;
  portfolioAccountId: string;
  profileId: string;
}) {
  const portfolioPositionId = await resolveImportedPositionId({
    findPortfolioPositionByLabel,
    portfolioAccountId,
    positionLabel: data.positionLabel ?? null,
    profileId,
  });

  if (portfolioPositionId === 'UNMATCHED') {
    return {
      errorMessage:
        'Support introuvable : corrigez le libellé de support dans le CSV ou laissez la colonne vide.',
      status: 'error' as const,
    };
  }

  return {
    input: {
      acquiredAt: importDateStringToDate(data.acquiredAt),
      amount: data.amount ?? null,
      availableAt: importOptionalDateStringToDate(data.availableAt),
      costBasisAmount: data.costBasisAmount ?? null,
      feeAmount: data.feeAmount ?? null,
      kind: data.kind,
      ...(data.metadata ? { metadata: data.metadata } : {}),
      notes: data.notes ?? null,
      portfolioAccountId,
      portfolioPositionId,
      productType: data.productType,
      profileId,
      quantity: data.quantity ?? null,
      socialContributionsPaidAmount: data.socialContributionsPaidAmount ?? null,
      taxableProductAmount: data.taxableProductAmount ?? null,
      taxRegime: data.taxRegime,
      unitPrice: data.unitPrice ?? null,
    },
    status: 'ready' as const,
  };
}

function importDateStringToDate(value: string) {
  const date = parseDateOnlyToUtcDate(value);

  if (!date) {
    throw new Error('Invalid normalized import date');
  }

  return date;
}

function importOptionalDateStringToDate(value: string | null | undefined) {
  return value ? importDateStringToDate(value) : null;
}

/**
 * Resolves the optional imported position label to an active position id.
 *
 * @param input Scoped account/profile ids and optional CSV position label.
 * @returns Position id, `null` when no label was supplied, or `UNMATCHED` when
 * the supplied label does not belong to an active account position.
 */
async function resolveImportedPositionId({
  findPortfolioPositionByLabel,
  portfolioAccountId,
  positionLabel,
  profileId,
}: {
  findPortfolioPositionByLabel: FindPortfolioPositionByLabel;
  portfolioAccountId: string;
  positionLabel: string | null;
  profileId: string;
}) {
  if (!positionLabel) {
    return null;
  }

  const portfolioPosition = await findPortfolioPositionByLabel({
    accountId: portfolioAccountId,
    label: positionLabel,
    profileId,
  });

  return portfolioPosition?.id ?? 'UNMATCHED';
}

const nullableMoneySchema = z
  .string()
  .regex(/^\d+(\.\d{1,2})?$/)
  .nullable()
  .optional();

const taxImportNormalizedDataSchema = z.object({
  acquiredAt: z.string().refine(isValidDateOnlyString),
  amount: nullableMoneySchema,
  availableAt: z.string().refine(isValidDateOnlyString).nullable().optional(),
  costBasisAmount: nullableMoneySchema,
  feeAmount: nullableMoneySchema,
  kind: z.enum([
    'SECURITY_ACQUISITION',
    'SECURITY_DISPOSAL',
    'TRANSFER_IN',
    'LIFE_INSURANCE_PRE_2017_PREMIUM',
    'LIFE_INSURANCE_POST_2017_PREMIUM',
    'LIFE_INSURANCE_PRODUCT',
    'LIFE_INSURANCE_SOCIAL_CONTRIBUTIONS_PAID',
    'CRYPTO_ACQUISITION',
    'CRYPTO_DISPOSAL',
    'CRYPTO_CONVERSION',
    'EMPLOYEE_SAVINGS_PAYMENT',
    'EMPLOYEE_SAVINGS_PRODUCT',
  ]),
  metadata: z
    .object({
      cryptoDisposal: z
        .object({
          globalAcquisitionCostAmount: nullableMoneySchema,
          globalPortfolioValueBeforeDisposalAmount: nullableMoneySchema,
        })
        .optional(),
    })
    .optional(),
  notes: z.string().nullable().optional(),
  positionLabel: z.string().nullable().optional(),
  productType: z
    .enum([
      'SECURITY',
      'CRYPTO_ASSET',
      'EURO_FUND',
      'UNIT_LINKED',
      'EMPLOYEE_SAVINGS_UNIT',
    ])
    .nullable(),
  quantity: z
    .string()
    .regex(/^\d+(\.\d{1,8})?$/)
    .nullable()
    .optional(),
  socialContributionsPaidAmount: nullableMoneySchema,
  taxableProductAmount: nullableMoneySchema,
  taxRegime: z.enum([
    'CAPITAL_GAINS',
    'UNKNOWN',
    'LIFE_INSURANCE_PRE_2017',
    'LIFE_INSURANCE_POST_2017',
    'SOCIAL_CONTRIBUTIONS_ONLY',
    'EMPLOYEE_SAVINGS_LOCKED',
  ]),
  unitPrice: z
    .string()
    .regex(/^\d+(\.\d{1,8})?$/)
    .nullable()
    .optional(),
});

type TaxImportNormalizedData = z.infer<typeof taxImportNormalizedDataSchema>;
type FindPortfolioPositionByLabel = (input: {
  accountId: string;
  label: string;
  profileId: string;
}) => Promise<{ id: string } | null>;

function getNormalizedTaxImportDataError(data: TaxImportNormalizedData) {
  const genericMoneyError = getGenericImportDataError(data);

  if (genericMoneyError) {
    return genericMoneyError;
  }

  const brokerageError = getBrokerageImportDataError(data);

  if (brokerageError) {
    return brokerageError;
  }

  const employeeSavingsError = getEmployeeSavingsImportDataError(data);

  if (employeeSavingsError) {
    return employeeSavingsError;
  }

  return getCryptoImportDataError(data);
}

function getCryptoImportDataError(data: TaxImportNormalizedData) {
  if (data.kind !== 'CRYPTO_DISPOSAL') {
    return null;
  }

  const disposalProceedsCents = moneyStringToCents(data.amount);
  const disposalFeeCents = moneyStringToCents(data.feeAmount) ?? 0;
  const globalAcquisitionCostCents = moneyStringToCents(
    data.metadata?.cryptoDisposal?.globalAcquisitionCostAmount,
  );
  const globalPortfolioValueBeforeDisposalCents = moneyStringToCents(
    data.metadata?.cryptoDisposal?.globalPortfolioValueBeforeDisposalAmount,
  );

  return getCryptoDisposalImportValidationError({
    disposalFeeCents,
    disposalProceedsCents: disposalProceedsCents ?? -1,
    globalAcquisitionCostCents: globalAcquisitionCostCents ?? 0,
    globalPortfolioValueBeforeDisposalCents:
      globalPortfolioValueBeforeDisposalCents ?? -1,
  });
}

function getGenericImportDataError(data: TaxImportNormalizedData) {
  if (!hasPositiveMoneyAmount(data.amount)) {
    return 'Donnée fiscale invalide : renseignez un montant strictement positif.';
  }

  if (isNonPositiveDecimal(data.quantity)) {
    return 'Donnée fiscale invalide : la quantité doit être strictement positive.';
  }

  if (isNonPositiveDecimal(data.unitPrice)) {
    return 'Donnée fiscale invalide : le prix unitaire doit être strictement positif.';
  }

  if (isNonPositiveMoney(data.costBasisAmount)) {
    return 'Donnée fiscale invalide : le prix de revient doit être strictement positif.';
  }

  return null;
}

function getBrokerageImportDataError(data: TaxImportNormalizedData) {
  if (data.kind !== 'SECURITY_DISPOSAL') {
    return null;
  }

  return data.costBasisAmount
    ? null
    : 'Cession CTO invalide : renseignez le prix de revient cédé pour appliquer cette ligne.';
}

function getEmployeeSavingsImportDataError(data: TaxImportNormalizedData) {
  if (data.kind !== 'EMPLOYEE_SAVINGS_PAYMENT') {
    return null;
  }

  return data.availableAt && data.taxRegime === 'EMPLOYEE_SAVINGS_LOCKED'
    ? null
    : 'Versement épargne salariale invalide : renseignez la date de disponibilité (date de disponibilité/available at).';
}

function moneyStringToCents(value: string | null | undefined) {
  if (!value) {
    return null;
  }

  return moneyAmountToSafeNumberCents(value);
}

function hasPositiveMoneyAmount(value: string | null | undefined) {
  const cents = moneyStringToCents(value);

  return cents !== null && cents > 0;
}

function isNonPositiveDecimal(value: string | null | undefined) {
  return value ? Number(value) <= 0 : false;
}

function isNonPositiveMoney(value: string | null | undefined) {
  const cents = moneyStringToCents(value);

  return cents !== null && cents <= 0;
}
