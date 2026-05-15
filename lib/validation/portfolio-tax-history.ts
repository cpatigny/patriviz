/**
 * @fileoverview Validation helpers for manual portfolio fiscal history forms.
 */

import { z } from 'zod';

import {
  PORTFOLIO_TAX_LOT_KINDS,
  PORTFOLIO_TAX_LOT_PRODUCT_TYPES,
  PORTFOLIO_TAX_LOT_REGIMES,
} from '@/lib/constants/portfolio';
import type {
  PortfolioTaxLotKind,
  PortfolioTaxLotProductType,
  PortfolioTaxLotRegime,
} from '@/lib/types/portfolio';
import { parseDateOnlyToUtcDate } from '@/lib/validation/date-only';

const portfolioTaxLotKindValues = Object.values(PORTFOLIO_TAX_LOT_KINDS) as [
  PortfolioTaxLotKind,
  ...PortfolioTaxLotKind[],
];
const portfolioTaxLotProductTypeValues = Object.values(
  PORTFOLIO_TAX_LOT_PRODUCT_TYPES,
) as [PortfolioTaxLotProductType, ...PortfolioTaxLotProductType[]];
const portfolioTaxLotRegimeValues = Object.values(
  PORTFOLIO_TAX_LOT_REGIMES,
) as [PortfolioTaxLotRegime, ...PortfolioTaxLotRegime[]];

const optionalMoneySchema = z
  .string()
  .trim()
  .regex(/^\d+(\.\d{1,2})?$/, 'INVALID_MONEY')
  .refine((value) => Number(value) > 0, 'INVALID_MONEY')
  .optional()
  .or(z.literal(''))
  .transform((value) => (value ? value : null));

const optionalQuantitySchema = z
  .string()
  .trim()
  .regex(/^\d+(\.\d{1,8})?$/, 'INVALID_QUANTITY')
  .refine((value) => Number(value) > 0, 'INVALID_QUANTITY')
  .optional()
  .or(z.literal(''))
  .transform((value) => (value ? value : null));

const optionalDateSchema = z
  .string()
  .trim()
  .refine((value) => value === '' || parseDateOnlyToUtcDate(value) !== null, {
    message: 'INVALID_DATE',
  })
  .optional()
  .or(z.literal(''))
  .transform((value) => (value ? parseDateOnlyToUtcDate(value) : null));

const createTaxHistorySchema = z.object({
  accountId: z.string().trim().min(1),
  acquiredAt: z
    .string()
    .trim()
    .refine((value) => parseDateOnlyToUtcDate(value) !== null, {
      message: 'INVALID_DATE',
    })
    .transform((value) => parseDateOnlyToUtcDate(value)!),
  amount: optionalMoneySchema,
  availableAt: optionalDateSchema,
  costBasisAmount: optionalMoneySchema,
  disposedAt: optionalDateSchema,
  feeAmount: optionalMoneySchema,
  globalAcquisitionCostAmount: optionalMoneySchema,
  globalPortfolioValueBeforeDisposalAmount: optionalMoneySchema,
  kind: z.enum(portfolioTaxLotKindValues),
  notes: z
    .string()
    .trim()
    .max(500, 'INVALID_NOTES')
    .optional()
    .or(z.literal(''))
    .transform((value) => (value ? value : null)),
  portfolioPositionId: z
    .string()
    .trim()
    .optional()
    .or(z.literal(''))
    .transform((value) => (value ? value : null)),
  productType: z
    .enum(portfolioTaxLotProductTypeValues)
    .optional()
    .or(z.literal(''))
    .transform((value) => (value ? value : null)),
  quantity: optionalQuantitySchema,
  socialContributionsPaidAmount: optionalMoneySchema,
  taxableProductAmount: optionalMoneySchema,
  taxRegime: z
    .enum(portfolioTaxLotRegimeValues)
    .optional()
    .or(z.literal(''))
    .transform((value) => (value ? value : 'UNKNOWN')),
  unitPrice: optionalQuantitySchema,
});

const deleteTaxHistorySchema = z.object({
  accountId: z.string().trim().min(1),
  taxLotId: z.string().trim().min(1),
});

const updateTaxHistorySchema = createTaxHistorySchema.extend({
  taxLotId: z.string().trim().min(1),
});

export const CREATE_PORTFOLIO_TAX_HISTORY_FORM_ERRORS = {
  invalidAccount: 'INVALID_ACCOUNT',
  invalidAmount: 'INVALID_AMOUNT',
  invalidDate: 'INVALID_DATE',
  invalidKind: 'INVALID_KIND',
  invalidNotes: 'INVALID_NOTES',
  invalidQuantity: 'INVALID_QUANTITY',
  missingRequiredAmount: 'MISSING_REQUIRED_AMOUNT',
  missingRequiredDate: 'MISSING_REQUIRED_DATE',
} as const;

export type CreatePortfolioTaxHistoryFormErrorCode =
  (typeof CREATE_PORTFOLIO_TAX_HISTORY_FORM_ERRORS)[keyof typeof CREATE_PORTFOLIO_TAX_HISTORY_FORM_ERRORS];

export type CreatePortfolioTaxHistoryFormData = z.infer<
  typeof createTaxHistorySchema
>;
export type UpdatePortfolioTaxHistoryFormData = z.infer<
  typeof updateTaxHistorySchema
>;

/**
 * Parses and validates a manual fiscal history creation form.
 *
 * @param formData Raw browser form payload.
 * @returns Normalized tax-history payload or a stable error code.
 */
export function parseCreatePortfolioTaxHistoryFormData(
  formData: FormData,
):
  | { data: CreatePortfolioTaxHistoryFormData; ok: true }
  | { code: CreatePortfolioTaxHistoryFormErrorCode; ok: false } {
  const parsed = createTaxHistorySchema.safeParse(
    getCreateTaxHistoryFormPayload(formData),
  );

  if (!parsed.success) {
    return { code: mapCreateTaxHistoryError(parsed.error), ok: false };
  }

  if (!hasRequiredAmountForTaxLotKind(parsed.data)) {
    return {
      code: CREATE_PORTFOLIO_TAX_HISTORY_FORM_ERRORS.missingRequiredAmount,
      ok: false,
    };
  }

  if (!hasRequiredDateForTaxLotKind(parsed.data)) {
    return {
      code: CREATE_PORTFOLIO_TAX_HISTORY_FORM_ERRORS.missingRequiredDate,
      ok: false,
    };
  }

  return { data: parsed.data, ok: true };
}

/**
 * Parses and validates a manual fiscal history update form.
 *
 * @param formData Raw browser form payload.
 * @returns Normalized tax-history payload or a stable error code.
 */
export function parseUpdatePortfolioTaxHistoryFormData(
  formData: FormData,
):
  | { data: UpdatePortfolioTaxHistoryFormData; ok: true }
  | { code: CreatePortfolioTaxHistoryFormErrorCode; ok: false } {
  const parsed = updateTaxHistorySchema.safeParse({
    ...getCreateTaxHistoryFormPayload(formData),
    taxLotId: formData.get('taxLotId'),
  });

  if (!parsed.success) {
    return { code: mapCreateTaxHistoryError(parsed.error), ok: false };
  }

  if (!hasRequiredAmountForTaxLotKind(parsed.data)) {
    return {
      code: CREATE_PORTFOLIO_TAX_HISTORY_FORM_ERRORS.missingRequiredAmount,
      ok: false,
    };
  }

  if (!hasRequiredDateForTaxLotKind(parsed.data)) {
    return {
      code: CREATE_PORTFOLIO_TAX_HISTORY_FORM_ERRORS.missingRequiredDate,
      ok: false,
    };
  }

  return { data: parsed.data, ok: true };
}

/**
 * Parses and validates a manual fiscal history deletion form.
 *
 * @param formData Raw browser form payload.
 * @returns Normalized delete payload or false when invalid.
 */
export function parseDeletePortfolioTaxHistoryFormData(
  formData: FormData,
): { data: z.infer<typeof deleteTaxHistorySchema>; ok: true } | { ok: false } {
  const parsed = deleteTaxHistorySchema.safeParse({
    accountId: formData.get('accountId'),
    taxLotId: formData.get('taxLotId'),
  });

  if (!parsed.success) {
    return { ok: false };
  }

  return { data: parsed.data, ok: true };
}

function mapCreateTaxHistoryError(
  error: z.ZodError,
): CreatePortfolioTaxHistoryFormErrorCode {
  const issue = error.issues[0];

  if (!issue) {
    return CREATE_PORTFOLIO_TAX_HISTORY_FORM_ERRORS.invalidKind;
  }

  if (issue.path.includes('accountId')) {
    return CREATE_PORTFOLIO_TAX_HISTORY_FORM_ERRORS.invalidAccount;
  }

  if (issue.message === 'INVALID_MONEY') {
    return CREATE_PORTFOLIO_TAX_HISTORY_FORM_ERRORS.invalidAmount;
  }

  if (issue.message === 'INVALID_QUANTITY') {
    return CREATE_PORTFOLIO_TAX_HISTORY_FORM_ERRORS.invalidQuantity;
  }

  if (issue.message === 'INVALID_DATE') {
    return CREATE_PORTFOLIO_TAX_HISTORY_FORM_ERRORS.invalidDate;
  }

  if (issue.message === 'INVALID_NOTES') {
    return CREATE_PORTFOLIO_TAX_HISTORY_FORM_ERRORS.invalidNotes;
  }

  return CREATE_PORTFOLIO_TAX_HISTORY_FORM_ERRORS.invalidKind;
}

function hasRequiredAmountForTaxLotKind(
  data: CreatePortfolioTaxHistoryFormData,
) {
  if (TAXABLE_PRODUCT_AMOUNT_KINDS.has(data.kind)) {
    return Boolean(data.taxableProductAmount);
  }

  if (SOCIAL_CONTRIBUTIONS_PAID_KINDS.has(data.kind)) {
    return Boolean(data.socialContributionsPaidAmount);
  }

  if (COST_BASIS_AMOUNT_KINDS.has(data.kind)) {
    return Boolean(data.costBasisAmount);
  }

  return Boolean(data.amount);
}

function hasRequiredDateForTaxLotKind(data: CreatePortfolioTaxHistoryFormData) {
  if (data.kind === PORTFOLIO_TAX_LOT_KINDS.employeeSavingsPayment) {
    return Boolean(data.availableAt);
  }

  return true;
}

function getCreateTaxHistoryFormPayload(formData: FormData) {
  return {
    accountId: formData.get('accountId'),
    acquiredAt: formData.get('acquiredAt'),
    amount: getFormStringValue(formData, 'amount'),
    availableAt: getFormStringValue(formData, 'availableAt'),
    costBasisAmount: getFormStringValue(formData, 'costBasisAmount'),
    disposedAt: getFormStringValue(formData, 'disposedAt'),
    feeAmount: getFormStringValue(formData, 'feeAmount'),
    globalAcquisitionCostAmount: getFormStringValue(
      formData,
      'globalAcquisitionCostAmount',
    ),
    globalPortfolioValueBeforeDisposalAmount: getFormStringValue(
      formData,
      'globalPortfolioValueBeforeDisposalAmount',
    ),
    kind: formData.get('kind'),
    notes: getFormStringValue(formData, 'notes'),
    portfolioPositionId: getFormStringValue(formData, 'portfolioPositionId'),
    productType: getFormStringValue(formData, 'productType'),
    quantity: getFormStringValue(formData, 'quantity'),
    socialContributionsPaidAmount: getFormStringValue(
      formData,
      'socialContributionsPaidAmount',
    ),
    taxableProductAmount: getFormStringValue(formData, 'taxableProductAmount'),
    taxRegime: getFormStringValue(formData, 'taxRegime'),
    unitPrice: getFormStringValue(formData, 'unitPrice'),
  };
}

function getFormStringValue(formData: FormData, name: string) {
  return formData.get(name) ?? '';
}

const TAXABLE_PRODUCT_AMOUNT_KINDS = new Set<PortfolioTaxLotKind>([
  PORTFOLIO_TAX_LOT_KINDS.lifeInsuranceProduct,
  PORTFOLIO_TAX_LOT_KINDS.employeeSavingsProduct,
]);

const SOCIAL_CONTRIBUTIONS_PAID_KINDS = new Set<PortfolioTaxLotKind>([
  PORTFOLIO_TAX_LOT_KINDS.lifeInsuranceSocialContributionsPaid,
]);

const COST_BASIS_AMOUNT_KINDS = new Set<PortfolioTaxLotKind>([
  PORTFOLIO_TAX_LOT_KINDS.securityAcquisition,
  PORTFOLIO_TAX_LOT_KINDS.cryptoAcquisition,
  PORTFOLIO_TAX_LOT_KINDS.transferIn,
]);
