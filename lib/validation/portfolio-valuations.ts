/**
 * @fileoverview Zod-backed form parsers for portfolio valuation snapshot
 * actions.
 */

import { normalizeValuationValue } from '@/lib/portfolio/portfolio-valuation-normalization';
import { z } from 'zod';

import {
  isDateOnlyOnOrBeforeToday,
  isValidDateOnlyString,
} from '@/lib/validation/date-only';

export const CREATE_PORTFOLIO_VALUATION_FORM_ERRORS = {
  futureValuedAt: 'FUTURE_VALUED_AT',
  invalidAccountId: 'INVALID_ACCOUNT_ID',
  invalidEntries: 'INVALID_ENTRIES',
  invalidValuedAt: 'INVALID_VALUED_AT',
} as const;

export const UPDATE_PORTFOLIO_VALUATION_FORM_ERRORS = {
  futureValuedAt: 'FUTURE_VALUED_AT',
  invalidAccountId: 'INVALID_ACCOUNT_ID',
  invalidSnapshotId: 'INVALID_SNAPSHOT_ID',
  invalidValuedAt: 'INVALID_VALUED_AT',
  invalidValue: 'INVALID_VALUE',
} as const;

type CreatePortfolioValuationFormErrorCode =
  (typeof CREATE_PORTFOLIO_VALUATION_FORM_ERRORS)[keyof typeof CREATE_PORTFOLIO_VALUATION_FORM_ERRORS];

export type CreatePortfolioValuationFormEntry = {
  positionId: string;
  value: string;
};

export type CreatePortfolioValuationFormData = {
  accountId: string;
  entries: CreatePortfolioValuationFormEntry[];
  valuedAt: string;
};

type UpdatePortfolioValuationFormErrorCode =
  (typeof UPDATE_PORTFOLIO_VALUATION_FORM_ERRORS)[keyof typeof UPDATE_PORTFOLIO_VALUATION_FORM_ERRORS];

export type UpdatePortfolioValuationFormData = {
  accountId: string;
  snapshotId: string;
  valuedAt: string;
  value: string;
};

const createPortfolioValuationDateSchema = z
  .string()
  .trim()
  .refine(isValidDateOnlyString, 'INVALID_DATE')
  .refine(isDateOnlyOnOrBeforeToday, 'FUTURE_DATE');

const createPortfolioValuationValueSchema = z
  .string()
  .trim()
  .transform((rawValue) => rawValue.replace(',', '.'))
  .refine((rawValue) => normalizeValuationValue(rawValue) !== null);

/**
 * Parses one multi-position valuation payload submitted from the account
 * detail page.
 *
 * @param formData Raw browser form payload submitted by the valuation dialog.
 * @returns Validated form data or one stable form error code.
 */
export function parseCreatePortfolioValuationFormData(
  formData: FormData,
):
  | { ok: true; data: CreatePortfolioValuationFormData }
  | { code: CreatePortfolioValuationFormErrorCode; ok: false } {
  const accountId = formData.get('accountId')?.toString().trim() ?? '';

  if (!accountId) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_VALUATION_FORM_ERRORS.invalidAccountId,
    };
  }

  const valuedAtResult = createPortfolioValuationDateSchema.safeParse(
    formData.get('valuedAt'),
  );

  if (!valuedAtResult.success) {
    return {
      ok: false,
      code: getCreatePortfolioValuationDateErrorCode(valuedAtResult.error),
    };
  }

  const positionIds = formData
    .getAll('positionIds')
    .map((value) => value.toString().trim());
  const rawValues = formData
    .getAll('positionValues')
    .map((value) => value.toString().trim());
  const entries: CreatePortfolioValuationFormEntry[] = [];

  for (const [index, positionId] of positionIds.entries()) {
    const rawValue = rawValues[index] ?? '';

    if (!rawValue) {
      continue;
    }

    const valueResult = createPortfolioValuationValueSchema.safeParse(rawValue);

    if (!positionId || !valueResult.success) {
      return {
        ok: false,
        code: CREATE_PORTFOLIO_VALUATION_FORM_ERRORS.invalidEntries,
      };
    }

    entries.push({
      positionId,
      value: valueResult.data,
    });
  }

  if (entries.length === 0) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_VALUATION_FORM_ERRORS.invalidEntries,
    };
  }

  return {
    ok: true,
    data: {
      accountId,
      entries,
      valuedAt: valuedAtResult.data,
    },
  };
}

/**
 * Parses one single-snapshot valuation update payload submitted from the
 * account detail page.
 *
 * @param formData Raw browser form payload submitted by the valuation edit
 * dialog.
 * @returns Validated form data or one stable form error code.
 */
export function parseUpdatePortfolioValuationFormData(
  formData: FormData,
):
  | { ok: true; data: UpdatePortfolioValuationFormData }
  | { code: UpdatePortfolioValuationFormErrorCode; ok: false } {
  const accountId = formData.get('accountId')?.toString().trim() ?? '';

  if (!accountId) {
    return {
      ok: false,
      code: UPDATE_PORTFOLIO_VALUATION_FORM_ERRORS.invalidAccountId,
    };
  }

  const snapshotId = formData.get('snapshotId')?.toString().trim() ?? '';

  if (!snapshotId) {
    return {
      ok: false,
      code: UPDATE_PORTFOLIO_VALUATION_FORM_ERRORS.invalidSnapshotId,
    };
  }

  const valuedAtResult = createPortfolioValuationDateSchema.safeParse(
    formData.get('valuedAt'),
  );

  if (!valuedAtResult.success) {
    return {
      ok: false,
      code: getUpdatePortfolioValuationDateErrorCode(valuedAtResult.error),
    };
  }

  const valueResult = createPortfolioValuationValueSchema.safeParse(
    formData.get('value'),
  );

  if (!valueResult.success) {
    return {
      ok: false,
      code: UPDATE_PORTFOLIO_VALUATION_FORM_ERRORS.invalidValue,
    };
  }

  return {
    ok: true,
    data: {
      accountId,
      snapshotId,
      valuedAt: valuedAtResult.data,
      value: valueResult.data,
    },
  };
}

function getCreatePortfolioValuationDateErrorCode(error: z.ZodError) {
  if (error.issues.some((issue) => issue.message === 'INVALID_DATE')) {
    return CREATE_PORTFOLIO_VALUATION_FORM_ERRORS.invalidValuedAt;
  }

  return error.issues.some((issue) => issue.message === 'FUTURE_DATE')
    ? CREATE_PORTFOLIO_VALUATION_FORM_ERRORS.futureValuedAt
    : CREATE_PORTFOLIO_VALUATION_FORM_ERRORS.invalidValuedAt;
}

function getUpdatePortfolioValuationDateErrorCode(error: z.ZodError) {
  if (error.issues.some((issue) => issue.message === 'INVALID_DATE')) {
    return UPDATE_PORTFOLIO_VALUATION_FORM_ERRORS.invalidValuedAt;
  }

  return error.issues.some((issue) => issue.message === 'FUTURE_DATE')
    ? UPDATE_PORTFOLIO_VALUATION_FORM_ERRORS.futureValuedAt
    : UPDATE_PORTFOLIO_VALUATION_FORM_ERRORS.invalidValuedAt;
}
