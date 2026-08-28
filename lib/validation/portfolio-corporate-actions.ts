/** @fileoverview Zod validation for split and reverse-split forms. */

import { z } from 'zod';
import { PORTFOLIO_CORPORATE_ACTION_KINDS } from '@/lib/constants/portfolio';

const optionalQuantity = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
  z
    .string()
    .regex(/^\d{1,12}(?:\.\d{1,8})?$/)
    .nullable(),
);

const corporateActionSchema = z
  .object({
    accountId: z.string().min(1),
    actionId: z.string().optional(),
    description: z.string().trim().max(240).nullable(),
    effectiveAt: z.iso.date(),
    intradayOrder: z.coerce.number().int().min(0).max(100_000),
    kind: z.enum([
      PORTFOLIO_CORPORATE_ACTION_KINDS.split,
      PORTFOLIO_CORPORATE_ACTION_KINDS.reverseSplit,
    ]),
    positionId: z.string().min(1),
    ratioDenominator: z.coerce.number().int().positive().max(1_000_000),
    ratioNumerator: z.coerce.number().int().positive().max(1_000_000),
    resultingQuantity: optionalQuantity,
  })
  .superRefine((value, context) => {
    const isSplit = value.kind === PORTFOLIO_CORPORATE_ACTION_KINDS.split;
    const valid = isSplit
      ? value.ratioNumerator > value.ratioDenominator
      : value.ratioNumerator < value.ratioDenominator;
    if (!valid) {
      context.addIssue({
        code: 'custom',
        message: isSplit
          ? 'Pour un fractionnement, le numérateur doit être supérieur au dénominateur.'
          : 'Pour un regroupement, le numérateur doit être inférieur au dénominateur.',
        path: ['ratioNumerator'],
      });
    }
  });

export type PortfolioCorporateActionFormData = z.infer<
  typeof corporateActionSchema
>;

/** Parses untrusted browser form data into a corporate-action command. */
export function parsePortfolioCorporateActionFormData(formData: FormData) {
  return corporateActionSchema.safeParse({
    accountId: formData.get('accountId'),
    actionId: formData.get('actionId') || undefined,
    description: formData.get('description') || null,
    effectiveAt: formData.get('effectiveAt'),
    intradayOrder: formData.get('intradayOrder') || '0',
    kind: formData.get('kind'),
    positionId: formData.get('positionId'),
    ratioDenominator: formData.get('ratioDenominator'),
    ratioNumerator: formData.get('ratioNumerator'),
    resultingQuantity: formData.get('resultingQuantity'),
  });
}
