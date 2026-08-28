/**
 * @fileoverview Staging and application service for portfolio transaction CSV
 * imports.
 */

import { z } from 'zod';

import {
  PORTFOLIO_IMPORT_KINDS,
  PORTFOLIO_TRANSACTION_KINDS,
  PORTFOLIO_CORPORATE_ACTION_KINDS,
  PORTFOLIO_CORPORATE_ACTION_SOURCES,
} from '@/lib/constants/portfolio';
import type { Prisma } from '@/lib/generated/prisma/client';
import type {
  PortfolioAccountSummary,
  PortfolioAccountKind,
  PortfolioPositionAssetType,
  PortfolioPositionSummary,
  PortfolioTransactionKind,
  PortfolioTransactionSummary,
  PortfolioCorporateActionKind,
} from '@/lib/types/portfolio';
import {
  addMoneyAmounts,
  decimalProductToSafeNumberCents,
  minorUnitsToMoneyAmount,
  subtractMoneyAmounts,
} from '@/lib/portfolio/money';
import { isDateOnlyOnOrBeforeToday } from '@/lib/validation/date-only';

import { findPrismaPortfolioAccountByIdForProfile } from '../portfolio-account-repository';
import { createPrismaPortfolioCorporateActionInTransaction } from '../portfolio-corporate-action-repository';
import { listPrismaPortfolioPositionsByAccountIdForProfile } from '../portfolio-position-repository';
import {
  createPrismaPortfolioTransactionInTransaction,
  listPrismaPortfolioTransactionsByAccountIdForProfile,
  listPrismaPortfolioTransactionLedgerByAccountIdForProfileInTransaction,
} from '../portfolio-transaction-repository';
import {
  createPortfolioTransaction,
  type CreatePortfolioTransactionInput,
  CREATE_PORTFOLIO_TRANSACTION_ERRORS,
  validatePersistedPositionOpeningIsFirstAndUnique,
} from '../portfolio-transactions';
import {
  normalizePortfolioImportCsvDate,
  normalizePortfolioImportCsvPositiveMoney,
  normalizePortfolioImportCurrency,
  normalizePortfolioImportCsvToken,
  normalizePortfolioImportOptionalNonNegativeDecimal,
  parsePortfolioImportCsvRecords,
  readPortfolioImportCsvValue,
  type PortfolioImportCsvRecord,
} from './portfolio-import-csv';
import { hashPortfolioImportRow } from './portfolio-import-hash';
import {
  applyPrismaPortfolioImportBatchTransaction,
  createPrismaPortfolioImportBatch,
  listPrismaAppliedPortfolioImportRowKeys,
  type PortfolioAppliedImportRowKeys,
  type PortfolioImportBatchSummary,
  type PortfolioImportBatchWithRows,
  type PortfolioImportRowInput,
} from './portfolio-import-repository';

export type StagePortfolioTransactionsCsvInput = {
  fileName?: string | null;
  portfolioAccountId: string;
  profileId: string;
  text: string;
};

export type ApplyPortfolioTransactionsImportBatchResult =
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
 * Parses and stages a Patriviz transaction CSV for review.
 *
 * @param input Profile/account scope plus raw CSV content.
 * @returns Created import batch summary, or null when the account is
 * inaccessible.
 */
export async function stagePortfolioTransactionsCsv(
  input: StagePortfolioTransactionsCsvInput,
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
  const existingTransactions =
    await listPrismaPortfolioTransactionsByAccountIdForProfile(
      input.profileId,
      input.portfolioAccountId,
    );
  const appliedImportRowKeys = await listPrismaAppliedPortfolioImportRowKeys({
    kind: PORTFOLIO_IMPORT_KINDS.transactionsCsv,
    portfolioAccountId: input.portfolioAccountId,
    profileId: input.profileId,
  });
  const existingTransactionDuplicateScope =
    createExistingTransactionDuplicateScope(existingTransactions);
  const rows = parsePortfolioImportCsvRecords(input.text).map((record, index) =>
    parseTransactionImportRow({
      account,
      appliedImportRowKeys,
      existingTransactions,
      existingTransactionDuplicateScope,
      positions,
      profileId: input.profileId,
      record,
      rowIndex: index + 1,
    }),
  );

  return createPrismaPortfolioImportBatch({
    fileName: input.fileName ?? null,
    kind: PORTFOLIO_IMPORT_KINDS.transactionsCsv,
    metadata: { parser: 'TRANSACTIONS_CSV_V2' },
    portfolioAccountId: input.portfolioAccountId,
    profileId: input.profileId,
    rows,
  });
}

/**
 * Applies all ready rows from a staged transaction import batch.
 *
 * @param input Scoped profile/account/batch identifiers.
 * @returns Application summary, or a stable error when inaccessible.
 */
export async function applyPortfolioTransactionsImportBatch(input: {
  batchId: string;
  portfolioAccountId: string;
  profileId: string;
}): Promise<ApplyPortfolioTransactionsImportBatchResult> {
  const result = await applyPrismaPortfolioImportBatchTransaction(
    {
      batchId: input.batchId,
      profileId: input.profileId,
    },
    async (context, transaction) => {
      if (
        context.batch.kind !== PORTFOLIO_IMPORT_KINDS.transactionsCsv ||
        context.batch.portfolioAccountId !== input.portfolioAccountId
      ) {
        return { code: 'INVALID_BATCH_KIND', ok: false } as const;
      }

      const rowResults = await applyTransactionImportRows({
        batch: context.batch,
        portfolioAccountId: input.portfolioAccountId,
        profileId: input.profileId,
        transaction,
      });

      await context.updateRowsStatus({
        rowIds: rowResults.appliedRowIds,
        status: 'APPLIED',
      });

      for (const invalidRow of rowResults.invalidRows) {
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

function parseTransactionImportRow({
  account,
  appliedImportRowKeys,
  existingTransactions,
  existingTransactionDuplicateScope,
  positions,
  profileId,
  record,
  rowIndex,
}: {
  account: Pick<PortfolioAccountSummary, 'currency' | 'id' | 'kind'>;
  appliedImportRowKeys: PortfolioAppliedImportRowKeys;
  existingTransactions: readonly PortfolioTransactionSummary[];
  existingTransactionDuplicateScope: TransactionDuplicateScope;
  positions: readonly PortfolioPositionSummary[];
  profileId: string;
  record: PortfolioImportCsvRecord;
  rowIndex: number;
}): PortfolioImportRowInput {
  const normalizedData = getTransactionImportNormalizedData({
    account,
    existingTransactions,
    positions,
    profileId,
    record,
    rowIndex,
  });

  if (!normalizedData.ok) {
    return {
      errorMessage: normalizedData.message,
      rawData: record,
      rowIndex,
      status: normalizedData.status,
    };
  }

  const rowHash = hashPortfolioImportRow(normalizedData.data);
  const duplicateMessage = getAppliedTransactionImportDuplicateMessage(
    appliedImportRowKeys,
    {
      externalId: normalizedData.data.externalId,
      rowHash,
    },
  );

  if (duplicateMessage) {
    return {
      errorMessage: duplicateMessage,
      externalId: normalizedData.data.externalId,
      normalizedData: normalizedData.data,
      rawData: record,
      rowHash,
      rowIndex,
      status: 'ERROR',
    };
  }

  const existingTransactionDuplicateMessage =
    'importRecordType' in normalizedData.data
      ? null
      : getExistingTransactionDuplicateMessage(
          existingTransactionDuplicateScope,
          normalizedData.data,
        );

  if (existingTransactionDuplicateMessage) {
    return {
      errorMessage: existingTransactionDuplicateMessage,
      externalId: normalizedData.data.externalId,
      normalizedData: normalizedData.data,
      rawData: record,
      rowHash,
      rowIndex,
      status: 'ERROR',
    };
  }

  return {
    externalId: normalizedData.data.externalId,
    normalizedData: normalizedData.data,
    rawData: record,
    rowHash,
    rowIndex,
    status: 'READY',
  };
}

function getAppliedTransactionImportDuplicateMessage(
  keys: PortfolioAppliedImportRowKeys,
  row: { externalId: string | null; rowHash: string },
) {
  if (row.externalId && keys.externalIds.has(row.externalId)) {
    return 'Cette opération a déjà été importée avec le même identifiant externe.';
  }

  if (keys.rowHashes.has(row.rowHash)) {
    return 'Cette opération ressemble à une ligne déjà importée.';
  }

  keys.rowHashes.add(row.rowHash);

  if (row.externalId) {
    keys.externalIds.add(row.externalId);
  }

  return null;
}

type TransactionDuplicateScope = {
  businessKeys: Set<string>;
};

function createExistingTransactionDuplicateScope(
  transactions: readonly PortfolioTransactionSummary[],
): TransactionDuplicateScope {
  return {
    businessKeys: new Set(
      transactions.map((transaction) =>
        getPersistedTransactionDuplicateKey({
          amount: transaction.amount,
          description: transaction.description,
          executedAt: formatTransactionDuplicateDate(transaction.executedAt),
          feeAmount: transaction.feeAmount,
          kind: transaction.kind,
          positionId: transaction.portfolioPositionId,
          quantity: transaction.quantity,
        }),
      ),
    ),
  };
}

function getExistingTransactionDuplicateMessage(
  scope: TransactionDuplicateScope,
  transaction: PortfolioTransactionImportNormalizedData,
) {
  const key = getImportedTransactionDuplicateKey(transaction);

  if (scope.businessKeys.has(key)) {
    return 'Cette opération correspond déjà à une opération présente sur ce compte.';
  }

  scope.businessKeys.add(key);

  return null;
}

function getImportedTransactionDuplicateKey(
  transaction: PortfolioTransactionImportNormalizedData,
) {
  return getPersistedTransactionDuplicateKey({
    amount: getImportedPersistedTransactionAmount(transaction),
    description: transaction.description,
    executedAt: transaction.executedAt,
    feeAmount: transaction.feeAmount ?? null,
    kind: transaction.kind,
    positionId: transaction.positionId,
    quantity: transaction.quantity ?? null,
  });
}

function getImportedPersistedTransactionAmount(
  transaction: PortfolioTransactionImportNormalizedData,
) {
  if (
    transaction.kind === PORTFOLIO_TRANSACTION_KINDS.buy &&
    transaction.amount
  ) {
    return addMoneyAmounts(transaction.amount, transaction.feeAmount ?? '0.00');
  }

  if (
    transaction.kind === PORTFOLIO_TRANSACTION_KINDS.sell &&
    transaction.amount
  ) {
    return subtractMoneyAmounts(
      transaction.amount,
      transaction.feeAmount ?? '0.00',
    );
  }

  return transaction.amount ?? '0.00';
}

function getPersistedTransactionDuplicateKey(input: {
  amount: string;
  description: string | null;
  executedAt: string;
  feeAmount: string | null;
  kind: PortfolioTransactionKind;
  positionId: string | null;
  quantity: string | null;
}) {
  return [
    input.executedAt,
    input.kind,
    input.positionId ?? '',
    normalizeDuplicateDecimal(input.amount, 2),
    normalizeDuplicateDecimal(input.feeAmount, 2),
    normalizeDuplicateDecimal(input.quantity, 8),
    normalizePortfolioImportCsvToken(input.description ?? ''),
  ].join('|');
}

function normalizeDuplicateDecimal(
  value: string | null,
  fractionDigits: number,
) {
  const normalizedValue = value?.trim() ?? '';

  if (!normalizedValue) {
    return '';
  }

  const [integerPart = '0', decimalPart = ''] = normalizedValue.split('.');

  return `${integerPart}.${decimalPart.padEnd(fractionDigits, '0').slice(0, fractionDigits)}`;
}

function formatTransactionDuplicateDate(date: Date) {
  return [
    date.getUTCFullYear(),
    String(date.getUTCMonth() + 1).padStart(2, '0'),
    String(date.getUTCDate()).padStart(2, '0'),
  ].join('-');
}

function getTransactionImportNormalizedData(input: {
  account: Pick<PortfolioAccountSummary, 'currency' | 'id' | 'kind'>;
  existingTransactions: readonly PortfolioTransactionSummary[];
  positions: readonly PortfolioPositionSummary[];
  profileId: string;
  record: PortfolioImportCsvRecord;
  rowIndex: number;
}):
  | { data: PortfolioImportNormalizedData; ok: true }
  | { message: string; ok: false; status: 'ERROR' | 'NEEDS_RESOLUTION' } {
  const corporateActionKind = normalizeImportedCorporateActionKind(
    readPortfolioImportCsvValue(input.record, 'type'),
  );

  if (corporateActionKind) {
    return getCorporateActionImportNormalizedData(input, corporateActionKind);
  }

  return getRegularTransactionImportNormalizedData(input);
}

function getRegularTransactionImportNormalizedData(input: {
  account: Pick<PortfolioAccountSummary, 'currency' | 'id' | 'kind'>;
  existingTransactions: readonly PortfolioTransactionSummary[];
  positions: readonly PortfolioPositionSummary[];
  profileId: string;
  record: PortfolioImportCsvRecord;
  rowIndex: number;
}):
  | { data: PortfolioImportNormalizedData; ok: true }
  | { message: string; ok: false; status: 'ERROR' | 'NEEDS_RESOLUTION' } {
  const kind = normalizeImportedTransactionKind(
    readPortfolioImportCsvValue(input.record, 'type'),
  );
  const executedAt = normalizePortfolioImportCsvDate(
    readPortfolioImportCsvValue(input.record, 'date'),
  );
  const currency = normalizePortfolioImportCurrency(
    readPortfolioImportCsvValue(input.record, 'currency'),
    input.account.currency,
  );

  if (!kind || !executedAt || !currency) {
    return {
      message:
        'Ligne invalide : renseignez une date, un type supporté et la devise du compte.',
      ok: false,
      status: 'ERROR',
    };
  }

  if (!isDateOnlyOnOrBeforeToday(executedAt)) {
    return {
      message:
        'Ligne invalide : la date de l’opération ne peut pas être dans le futur.',
      ok: false,
      status: 'ERROR',
    };
  }

  const positionResolution = resolveImportedTransactionPosition({
    kind,
    positions: input.positions,
    record: input.record,
  });

  if (!positionResolution.ok) {
    return positionResolution;
  }

  const values = getTransactionImportValues(input.record, kind);

  if (!values.ok) {
    return values;
  }

  const positionOpeningError = getPositionOpeningImportError({
    executedAt,
    existingTransactions: input.existingTransactions,
    kind,
    position: positionResolution.position,
  });

  if (positionOpeningError) {
    return positionOpeningError;
  }

  return {
    data: {
      accountId: input.account.id,
      accountKind: input.account.kind,
      description: readOptionalImportText(input.record, 'description'),
      executedAt,
      externalId: readOptionalImportText(input.record, 'external_id'),
      kind,
      positionAssetType: positionResolution.position?.assetType ?? null,
      positionId: positionResolution.position?.id ?? null,
      profileId: input.profileId,
      ...values.data,
    },
    ok: true,
  };
}

function getCorporateActionImportNormalizedData(
  input: {
    account: Pick<PortfolioAccountSummary, 'currency' | 'id' | 'kind'>;
    positions: readonly PortfolioPositionSummary[];
    profileId: string;
    record: PortfolioImportCsvRecord;
    rowIndex: number;
  },
  kind: PortfolioCorporateActionKind,
):
  | { data: PortfolioCorporateActionImportNormalizedData; ok: true }
  | { message: string; ok: false; status: 'ERROR' | 'NEEDS_RESOLUTION' } {
  const effectiveAt = getValidCorporateActionDate(input.record);
  if (!effectiveAt) {
    return {
      message: 'Ligne invalide : renseignez une date passée ou actuelle.',
      ok: false,
      status: 'ERROR',
    };
  }
  const position = resolveImportedPosition({
    isin: readPortfolioImportCsvValue(input.record, 'isin'),
    label: readPortfolioImportCsvValue(input.record, 'position_label'),
    positions: input.positions,
    symbol: readPortfolioImportCsvValue(input.record, 'symbol'),
  });
  if (
    !position ||
    (position.assetType !== 'STOCK' && position.assetType !== 'ETF')
  ) {
    return {
      message: 'Action ou ETF introuvable ou ambigu.',
      ok: false,
      status: 'NEEDS_RESOLUTION',
    };
  }
  const ratio = getValidCorporateActionRatio(input.record, kind);
  const resultingQuantityRaw = readPortfolioImportCsvValue(
    input.record,
    'resulting_quantity',
  );
  const resultingQuantity = resultingQuantityRaw
    ? normalizeOptionalTransactionDecimal(resultingQuantityRaw, 8)
    : null;
  const cashInLieuAmountRaw = readPortfolioImportCsvValue(
    input.record,
    'cash_in_lieu_amount',
  );
  const cashInLieuAmount = cashInLieuAmountRaw
    ? normalizeOptionalTransactionDecimal(cashInLieuAmountRaw, 2)
    : null;
  const intradayOrder = getCorporateActionIntradayOrder(input);
  const hasMonetaryValues = ['gross_amount', 'fees', 'unit_price'].some(
    (header) => Boolean(readPortfolioImportCsvValue(input.record, header)),
  );
  if (!ratio) {
    return {
      message:
        'Ligne invalide : vérifiez le ratio, la quantité finale, la soulte et l’ordre. Les colonnes monétaires ordinaires doivent rester vides.',
      ok: false,
      status: 'ERROR',
    };
  }
  if (
    hasInvalidCorporateActionImportValues({
      cashInLieuAmount,
      hasMonetaryValues,
      intradayOrder,
      kind,
      resultingQuantity,
    })
  ) {
    return {
      message:
        'Ligne invalide : vérifiez le ratio, la quantité finale, la soulte et l’ordre. Les colonnes monétaires ordinaires doivent rester vides.',
      ok: false,
      status: 'ERROR',
    };
  }

  return {
    data: {
      accountId: input.account.id,
      cashInLieuAmount,
      description: readOptionalImportText(input.record, 'description'),
      effectiveAt,
      externalId: readOptionalImportText(input.record, 'external_id'),
      importRecordType: 'CORPORATE_ACTION',
      intradayOrder,
      kind,
      positionId: position.id,
      profileId: input.profileId,
      ratioDenominator: ratio.denominator,
      ratioNumerator: ratio.numerator,
      resultingQuantity,
    },
    ok: true,
  };
}

function hasInvalidCorporateActionImportValues({
  cashInLieuAmount,
  hasMonetaryValues,
  intradayOrder,
  kind,
  resultingQuantity,
}: {
  cashInLieuAmount: 'INVALID' | string | null;
  hasMonetaryValues: boolean;
  intradayOrder: number;
  kind: PortfolioCorporateActionKind;
  resultingQuantity: 'INVALID' | string | null;
}) {
  if (resultingQuantity === 'INVALID') return true;
  if (cashInLieuAmount === 'INVALID') return true;
  if (!Number.isSafeInteger(intradayOrder) || intradayOrder < 0) return true;
  if (hasMonetaryValues) return true;
  if (cashInLieuAmount === null) return false;
  return (
    kind !== PORTFOLIO_CORPORATE_ACTION_KINDS.reverseSplit ||
    resultingQuantity === null
  );
}

function getValidCorporateActionDate(record: PortfolioImportCsvRecord) {
  const date = normalizePortfolioImportCsvDate(
    readPortfolioImportCsvValue(record, 'date'),
  );
  return date && isDateOnlyOnOrBeforeToday(date) ? date : null;
}

function getValidCorporateActionRatio(
  record: PortfolioImportCsvRecord,
  kind: PortfolioCorporateActionKind,
) {
  const numerator = Number(
    readPortfolioImportCsvValue(record, 'ratio_numerator'),
  );
  const denominator = Number(
    readPortfolioImportCsvValue(record, 'ratio_denominator'),
  );
  if (
    !Number.isSafeInteger(numerator) ||
    !Number.isSafeInteger(denominator) ||
    numerator <= 0 ||
    denominator <= 0
  )
    return null;
  const directionIsValid =
    kind === PORTFOLIO_CORPORATE_ACTION_KINDS.split
      ? numerator > denominator
      : numerator < denominator;
  return directionIsValid ? { denominator, numerator } : null;
}

function getCorporateActionIntradayOrder(input: {
  record: PortfolioImportCsvRecord;
  rowIndex: number;
}) {
  const raw = readPortfolioImportCsvValue(input.record, 'intraday_order');
  return raw ? Number(raw) : 100_000 + input.rowIndex;
}

function getPositionOpeningImportError(input: {
  executedAt: string;
  existingTransactions: readonly PortfolioTransactionSummary[];
  kind: PortfolioTransactionKind;
  position: PortfolioPositionSummary | null;
}): { message: string; ok: false; status: 'ERROR' } | null {
  const check = validatePersistedPositionOpeningIsFirstAndUnique(
    {
      executedAt: new Date(`${input.executedAt}T00:00:00.000Z`),
      kind: input.kind,
      portfolioPositionId: input.position?.id ?? null,
    },
    input.existingTransactions,
  );

  if (check.ok) {
    return null;
  }

  return {
    message: getTransactionImportApplyErrorMessage(check.code),
    ok: false,
    status: 'ERROR',
  };
}

function getTransactionImportValues(
  record: PortfolioImportCsvRecord,
  kind: PortfolioTransactionKind,
):
  | {
      data: Pick<
        CreatePortfolioTransactionInput,
        'amount' | 'feeAmount' | 'quantity' | 'unitPrice'
      >;
      ok: true;
    }
  | { message: string; ok: false; status: 'ERROR' } {
  const values = readTransactionImportNumericValues(record);

  if (!values.ok) {
    return getInvalidTransactionAmountResult(kind);
  }

  if (
    kind === PORTFOLIO_TRANSACTION_KINDS.buy ||
    kind === PORTFOLIO_TRANSACTION_KINDS.sell
  ) {
    return getTradeTransactionImportValues(values.data, kind);
  }

  if (!values.data.grossAmount) {
    return getInvalidTransactionAmountResult(kind);
  }

  return {
    data: {
      amount: values.data.grossAmount,
      feeAmount: null,
      quantity:
        kind === PORTFOLIO_TRANSACTION_KINDS.positionOpening
          ? values.data.quantity
          : null,
      unitPrice: null,
    },
    ok: true,
  };
}

function readTransactionImportNumericValues(record: PortfolioImportCsvRecord):
  | {
      data: {
        fees: string | null;
        grossAmount: string | null;
        quantity: string | null;
        unitPrice: string | null;
      };
      ok: true;
    }
  | { ok: false } {
  const grossAmount = normalizePortfolioImportCsvPositiveMoney(
    readPortfolioImportCsvValue(record, 'gross_amount'),
  );
  const fees =
    normalizePortfolioImportOptionalNonNegativeDecimal(
      readPortfolioImportCsvValue(record, 'fees'),
      2,
    ) ?? null;
  const quantity =
    normalizeOptionalTransactionDecimal(
      readPortfolioImportCsvValue(record, 'quantity'),
      8,
    ) ?? null;
  const unitPrice =
    normalizeOptionalTransactionDecimal(
      readPortfolioImportCsvValue(record, 'unit_price'),
      8,
    ) ?? null;

  if (fees === 'INVALID' || quantity === 'INVALID' || unitPrice === 'INVALID') {
    return { ok: false };
  }

  return { data: { fees, grossAmount, quantity, unitPrice }, ok: true };
}

function getTradeTransactionImportValues(
  values: {
    fees: string | null;
    grossAmount: string | null;
    quantity: string | null;
    unitPrice: string | null;
  },
  kind: PortfolioTransactionKind,
) {
  const amount = getImportedTradeGrossAmount(values);

  if (!amount) {
    return getInvalidTransactionAmountResult(kind);
  }

  return {
    data: {
      amount,
      feeAmount: values.fees,
      quantity: values.quantity,
      unitPrice: undefined,
    },
    ok: true as const,
  };
}

/**
 * Computes a gross order amount from CSV quantity and unit price inputs while
 * preserving the historical import format that allowed those two columns to
 * replace `gross_amount`.
 *
 * @param quantity Positive imported quantity.
 * @param unitPrice Positive imported unit price.
 * @returns Decimal money amount rounded to cents.
 */
function calculateImportedGrossAmount(quantity: string, unitPrice: string) {
  return minorUnitsToMoneyAmount(
    decimalProductToSafeNumberCents(quantity, unitPrice),
  );
}

function getImportedTradeGrossAmount(values: {
  grossAmount: string | null;
  quantity: string | null;
  unitPrice: string | null;
}) {
  if (values.grossAmount) {
    return values.grossAmount;
  }

  if (!values.quantity || !values.unitPrice) {
    return null;
  }

  return calculateImportedGrossAmount(values.quantity, values.unitPrice);
}

/**
 * Backfills the gross order amount for staged transaction rows created from
 * the historical `quantity + unit_price` import shape.
 *
 * @param data Parsed transaction import payload.
 * @returns Payload accepted by the transaction service.
 */
function buildTransactionServiceInputFromImport(
  data: z.infer<typeof transactionImportNormalizedDataSchema>,
): CreatePortfolioTransactionInput {
  const amount =
    data.amount ??
    (data.quantity && data.unitPrice
      ? calculateImportedGrossAmount(data.quantity, data.unitPrice)
      : null);

  return {
    ...data,
    amount: amount ?? undefined,
    unitPrice: undefined,
  };
}

function resolveImportedTransactionPosition(input: {
  kind: PortfolioTransactionKind;
  positions: readonly PortfolioPositionSummary[];
  record: PortfolioImportCsvRecord;
}):
  | { ok: true; position: PortfolioPositionSummary | null }
  | { message: string; ok: false; status: 'ERROR' | 'NEEDS_RESOLUTION' } {
  const requiresPosition =
    input.kind === PORTFOLIO_TRANSACTION_KINDS.buy ||
    input.kind === PORTFOLIO_TRANSACTION_KINDS.sell ||
    input.kind === PORTFOLIO_TRANSACTION_KINDS.dividend ||
    input.kind === PORTFOLIO_TRANSACTION_KINDS.positionOpening;

  if (!requiresPosition) {
    return { ok: true, position: null };
  }

  const position = resolveImportedPosition({
    isin: readPortfolioImportCsvValue(input.record, 'isin'),
    label: readPortfolioImportCsvValue(input.record, 'position_label'),
    positions: input.positions,
    symbol: readPortfolioImportCsvValue(input.record, 'symbol'),
  });

  if (!position) {
    return {
      message:
        'Support introuvable ou ambigu : renseignez un ISIN, un symbole ou un libellé unique.',
      ok: false,
      status: 'NEEDS_RESOLUTION',
    };
  }

  return { ok: true, position };
}

async function applyTransactionImportRows(input: {
  batch: PortfolioImportBatchWithRows;
  portfolioAccountId: string;
  profileId: string;
  transaction: Prisma.TransactionClient;
}) {
  const appliedRowIds: string[] = [];
  const invalidRows: Array<{ errorMessage: string; rowId: string }> = [];
  let failedRows = 0;

  for (const row of input.batch.rows) {
    if (row.status === 'ERROR' || row.status === 'NEEDS_RESOLUTION') {
      failedRows += 1;
      continue;
    }

    if (row.status !== 'READY') {
      continue;
    }

    const normalizedData = z
      .union([
        transactionImportNormalizedDataSchema,
        corporateActionImportNormalizedDataSchema,
      ])
      .safeParse(row.normalizedData);

    if (!normalizedData.success) {
      invalidRows.push({
        errorMessage: 'Donnée d’opération normalisée invalide.',
        rowId: row.id,
      });
      failedRows += 1;
      continue;
    }

    if ('importRecordType' in normalizedData.data) {
      try {
        await createPrismaPortfolioCorporateActionInTransaction(
          input.transaction,
          {
            cashInLieuAmount: normalizedData.data.cashInLieuAmount,
            description: normalizedData.data.description,
            effectiveAt: new Date(
              `${normalizedData.data.effectiveAt}T00:00:00.000Z`,
            ),
            externalId: normalizedData.data.externalId,
            intradayOrder: normalizedData.data.intradayOrder,
            kind: normalizedData.data.kind,
            portfolioAccountId: normalizedData.data.accountId,
            portfolioPositionId: normalizedData.data.positionId,
            profileId: normalizedData.data.profileId,
            ratioDenominator: normalizedData.data.ratioDenominator,
            ratioNumerator: normalizedData.data.ratioNumerator,
            resultingQuantity: normalizedData.data.resultingQuantity,
            source: PORTFOLIO_CORPORATE_ACTION_SOURCES.import,
          },
        );
        appliedRowIds.push(row.id);
      } catch {
        invalidRows.push({
          errorMessage:
            'Opération sur titres impossible : vérifiez le ratio, l’ordre et l’historique de quantité.',
          rowId: row.id,
        });
        failedRows += 1;
      }
      continue;
    }

    const result = await createPortfolioTransaction(
      (profileId, accountId) =>
        findPortfolioImportAccountInTransaction(input.transaction, {
          accountId,
          profileId,
        }),
      (profileId, accountId, positionId) =>
        findPortfolioImportPositionInTransaction(input.transaction, {
          accountId,
          positionId,
          profileId,
        }),
      (transactionInput) =>
        createPrismaPortfolioTransactionInTransaction(
          input.transaction,
          transactionInput,
        ),
      buildTransactionServiceInputFromImport(normalizedData.data),
      (profileId, accountId) =>
        listPrismaPortfolioTransactionLedgerByAccountIdForProfileInTransaction(
          input.transaction,
          profileId,
          accountId,
        ),
    );

    if (!result.ok) {
      invalidRows.push({
        errorMessage: getTransactionImportApplyErrorMessage(result.code),
        rowId: row.id,
      });
      failedRows += 1;
      continue;
    }

    appliedRowIds.push(row.id);
  }

  return { appliedRowIds, failedRows, invalidRows };
}

function normalizeImportedTransactionKind(value: string) {
  const token = normalizePortfolioImportCsvToken(value)
    .replace(/[_\s-]+/g, '')
    .toUpperCase();
  const map: Record<string, PortfolioTransactionKind> = {
    ACHAT: PORTFOLIO_TRANSACTION_KINDS.buy,
    BUY: PORTFOLIO_TRANSACTION_KINDS.buy,
    DIVIDEND: PORTFOLIO_TRANSACTION_KINDS.dividend,
    DIVIDENDE: PORTFOLIO_TRANSACTION_KINDS.dividend,
    FEE: PORTFOLIO_TRANSACTION_KINDS.fee,
    FRAIS: PORTFOLIO_TRANSACTION_KINDS.fee,
    RETRAIT: PORTFOLIO_TRANSACTION_KINDS.cashWithdrawal,
    SELL: PORTFOLIO_TRANSACTION_KINDS.sell,
    SOLDEINITIAL: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    VENTE: PORTFOLIO_TRANSACTION_KINDS.sell,
    VERSEMENT: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
  };

  return map[token] ?? null;
}

function normalizeImportedCorporateActionKind(
  value: string,
): PortfolioCorporateActionKind | null {
  const token = normalizePortfolioImportCsvToken(value)
    .replace(/[_\s-]+/g, '')
    .toUpperCase();
  if (token === 'SPLIT' || token === 'FRACTIONNEMENT') {
    return PORTFOLIO_CORPORATE_ACTION_KINDS.split;
  }
  if (
    token === 'REVERSESPLIT' ||
    token === 'REGROUPEMENT' ||
    token === 'REGROUPEMENTACTIONS'
  ) {
    return PORTFOLIO_CORPORATE_ACTION_KINDS.reverseSplit;
  }
  return null;
}

function resolveImportedPosition(input: {
  isin: string;
  label: string;
  positions: readonly PortfolioPositionSummary[];
  symbol: string;
}) {
  const isin = input.isin.trim().toUpperCase();
  const symbol = input.symbol.trim().toUpperCase();
  const label = normalizePortfolioImportCsvToken(input.label);
  const isinMatches = input.positions.filter(
    (position) => isin && position.isin?.toUpperCase() === isin,
  );

  if (isinMatches.length === 1) {
    return isinMatches[0]!;
  }

  const symbolMatches = input.positions.filter(
    (position) => symbol && position.symbol?.toUpperCase() === symbol,
  );

  if (symbolMatches.length === 1) {
    return symbolMatches[0]!;
  }

  const labelMatches = input.positions.filter(
    (position) =>
      label && normalizePortfolioImportCsvToken(position.label) === label,
  );

  return labelMatches.length === 1 ? labelMatches[0]! : null;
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

async function findPortfolioImportPositionInTransaction(
  transaction: Prisma.TransactionClient,
  input: { accountId: string; positionId: string; profileId: string },
) {
  return transaction.portfolioPosition.findFirst({
    select: {
      assetType: true,
      id: true,
      isin: true,
      label: true,
      symbol: true,
    },
    where: {
      id: input.positionId,
      isArchived: false,
      portfolioAccountId: input.accountId,
      portfolioAccount: {
        isArchived: false,
        profileId: input.profileId,
      },
    },
  });
}

function getInvalidTransactionAmountResult(kind: PortfolioTransactionKind) {
  return {
    message: getInvalidTransactionAmountMessage(kind),
    ok: false as const,
    status: 'ERROR' as const,
  };
}

function getInvalidTransactionAmountMessage(kind: PortfolioTransactionKind) {
  if (
    kind === PORTFOLIO_TRANSACTION_KINDS.cashDeposit ||
    kind === PORTFOLIO_TRANSACTION_KINDS.cashWithdrawal ||
    kind === PORTFOLIO_TRANSACTION_KINDS.dividend ||
    kind === PORTFOLIO_TRANSACTION_KINDS.fee
  ) {
    return 'Ligne invalide : renseignez le montant total dans gross_amount et les frais dans fees. Laissez quantity et unit_price vides pour les opérations sans support.';
  }

  if (
    kind === PORTFOLIO_TRANSACTION_KINDS.buy ||
    kind === PORTFOLIO_TRANSACTION_KINDS.sell
  ) {
    return 'Ligne invalide : pour un achat ou une vente, renseignez une quantité positive, le montant total dans gross_amount et les frais dans fees.';
  }

  if (kind === PORTFOLIO_TRANSACTION_KINDS.positionOpening) {
    return 'Ligne invalide : pour une position initiale, renseignez le montant (gross_amount) et, si le support est suivi en parts, la quantité (quantity).';
  }

  return 'Ligne invalide : vérifiez le montant total (gross_amount), la quantité (quantity) et les frais (fees).';
}

function getTransactionImportApplyErrorMessage(code: string) {
  if (code === CREATE_PORTFOLIO_TRANSACTION_ERRORS.sellExceedsHolding) {
    return 'Cette vente rendrait la détention négative.';
  }

  if (code === CREATE_PORTFOLIO_TRANSACTION_ERRORS.positionNotFound) {
    return 'Le support ciblé est introuvable.';
  }

  if (code === CREATE_PORTFOLIO_TRANSACTION_ERRORS.duplicatePositionOpening) {
    return 'Ce support possède déjà une position initiale.';
  }

  if (
    code === CREATE_PORTFOLIO_TRANSACTION_ERRORS.positionOpeningAfterHistory
  ) {
    return 'La position initiale doit être datée avant les autres opérations de ce support.';
  }

  return 'Opération impossible à créer : vérifiez le type, les montants et le support.';
}

function readOptionalImportText(
  record: PortfolioImportCsvRecord,
  header: string,
) {
  const value = readPortfolioImportCsvValue(record, header).trim();

  return value ? value : null;
}

function normalizeOptionalTransactionDecimal(
  value: string,
  fractionDigits: number,
) {
  const normalizedValue = value.trim().replace(',', '.');

  if (!normalizedValue) {
    return null;
  }

  const decimalPattern = new RegExp(`^\\d+(?:\\.\\d{1,${fractionDigits}})?$`);

  if (!decimalPattern.test(normalizedValue)) {
    return 'INVALID';
  }

  const [integerPart = '0', decimalPart = ''] = normalizedValue.split('.');
  const isPositive =
    BigInt(integerPart) > BigInt(0) || BigInt(decimalPart || '0') > BigInt(0);

  return isPositive ? normalizedValue : 'INVALID';
}

const transactionImportNormalizedDataSchema = z.object({
  accountId: z.string().min(1),
  accountKind: z.custom<PortfolioAccountKind>(),
  amount: z.string().optional().nullable(),
  description: z.string().nullable(),
  executedAt: z.string().min(1).refine(isDateOnlyOnOrBeforeToday),
  externalId: z.string().nullable(),
  feeAmount: z.string().nullable().optional(),
  kind: z.custom<PortfolioTransactionKind>(),
  positionAssetType: z.custom<PortfolioPositionAssetType>().nullable(),
  positionId: z.string().nullable(),
  profileId: z.string().min(1),
  quantity: z.string().nullable().optional(),
  unitPrice: z.string().nullable().optional(),
});

const corporateActionImportNormalizedDataSchema = z.object({
  accountId: z.string().min(1),
  cashInLieuAmount: z.string().nullable().default(null),
  description: z.string().nullable(),
  effectiveAt: z.string().min(1).refine(isDateOnlyOnOrBeforeToday),
  externalId: z.string().nullable(),
  importRecordType: z.literal('CORPORATE_ACTION'),
  intradayOrder: z.number().int().nonnegative(),
  kind: z.custom<PortfolioCorporateActionKind>(),
  positionId: z.string().min(1),
  profileId: z.string().min(1),
  ratioDenominator: z.number().int().positive(),
  ratioNumerator: z.number().int().positive(),
  resultingQuantity: z.string().nullable(),
});

export type PortfolioTransactionImportNormalizedData = z.infer<
  typeof transactionImportNormalizedDataSchema
>;

type PortfolioCorporateActionImportNormalizedData = z.infer<
  typeof corporateActionImportNormalizedDataSchema
>;

type PortfolioImportNormalizedData =
  | PortfolioTransactionImportNormalizedData
  | PortfolioCorporateActionImportNormalizedData;
