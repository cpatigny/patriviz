/**
 * @fileoverview Runtime contracts for the PostgreSQL analytics JSON columns.
 * Old and malformed rows must go through the canonical-history fallback.
 */
import { z } from 'zod';
import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
} from '@/lib/constants/portfolio';
import {
  TAX_ESTIMATE_MISSING_INPUTS,
  TAX_ESTIMATE_SCENARIO,
} from './tax/estimates/portfolio-tax-estimate-contracts';

const money = z.string().regex(/^-?\d+(?:\.\d+)?$/);
const date = z.iso.datetime();
const point = { totalValue: money, valuedAt: date };
const coverage = z
  .object({
    expectedPositionIds: z.array(z.string()).optional(),
    isComplete: z.boolean(),
    totalPositionsCount: z.int().nonnegative(),
    valuedPositionsCount: z.int().nonnegative(),
  })
  .transform(({ expectedPositionIds, ...other }) =>
    expectedPositionIds ? { ...other, expectedPositionIds } : other,
  );
export const accountTimelinePointSchema = z.object({
  ...point,
  cashBalance: money,
  positionValueTotal: money,
  positions: z.array(
    z.object({
      portfolioPositionId: z.string(),
      positionLabel: z.string(),
      positionSymbol: z.string().nullable(),
      value: money,
    }),
  ),
  valuationCoverage: coverage,
});
export const profileTimelinePointSchema = z.object({
  ...point,
  accounts: z.array(
    z.object({
      accountId: z.string(),
      accountKind: z.enum(PORTFOLIO_ACCOUNT_KINDS),
      accountName: z.string(),
      balanceValueTotal: money,
      cashBalance: money,
      positionValueTotal: money,
      supportValueTotal: money,
      totalValue: money,
      valuationFamily: z.enum(['BALANCE', 'POSITION', 'SUPPORT']),
    }),
  ),
});
export const investmentTimelinePointSchema = z.object({
  ...point,
  investedValue: money,
});

const method = z.enum([
  'TWR_STRICT',
  'MODIFIED_DIETZ',
  'SIMPLE_APPROXIMATION',
  'NOT_COMPUTABLE',
]);
const annualPerformance = z.object({
  method,
  rows: z.array(
    z.object({
      endValue: money.nullable(),
      endValuedAt: date.nullable(),
      gainLossAmount: money.nullable(),
      label: z.string(),
      method,
      netCashContributionsAmount: money,
      performanceNeutralizedFlowsAmount: money,
      performanceRate: z.number().nullable(),
      startValue: money.nullable(),
      startValuedAt: date.nullable(),
      status: z.enum([
        'complete',
        'insufficient_performance_data',
        'missing_end_value',
        'missing_start_value',
      ]),
      usesCarriedEndValue: z.boolean(),
      usesCarriedStartValue: z.boolean(),
      year: z.int(),
    }),
  ),
});
const family = z.object({
  detail: z.string(),
  family: z.enum([
    'bonds',
    'cash',
    'crypto',
    'euroFunds',
    'etf',
    'funds',
    'other',
    'realEstate',
    'stocks',
  ]),
  label: z.string(),
  percentage: z.number(),
  totalValue: money,
});
const assetAllocation = z.object({
  families: z.array(family),
  hiddenSupportCount: z.int().nonnegative(),
  supports: z.array(
    family.extend({
      assetType: z.enum(PORTFOLIO_POSITION_ASSET_TYPES),
      detail: z.string().nullable(),
      id: z.string(),
      isin: z.string().nullable(),
      symbol: z.string().nullable(),
    }),
  ),
  totalSupportCount: z.int().nonnegative(),
  totalValue: money,
});

const estimate = z.object({
  accountId: z.string().optional(),
  accountName: z.string().optional(),
  calculationInputs: z
    .array(z.object({ amountCents: z.int().nullable(), label: z.string() }))
    .optional(),
  confidence: z.enum(['high', 'medium', 'low']),
  estimatedTaxCents: z.int().nullable(),
  missingInputs: z.array(z.enum(TAX_ESTIMATE_MISSING_INPUTS)),
  notEstimableReason: z
    .enum([
      'insufficient_history',
      'requires_tax_profile',
      'unsupported_tax_case',
    ])
    .nullable(),
  ruleId: z.string().nullable(),
  ruleLabel: z.string(),
  scenario: z.literal(TAX_ESTIMATE_SCENARIO),
  status: z.enum(['estimated', 'partial', 'exempt', 'not_estimable']),
  taxExplanation: z.object({ description: z.string(), title: z.string() }),
  warnings: z.array(z.string()),
});
const taxTrackingSummary = z.object({
  validUntil: date.optional(),
  accountEstimates: z.array(
    estimate.extend({
      afterTaxValueCents: z.int().nullable(),
      grossValueCents: z.int(),
      taxableGainCents: z.int().nullable(),
    }),
  ),
  estimatedAfterTaxValueForEstimableAccountsCents: z.int(),
  grossTotalValueCents: z.int(),
  grossValueForNotEstimableAccountsCents: z.int(),
  hasPartialOrNonEstimableAccounts: z.boolean(),
});
const unrealizedGainTaxTrackingSummary = z.object({
  accountEstimates: z.array(
    estimate.extend({
      afterTaxGainCents: z.int().nullable(),
      grossGainCents: z.int(),
    }),
  ),
  afterTaxGainForEstimableAccountsCents: z.int(),
  grossGainForNotEstimableAccountsCents: z.int(),
  grossGainTotalCents: z.int(),
  hasPartialOrNonEstimableAccounts: z.boolean(),
});
export const aggregateJsonSchema = z.object({
  annualPerformance: annualPerformance.nullable(),
  assetAllocation: assetAllocation.nullable(),
  taxTrackingSummary: taxTrackingSummary.nullable(),
  unrealizedGainTaxTrackingSummary: unrealizedGainTaxTrackingSummary.nullable(),
});
