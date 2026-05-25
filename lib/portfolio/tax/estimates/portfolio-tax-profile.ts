/**
 * @fileoverview Normalized tax profile contract for portfolio tax estimates.
 */

import {
  getTaxMarginalIncomeRateValue,
  type TaxMarginalIncomeRate,
} from '@/lib/auth/profile-tax-settings';

import { type CapitalLossCarryforwardBucket } from '../shared/portfolio-tax-carryforwards';
import {
  clampNonNegativeCents,
  moneyAmountToCents,
} from '../shared/portfolio-tax-money';

/**
 * Minimal tax household status used by estimates that depend on family
 * allowance thresholds.
 */
export type TaxHouseholdStatus = 'single' | 'couple';

/**
 * Minimal user tax profile available to the pure tax engine.
 */
export type PortfolioTaxProfile = {
  capitalIncomeTaxRegime: 'flat_tax';
  capitalLossCarryforwardBuckets: CapitalLossCarryforwardBucket[];
  capitalLossCarryforwardCents: number;
  capitalLossCarryforwardTaxYear: number | null;
  frenchTaxResident: true;
  householdStatus: TaxHouseholdStatus | null;
  marginalIncomeTaxRate: number | null;
};

export const DEFAULT_PORTFOLIO_TAX_PROFILE = {
  capitalIncomeTaxRegime: 'flat_tax',
  capitalLossCarryforwardBuckets: [],
  capitalLossCarryforwardCents: 0,
  capitalLossCarryforwardTaxYear: null,
  frenchTaxResident: true,
  householdStatus: null,
  marginalIncomeTaxRate: null,
} as const satisfies PortfolioTaxProfile;

/**
 * Builds the pure tax-engine profile from persisted profile settings.
 *
 * @param input Persisted tax settings for a profile, when available.
 * @returns Minimal tax profile used by portfolio tax estimates.
 */
export function createPortfolioTaxProfile(input?: {
  taxCapitalLossCarryforwardAmount?: string | null | undefined;
  taxCapitalLossCarryforwards?:
    | readonly {
        amount: string;
        taxYear: number | null;
      }[]
    | null
    | undefined;
  taxCapitalLossCarryforwardTaxYear?: number | null | undefined;
  taxHouseholdStatus?: 'COUPLE' | 'SINGLE' | null | undefined;
  taxMarginalIncomeRate?: TaxMarginalIncomeRate | null | undefined;
}): PortfolioTaxProfile {
  const marginalIncomeTaxRate = input?.taxMarginalIncomeRate
    ? getTaxMarginalIncomeRateValue(input.taxMarginalIncomeRate)
    : null;
  const capitalLossCarryforwardCents = input?.taxCapitalLossCarryforwardAmount
    ? clampNonNegativeCents(
        moneyAmountToCents(input.taxCapitalLossCarryforwardAmount),
      )
    : 0;

  return {
    ...DEFAULT_PORTFOLIO_TAX_PROFILE,
    capitalLossCarryforwardBuckets: createCapitalLossCarryforwardBuckets({
      capitalLossCarryforwardCents,
      taxCapitalLossCarryforwards: input?.taxCapitalLossCarryforwards,
      taxCapitalLossCarryforwardTaxYear:
        input?.taxCapitalLossCarryforwardTaxYear,
    }),
    capitalLossCarryforwardCents,
    capitalLossCarryforwardTaxYear:
      input?.taxCapitalLossCarryforwardTaxYear ?? null,
    householdStatus: getPortfolioTaxProfileHouseholdStatus(
      input?.taxHouseholdStatus,
    ),
    marginalIncomeTaxRate,
  };
}

function createCapitalLossCarryforwardBuckets(input: {
  capitalLossCarryforwardCents: number;
  taxCapitalLossCarryforwards?:
    | readonly {
        amount: string;
        taxYear: number | null;
      }[]
    | null
    | undefined;
  taxCapitalLossCarryforwardTaxYear?: number | null | undefined;
}): CapitalLossCarryforwardBucket[] {
  if (input.taxCapitalLossCarryforwards) {
    return input.taxCapitalLossCarryforwards.map((carryforward) => ({
      amountCents: clampNonNegativeCents(
        moneyAmountToCents(carryforward.amount),
      ),
      taxYear: carryforward.taxYear,
    }));
  }

  if (input.capitalLossCarryforwardCents <= 0) {
    return [];
  }

  return [
    {
      amountCents: input.capitalLossCarryforwardCents,
      taxYear: input.taxCapitalLossCarryforwardTaxYear ?? null,
    },
  ];
}

function getPortfolioTaxProfileHouseholdStatus(
  taxHouseholdStatus: 'COUPLE' | 'SINGLE' | null | undefined,
): TaxHouseholdStatus | null {
  if (taxHouseholdStatus === 'COUPLE') {
    return 'couple';
  }

  if (taxHouseholdStatus === 'SINGLE') {
    return 'single';
  }

  return null;
}
