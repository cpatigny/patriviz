/**
 * @fileoverview Zod-backed form parsers for portfolio account and position
 * actions.
 */

import { z } from 'zod';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
} from '@/lib/constants/portfolio';
import type {
  PortfolioAccountKind,
  PortfolioPositionAssetType,
} from '@/lib/types/portfolio';
import { getOptionalFormDataString } from '@/lib/validation/form-data';

export const MAX_PORTFOLIO_ACCOUNT_NAME_LENGTH = 120;
export const MAX_PORTFOLIO_ACCOUNT_INSTITUTION_LENGTH = 120;
export const MAX_PORTFOLIO_POSITION_LABEL_LENGTH = 120;
export const MAX_PORTFOLIO_POSITION_SYMBOL_LENGTH = 32;
export const PORTFOLIO_POSITION_ISIN_LENGTH = 12;
const portfolioAccountKindValues = Object.values(PORTFOLIO_ACCOUNT_KINDS) as [
  PortfolioAccountKind,
  ...PortfolioAccountKind[],
];
const portfolioPositionAssetTypeValues = Object.values(
  PORTFOLIO_POSITION_ASSET_TYPES,
) as [PortfolioPositionAssetType, ...PortfolioPositionAssetType[]];

export const CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS = {
  institutionTooLong: 'INSTITUTION_TOO_LONG',
  invalidKind: 'INVALID_KIND',
  missingName: 'MISSING_NAME',
  nameTooLong: 'NAME_TOO_LONG',
} as const;

type CreatePortfolioAccountFormErrorCode =
  (typeof CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS)[keyof typeof CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS];

type CreatePortfolioAccountFormData = {
  institution?: string | undefined;
  kind: PortfolioAccountKind;
  name: string;
};

export const CREATE_PORTFOLIO_POSITION_FORM_ERRORS = {
  invalidAccountId: 'INVALID_ACCOUNT_ID',
  invalidAssetType: 'INVALID_ASSET_TYPE',
  invalidIsin: 'INVALID_ISIN',
  invalidQuantity: 'INVALID_QUANTITY',
  labelTooLong: 'LABEL_TOO_LONG',
  missingLabel: 'MISSING_LABEL',
  symbolTooLong: 'SYMBOL_TOO_LONG',
} as const;

type CreatePortfolioPositionFormErrorCode =
  (typeof CREATE_PORTFOLIO_POSITION_FORM_ERRORS)[keyof typeof CREATE_PORTFOLIO_POSITION_FORM_ERRORS];

type CreatePortfolioPositionFormData = {
  accountId: string;
  assetType: PortfolioPositionAssetType;
  isin?: string | undefined;
  label: string;
  quantity: string;
  symbol?: string | undefined;
};

const createPortfolioAccountSchema = z.object({
  name: z.string().trim().min(1).max(MAX_PORTFOLIO_ACCOUNT_NAME_LENGTH),
  kind: z.enum(portfolioAccountKindValues),
  institution: z
    .string()
    .trim()
    .max(MAX_PORTFOLIO_ACCOUNT_INSTITUTION_LENGTH)
    .optional()
    .transform((value) => value || undefined),
});

const createPortfolioPositionSchema = z.object({
  accountId: z.string().trim().min(1),
  label: z.string().trim().min(1).max(MAX_PORTFOLIO_POSITION_LABEL_LENGTH),
  assetType: z.enum(portfolioPositionAssetTypeValues),
  quantity: z
    .string()
    .trim()
    .min(1)
    .refine((value) => {
      const parsedValue = Number(value);

      return Number.isFinite(parsedValue) && parsedValue > 0;
    }),
  symbol: z
    .string()
    .trim()
    .max(MAX_PORTFOLIO_POSITION_SYMBOL_LENGTH)
    .optional()
    .transform((value) => value || undefined),
  isin: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}[A-Z0-9]{9}[0-9]$/, 'INVALID_ISIN')
    .optional()
    .or(z.literal(''))
    .transform((value) => value || undefined),
});

/**
 * Parses and validates the portfolio-account creation form payload.
 */
export function parseCreatePortfolioAccountFormData(
  formData: FormData,
):
  | { ok: true; data: CreatePortfolioAccountFormData }
  | { code: CreatePortfolioAccountFormErrorCode; ok: false } {
  const result = createPortfolioAccountSchema.safeParse({
    name: getOptionalFormDataString(formData, 'name'),
    kind: getOptionalFormDataString(formData, 'kind'),
    institution: getOptionalFormDataString(formData, 'institution'),
  });

  if (result.success) {
    return {
      ok: true,
      data: result.data,
    };
  }

  const issuePath = result.error.issues[0]?.path[0];

  if (issuePath === 'institution') {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.institutionTooLong,
    };
  }

  if (issuePath === 'name' && result.error.issues[0]?.code === 'too_big') {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.nameTooLong,
    };
  }

  if (issuePath === 'kind') {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.invalidKind,
    };
  }

  return {
    ok: false,
    code: CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.missingName,
  };
}

/**
 * Parses and validates the manual portfolio-position creation payload.
 */
export function parseCreatePortfolioPositionFormData(
  formData: FormData,
):
  | { ok: true; data: CreatePortfolioPositionFormData }
  | { code: CreatePortfolioPositionFormErrorCode; ok: false } {
  const result = createPortfolioPositionSchema.safeParse({
    accountId: getOptionalFormDataString(formData, 'accountId'),
    label: getOptionalFormDataString(formData, 'label'),
    assetType: getOptionalFormDataString(formData, 'assetType'),
    quantity: getOptionalFormDataString(formData, 'quantity'),
    symbol: getOptionalFormDataString(formData, 'symbol'),
    isin: getOptionalFormDataString(formData, 'isin'),
  });

  if (result.success) {
    return {
      ok: true,
      data: result.data,
    };
  }

  const issue = result.error.issues[0];
  const issuePath = issue?.path[0];

  if (issuePath === 'accountId') {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidAccountId,
    };
  }

  if (issuePath === 'label' && issue?.code === 'too_big') {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_POSITION_FORM_ERRORS.labelTooLong,
    };
  }

  if (issuePath === 'assetType') {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidAssetType,
    };
  }

  if (issuePath === 'quantity') {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidQuantity,
    };
  }

  if (issuePath === 'symbol') {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_POSITION_FORM_ERRORS.symbolTooLong,
    };
  }

  if (issuePath === 'isin') {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidIsin,
    };
  }

  return {
    ok: false,
    code: CREATE_PORTFOLIO_POSITION_FORM_ERRORS.missingLabel,
  };
}
