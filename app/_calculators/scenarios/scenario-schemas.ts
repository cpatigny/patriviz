/**
 * @fileoverview Strict Zod validation for public calculator scenarios.
 */

import { z } from 'zod';

import {
  CALCULATOR_SCENARIO_VERSION,
  MAX_PERIOD_FLOWS,
  MAX_SCENARIO_NAME_LENGTH,
  MAX_TWR_STEPS,
  MAX_XIRR_FLOWS,
} from './scenario-types';

const idSchema = z.string().trim().min(1).max(120);
const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/u);
const amountSchema = z
  .string()
  .trim()
  .min(1)
  .max(32)
  .regex(/^\d+(?:[,.]\d{1,8})?$/u);
const optionalAmountSchema = z
  .string()
  .max(32)
  .refine((value) => value === '' || /^\d+(?:[,.]\d{1,8})?$/u.test(value));

export const periodScenarioFlowSchema = z.strictObject({
  amount: amountSchema,
  date: isoDateSchema,
  id: idSchema,
  kind: z.enum(['deposit', 'withdrawal']),
});

export const periodScenarioInputSchema = z.strictObject({
  endDate: isoDateSchema,
  endValue: amountSchema,
  flows: z.array(periodScenarioFlowSchema).max(MAX_PERIOD_FLOWS),
  startDate: isoDateSchema,
  startValue: amountSchema,
});

export const xirrScenarioFlowSchema = z.strictObject({
  amount: amountSchema,
  date: isoDateSchema,
  id: idSchema,
  kind: z.enum(['final_value', 'income', 'investment', 'withdrawal']),
});

export const xirrScenarioInputSchema = z.strictObject({
  flows: z.array(xirrScenarioFlowSchema).max(MAX_XIRR_FLOWS),
});

export const twrScenarioStepSchema = z.strictObject({
  endDate: isoDateSchema,
  endValue: amountSchema,
  flowAmount: amountSchema,
  flowDate: isoDateSchema,
  flowKind: z.enum(['contribution', 'withdrawal']),
  id: idSchema,
  overrideAfterFlow: z.boolean(),
  overrideStartValue: z.boolean(),
  startValue: optionalAmountSchema,
  valueAfterFlow: optionalAmountSchema,
  valueBeforeFlow: amountSchema,
});

export const twrScenarioInputSchema = z.strictObject({
  initialDate: isoDateSchema,
  initialValue: amountSchema,
  steps: z.array(twrScenarioStepSchema).max(MAX_TWR_STEPS),
});

const calculatorSchema = z.enum([
  'modified-dietz',
  'portfolio-performance',
  'twr',
  'xirr',
]);

const sharedBaseSchema = z.strictObject({
  calculator: calculatorSchema,
  version: z.literal(CALCULATOR_SCENARIO_VERSION),
});

export const sharedScenarioPayloadSchema = z.discriminatedUnion('calculator', [
  sharedBaseSchema.extend({
    calculator: z.literal('modified-dietz'),
    input: periodScenarioInputSchema,
  }),
  sharedBaseSchema.extend({
    calculator: z.literal('portfolio-performance'),
    input: periodScenarioInputSchema,
  }),
  sharedBaseSchema.extend({
    calculator: z.literal('xirr'),
    input: xirrScenarioInputSchema,
  }),
  sharedBaseSchema.extend({
    calculator: z.literal('twr'),
    input: twrScenarioInputSchema,
  }),
]);

export const scenarioEnvelopeSchema = z.discriminatedUnion('calculator', [
  sharedBaseSchema.extend({
    calculator: z.literal('modified-dietz'),
    createdAt: z.string().datetime(),
    id: idSchema,
    input: periodScenarioInputSchema,
    name: z.string().trim().min(1).max(MAX_SCENARIO_NAME_LENGTH),
    updatedAt: z.string().datetime(),
  }),
  sharedBaseSchema.extend({
    calculator: z.literal('portfolio-performance'),
    createdAt: z.string().datetime(),
    id: idSchema,
    input: periodScenarioInputSchema,
    name: z.string().trim().min(1).max(MAX_SCENARIO_NAME_LENGTH),
    updatedAt: z.string().datetime(),
  }),
  sharedBaseSchema.extend({
    calculator: z.literal('xirr'),
    createdAt: z.string().datetime(),
    id: idSchema,
    input: xirrScenarioInputSchema,
    name: z.string().trim().min(1).max(MAX_SCENARIO_NAME_LENGTH),
    updatedAt: z.string().datetime(),
  }),
  sharedBaseSchema.extend({
    calculator: z.literal('twr'),
    createdAt: z.string().datetime(),
    id: idSchema,
    input: twrScenarioInputSchema,
    name: z.string().trim().min(1).max(MAX_SCENARIO_NAME_LENGTH),
    updatedAt: z.string().datetime(),
  }),
]);

export const scenarioEnvelopeListSchema = z.array(scenarioEnvelopeSchema);
