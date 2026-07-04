/**
 * @fileoverview Zod-backed form parsers for portfolio transaction actions.
 */

import { z } from 'zod';

import {
  PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES,
  PORTFOLIO_TRANSACTION_KINDS,
} from '@/lib/constants/portfolio';
import { requiresOpeningPositionValuationAmount } from '@/lib/portfolio/portfolio-account-behavior';
import type {
  PortfolioAccountKind,
  PortfolioAccountTradeInputMode,
  PortfolioPositionAssetType,
  PortfolioTransactionKind,
} from '@/lib/types/portfolio';
import { getOptionalFormDataString } from '@/lib/validation/form-data';
import {
  getDefaultPortfolioAccountTradeInputMode,
  getPortfolioPositionCapabilities,
} from '@/lib/portfolio/portfolio-position-capabilities';
import { isPortfolioPositionTransactionKindAllowedForAssetType } from '@/lib/portfolio/portfolio-position-transaction-rules';
import {
  ACCOUNT_LEVEL_PORTFOLIO_TRANSACTION_KINDS,
  isPortfolioAccountLevelTransactionKind,
  isPortfolioPositionLinkedTransactionKind,
} from '@/lib/portfolio/portfolio-transaction-kind-policy';
import {
  isDateOnlyOnOrBeforeToday,
  isValidDateOnlyString,
} from '@/lib/validation/date-only';

export const MAX_PORTFOLIO_TRANSACTION_DESCRIPTION_LENGTH = 160;

const positionTradePortfolioTransactionKindValues = [
  PORTFOLIO_TRANSACTION_KINDS.buy,
  PORTFOLIO_TRANSACTION_KINDS.sell,
] as const satisfies readonly PortfolioTransactionKind[];

export const CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS = {
  descriptionTooLong: 'DESCRIPTION_TOO_LONG',
  futureExecutedAt: 'FUTURE_EXECUTED_AT',
  invalidAccountId: 'INVALID_ACCOUNT_ID',
  invalidAmount: 'INVALID_AMOUNT',
  invalidExecutedAt: 'INVALID_EXECUTED_AT',
  invalidFeeAmount: 'INVALID_FEE_AMOUNT',
  invalidKind: 'INVALID_KIND',
  invalidPositionId: 'INVALID_POSITION_ID',
  invalidQuantity: 'INVALID_QUANTITY',
  invalidUnitPrice: 'INVALID_UNIT_PRICE',
} as const;

type CreatePortfolioTransactionFormErrorCode =
  (typeof CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS)[keyof typeof CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS];

type CreateAccountPortfolioTransactionFormData = {
  accountId: string;
  amount: string;
  description?: string | undefined;
  executedAt: string;
  kind: (typeof ACCOUNT_LEVEL_PORTFOLIO_TRANSACTION_KINDS)[number];
};

type CreatePositionAmountPortfolioTransactionFormData = {
  accountId: string;
  amount: string;
  description?: string | undefined;
  executedAt: string;
  kind: typeof PORTFOLIO_TRANSACTION_KINDS.dividend;
  positionId: string;
};

type CreatePositionTradePortfolioTransactionFormData = {
  accountId: string;
  amount?: string | undefined;
  description?: string | undefined;
  executedAt: string;
  feeAmount?: string | undefined;
  kind: (typeof positionTradePortfolioTransactionKindValues)[number];
  positionId: string;
  quantity?: string | undefined;
  unitPrice?: string | undefined;
};

type CreatePositionOpeningPortfolioTransactionFormData = {
  accountId: string;
  amount?: string | undefined;
  description?: string | undefined;
  executedAt: string;
  kind: typeof PORTFOLIO_TRANSACTION_KINDS.positionOpening;
  positionId: string;
  quantity?: string | undefined;
};

export type CreatePortfolioTransactionFormData =
  | CreateAccountPortfolioTransactionFormData
  | CreatePositionAmountPortfolioTransactionFormData
  | CreatePositionOpeningPortfolioTransactionFormData
  | CreatePositionTradePortfolioTransactionFormData;

export type CreatePortfolioArbitrageFormData = {
  accountId: string;
  amount: string;
  description?: string | undefined;
  executedAt: string;
  feeAmount?: string | undefined;
  sourcePositionId: string;
  targetPositionId: string;
};

const optionalDescriptionSchema = z
  .string()
  .trim()
  .max(MAX_PORTFOLIO_TRANSACTION_DESCRIPTION_LENGTH)
  .optional()
  .transform((value) => value || undefined);

const positiveMoneyAmountSchema = z
  .string()
  .trim()
  .transform((value) => value.replace(',', '.'))
  .refine((value) => /^\d+(?:\.\d{1,2})?$/.test(value))
  .refine((value) => Number(value) > 0);

const positiveScaledQuantitySchema = z
  .string()
  .trim()
  .transform((value) => value.replace(',', '.'))
  .refine((value) => /^\d+(?:\.\d{1,8})?$/.test(value))
  .refine((value) => Number(value) > 0);

const positiveIntegerQuantitySchema = z
  .string()
  .trim()
  .refine((value) => /^\d+$/.test(value))
  .refine((value) => Number(value) > 0);

const requiredPositionIdSchema = z.string().trim().min(1);

const dateOnlySchema = z
  .string()
  .trim()
  .refine(isValidDateOnlyString, 'INVALID_DATE')
  .refine(isDateOnlyOnOrBeforeToday, 'FUTURE_DATE');

const accountPortfolioTransactionFieldsSchema = z.object({
  kind: z.enum(ACCOUNT_LEVEL_PORTFOLIO_TRANSACTION_KINDS),
  executedAt: dateOnlySchema,
  amount: positiveMoneyAmountSchema,
  description: optionalDescriptionSchema,
});

const positionAmountPortfolioTransactionFieldsSchema = z.object({
  kind: z.literal(PORTFOLIO_TRANSACTION_KINDS.dividend),
  executedAt: dateOnlySchema,
  positionId: requiredPositionIdSchema,
  amount: positiveMoneyAmountSchema,
  description: optionalDescriptionSchema,
});

const positionOpeningPortfolioTransactionFieldsSchemas = {
  [PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.securityQuantity]: z.object({
    kind: z.literal(PORTFOLIO_TRANSACTION_KINDS.positionOpening),
    executedAt: dateOnlySchema,
    positionId: requiredPositionIdSchema,
    quantity: positiveIntegerQuantitySchema,
    amount: positiveMoneyAmountSchema.optional(),
    description: optionalDescriptionSchema,
  }),
  [PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.scaledQuantity]: z.object({
    kind: z.literal(PORTFOLIO_TRANSACTION_KINDS.positionOpening),
    executedAt: dateOnlySchema,
    positionId: requiredPositionIdSchema,
    quantity: positiveScaledQuantitySchema,
    description: optionalDescriptionSchema,
  }),
  [PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.amountOnly]: z.object({
    kind: z.literal(PORTFOLIO_TRANSACTION_KINDS.positionOpening),
    executedAt: dateOnlySchema,
    positionId: requiredPositionIdSchema,
    amount: positiveMoneyAmountSchema,
    description: optionalDescriptionSchema,
  }),
} as const;

const optionalFeeAmountSchema = z
  .string()
  .trim()
  .transform((value) => value.replace(',', '.'))
  .refine((value) => value === '' || /^\d+(?:\.\d{1,2})?$/.test(value))
  .optional()
  .transform((value) => value || undefined);

const positionTradePortfolioTransactionFieldsSchemas = {
  [PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.securityQuantity]: z.object({
    kind: z.enum(positionTradePortfolioTransactionKindValues),
    executedAt: dateOnlySchema,
    positionId: requiredPositionIdSchema,
    quantity: positiveIntegerQuantitySchema,
    amount: positiveMoneyAmountSchema,
    feeAmount: optionalFeeAmountSchema,
    description: optionalDescriptionSchema,
  }),
  [PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.scaledQuantity]: z.object({
    kind: z.enum(positionTradePortfolioTransactionKindValues),
    executedAt: dateOnlySchema,
    positionId: requiredPositionIdSchema,
    quantity: positiveScaledQuantitySchema,
    amount: positiveMoneyAmountSchema,
    feeAmount: optionalFeeAmountSchema,
    description: optionalDescriptionSchema,
  }),
  [PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.amountOnly]: z.object({
    kind: z.enum(positionTradePortfolioTransactionKindValues),
    executedAt: dateOnlySchema,
    positionId: requiredPositionIdSchema,
    amount: positiveMoneyAmountSchema,
    feeAmount: optionalFeeAmountSchema,
    description: optionalDescriptionSchema,
  }),
} as const;

/**
 * Parses and validates the portfolio-transaction creation payload.
 */
export function parseCreatePortfolioTransactionFormData(
  formData: FormData,
  accountKind: PortfolioAccountKind,
  positionAssetType: PortfolioPositionAssetType | null = null,
):
  | { ok: true; data: CreatePortfolioTransactionFormData }
  | { code: CreatePortfolioTransactionFormErrorCode; ok: false } {
  const accountId =
    getOptionalFormDataString(formData, 'accountId')?.trim() ?? '';

  if (!accountId) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidAccountId,
    };
  }

  const rawKind = getOptionalFormDataString(formData, 'kind');
  const commonFields = {
    kind: rawKind,
    executedAt: getOptionalFormDataString(formData, 'executedAt'),
    description: getOptionalFormDataString(formData, 'description'),
  };

  const tradeInputMode = getPortfolioPositionTradeInputMode(
    accountKind,
    positionAssetType,
  );
  const result = isPortfolioAccountLevelTransactionKind(accountKind, rawKind)
    ? accountPortfolioTransactionFieldsSchema.safeParse({
        ...commonFields,
        amount: getOptionalFormDataString(formData, 'amount'),
      })
    : parsePositionLinkedPortfolioTransactionFormData(
        formData,
        accountKind,
        positionAssetType,
        tradeInputMode,
        commonFields,
        rawKind,
      );

  if (!result) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidKind,
    };
  }

  if (result.success) {
    return {
      ok: true,
      data: {
        accountId,
        ...result.data,
      },
    };
  }

  return mapCreatePortfolioTransactionFormError(result.error.issues[0]);
}

/**
 * Parses and validates the support-to-support arbitrage creation payload.
 *
 * @param formData Raw browser form payload.
 * @returns Normalized arbitrage form data or one stable form error code.
 */
export function parseCreatePortfolioArbitrageFormData(
  formData: FormData,
):
  | { ok: true; data: CreatePortfolioArbitrageFormData }
  | { code: CreatePortfolioTransactionFormErrorCode; ok: false } {
  const accountId =
    getOptionalFormDataString(formData, 'accountId')?.trim() ?? '';

  if (!accountId) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidAccountId,
    };
  }

  const result = z
    .object({
      amount: positiveMoneyAmountSchema,
      description: optionalDescriptionSchema,
      executedAt: dateOnlySchema,
      feeAmount: optionalFeeAmountSchema,
      sourcePositionId: requiredPositionIdSchema,
      targetPositionId: requiredPositionIdSchema,
    })
    .refine((data) => data.sourcePositionId !== data.targetPositionId, {
      path: ['targetPositionId'],
    })
    .safeParse({
      amount: getOptionalFormDataString(formData, 'amount'),
      description: getOptionalFormDataString(formData, 'description'),
      executedAt: getOptionalFormDataString(formData, 'executedAt'),
      feeAmount: getOptionalFormDataString(formData, 'feeAmount'),
      sourcePositionId: getOptionalFormDataString(formData, 'sourcePositionId'),
      targetPositionId: getOptionalFormDataString(formData, 'targetPositionId'),
    });

  if (!result.success) {
    return mapCreatePortfolioTransactionFormError(result.error.issues[0]);
  }

  return {
    ok: true,
    data: {
      accountId,
      ...result.data,
    },
  };
}

/**
 * Parses position-linked transaction fields using the account-kind-specific
 * schema required by the selected operation kind.
 */
function parsePositionLinkedPortfolioTransactionFormData(
  formData: FormData,
  accountKind: PortfolioAccountKind,
  positionAssetType: PortfolioPositionAssetType | null,
  tradeInputMode: PortfolioAccountTradeInputMode,
  commonFields: {
    description: string | null | undefined;
    executedAt: string | null | undefined;
    kind: string | null | undefined;
  },
  rawKind: string | null | undefined,
) {
  if (!isAllowedPositionTransactionKind(accountKind, rawKind)) {
    return null;
  }

  if (
    positionAssetType &&
    !isPortfolioPositionTransactionKindAllowedForAssetType(
      positionAssetType,
      rawKind,
    )
  ) {
    return null;
  }

  if (rawKind === PORTFOLIO_TRANSACTION_KINDS.positionOpening) {
    const positionOpeningFields = {
      ...commonFields,
      amount: getOptionalFormDataString(formData, 'amount'),
      positionId: getOptionalFormDataString(formData, 'positionId'),
      quantity: getOptionalFormDataString(formData, 'quantity'),
    };

    if (requiresOpeningPositionValuationAmount(accountKind, tradeInputMode)) {
      return positionOpeningPortfolioTransactionFieldsSchemas[tradeInputMode]
        .extend({
          amount: positiveMoneyAmountSchema,
        })
        .safeParse(positionOpeningFields);
    }

    return positionOpeningPortfolioTransactionFieldsSchemas[
      tradeInputMode
    ].safeParse(positionOpeningFields);
  }

  if (rawKind === PORTFOLIO_TRANSACTION_KINDS.dividend) {
    return positionAmountPortfolioTransactionFieldsSchema.safeParse({
      ...commonFields,
      amount: getOptionalFormDataString(formData, 'amount'),
      positionId: getOptionalFormDataString(formData, 'positionId'),
    });
  }

  if (
    positionTradePortfolioTransactionKindValues.includes(
      rawKind as (typeof positionTradePortfolioTransactionKindValues)[number],
    )
  ) {
    return positionTradePortfolioTransactionFieldsSchemas[
      tradeInputMode
    ].safeParse({
      ...commonFields,
      positionId: getOptionalFormDataString(formData, 'positionId'),
      quantity: getOptionalFormDataString(formData, 'quantity'),
      unitPrice: getOptionalFormDataString(formData, 'unitPrice'),
      amount: getOptionalFormDataString(formData, 'amount'),
      feeAmount: getOptionalFormDataString(formData, 'feeAmount'),
    });
  }

  return null;
}

/**
 * Resolves the trade input mode associated with one account kind.
 */
function getPortfolioPositionTradeInputMode(
  accountKind: PortfolioAccountKind,
  positionAssetType: PortfolioPositionAssetType | null,
): PortfolioAccountTradeInputMode {
  return positionAssetType
    ? getPortfolioPositionCapabilities(accountKind, positionAssetType)
        .tradeInputMode
    : getDefaultPortfolioAccountTradeInputMode(accountKind);
}

/**
 * Checks whether one position-linked transaction kind is allowed for the given
 * account kind.
 */
function isAllowedPositionTransactionKind(
  accountKind: PortfolioAccountKind,
  kind: string | null | undefined,
): kind is PortfolioTransactionKind {
  return isPortfolioPositionLinkedTransactionKind(accountKind, kind);
}

/**
 * Maps the first zod issue from transaction parsing to one stable UI-facing
 * form error code.
 */
function mapCreatePortfolioTransactionFormError(
  issue: z.core.$ZodIssue | undefined,
): { code: CreatePortfolioTransactionFormErrorCode; ok: false } {
  const pathToErrorCode: Partial<
    Record<string, CreatePortfolioTransactionFormErrorCode>
  > = {
    amount: CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidAmount,
    executedAt: CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidExecutedAt,
    feeAmount: CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidFeeAmount,
    kind: CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidKind,
    positionId: CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidPositionId,
    quantity: CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidQuantity,
    sourcePositionId:
      CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidPositionId,
    targetPositionId:
      CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidPositionId,
    unitPrice: CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidUnitPrice,
  };

  return {
    ok: false,
    code: getCreatePortfolioTransactionFormErrorCode(issue, pathToErrorCode),
  };
}

function getCreatePortfolioTransactionFormErrorCode(
  issue: z.core.$ZodIssue | undefined,
  pathToErrorCode: Partial<
    Record<string, CreatePortfolioTransactionFormErrorCode>
  >,
) {
  if (
    issue?.path[0] === 'executedAt' &&
    issue.message !== 'INVALID_DATE' &&
    issue.message === 'FUTURE_DATE'
  ) {
    return CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.futureExecutedAt;
  }

  return (
    pathToErrorCode[issue?.path[0] as string] ??
    CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.descriptionTooLong
  );
}
