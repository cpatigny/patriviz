/**
 * @fileoverview Zod-backed form parsers for portfolio account actions.
 */

import { z } from 'zod';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import type { PortfolioAccountKind } from '@/lib/types/portfolio';
import { getOptionalFormDataString } from '@/lib/validation/form-data';

export const MAX_PORTFOLIO_ACCOUNT_NAME_LENGTH = 120;
export const MAX_PORTFOLIO_ACCOUNT_INSTITUTION_LENGTH = 120;
const portfolioAccountKindValues = Object.values(PORTFOLIO_ACCOUNT_KINDS) as [
  PortfolioAccountKind,
  ...PortfolioAccountKind[],
];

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
