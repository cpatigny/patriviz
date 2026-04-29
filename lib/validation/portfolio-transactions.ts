/**
 * @fileoverview Zod-backed form parsers for portfolio transaction actions.
 */

import { z } from 'zod';

import { PORTFOLIO_TRANSACTION_KINDS } from '@/lib/constants/portfolio';
import type { PortfolioTransactionKind } from '@/lib/types/portfolio';
import { getOptionalFormDataString } from '@/lib/validation/form-data';

export const MAX_PORTFOLIO_TRANSACTION_DESCRIPTION_LENGTH = 160;

const portfolioTransactionKindValues = Object.values(
  PORTFOLIO_TRANSACTION_KINDS,
) as [PortfolioTransactionKind, ...PortfolioTransactionKind[]];

export const CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS = {
  descriptionTooLong: 'DESCRIPTION_TOO_LONG',
  invalidAccountId: 'INVALID_ACCOUNT_ID',
  invalidAmount: 'INVALID_AMOUNT',
  invalidExecutedAt: 'INVALID_EXECUTED_AT',
  invalidKind: 'INVALID_KIND',
} as const;

type CreatePortfolioTransactionFormErrorCode =
  (typeof CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS)[keyof typeof CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS];

type CreatePortfolioTransactionFormData = {
  accountId: string;
  amount: string;
  description?: string | undefined;
  executedAt: string;
  kind: PortfolioTransactionKind;
};

const portfolioTransactionFieldsSchema = z.object({
  kind: z.enum(portfolioTransactionKindValues),
  executedAt: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/),
  amount: z
    .string()
    .trim()
    .transform((value) => value.replace(',', '.'))
    .refine((value) => /^\d+(?:\.\d{1,2})?$/.test(value))
    .refine((value) => Number(value) > 0),
  description: z
    .string()
    .trim()
    .max(MAX_PORTFOLIO_TRANSACTION_DESCRIPTION_LENGTH)
    .optional()
    .transform((value) => value || undefined),
});

/**
 * Parses and validates the portfolio-transaction creation payload.
 */
export function parseCreatePortfolioTransactionFormData(
  formData: FormData,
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

  const result = portfolioTransactionFieldsSchema.safeParse({
    kind: getOptionalFormDataString(formData, 'kind'),
    executedAt: getOptionalFormDataString(formData, 'executedAt'),
    amount: getOptionalFormDataString(formData, 'amount'),
    description: getOptionalFormDataString(formData, 'description'),
  });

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

function mapCreatePortfolioTransactionFormError(
  issue: z.core.$ZodIssue | undefined,
): { code: CreatePortfolioTransactionFormErrorCode; ok: false } {
  if (issue?.path[0] === 'kind') {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidKind,
    };
  }

  if (issue?.path[0] === 'executedAt') {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidExecutedAt,
    };
  }

  if (issue?.path[0] === 'amount') {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidAmount,
    };
  }

  return {
    ok: false,
    code: CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.descriptionTooLong,
  };
}
