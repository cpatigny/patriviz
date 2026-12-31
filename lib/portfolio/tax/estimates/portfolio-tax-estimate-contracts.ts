/**
 * @fileoverview Public contracts returned by portfolio tax estimate helpers.
 */

import type {
  PortfolioAccountKind,
  PortfolioCorporateActionSummary,
  PortfolioPerAnnuityType,
  PortfolioPerContributionDeductibility,
  PortfolioPositionSummary,
  PortfolioTaxExitMode,
  PortfolioTaxLotSummary,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';

import type { PortfolioUnrealizedGainLossSummary } from '../../portfolio-performance';
import type { PortfolioTaxRuleSourceNote } from '../rules/portfolio-tax-rules';
import type { PortfolioTaxProfile } from './portfolio-tax-profile';

/**
 * User-facing reliability state for one after-tax estimate.
 */
export type TaxEstimateStatus =
  | 'estimated'
  | 'partial'
  | 'exempt'
  | 'not_estimable';

/**
 * Coarse confidence level used to avoid presenting weak estimates as certain.
 */
export type TaxEstimateConfidence = 'high' | 'medium' | 'low';

/**
 * Completeness of the fiscal data supporting a displayed estimate.
 */
export type TaxDataCompleteness = 'complete' | 'partial' | 'insufficient';

/**
 * Explicit tax scenario modeled by current informational estimates.
 */
export type TaxEstimateScenario = 'FULL_LIQUIDATION_TODAY';

/**
 * Canonical missing inputs explaining which user or account data limits an
 * estimate. Keep this list in sync with diagnostic labels and actions.
 */
export const TAX_ESTIMATE_MISSING_INPUTS = [
  'missing_cost_basis',
  'missing_fiscal_history_cost_basis',
  'missing_crypto_disposal_history',
  'missing_crypto_liquidation_basis',
  'missing_employee_savings_availability',
  'missing_exit_mode',
  'missing_life_insurance_premium_history',
  'missing_marginal_income_tax_rate',
  'missing_per_annuity_start_age',
  'missing_per_annuity_type',
  'missing_per_contribution_split',
  'missing_tax_profile',
] as const;

/**
 * Structured missing input explaining which data limits an estimate.
 */
export type TaxEstimateMissingInput =
  (typeof TAX_ESTIMATE_MISSING_INPUTS)[number];

/**
 * Structured reason explaining why an estimate cannot be produced.
 */
export type TaxEstimateNotEstimableReason =
  | 'insufficient_history'
  | 'requires_tax_profile'
  | 'unsupported_tax_case';

/**
 * User-facing fiscal explanation attached to an account tax estimate.
 */
export type PortfolioTaxExplanation = {
  description: string;
  title: string;
};

/**
 * Account input used to make a calculation method auditable in UI.
 */
export type PortfolioTaxCalculationInput = {
  amountCents: number | null;
  label: string;
};

/**
 * Human-readable tax-rule parameter used to make a calculation auditable in UI.
 */
export type PortfolioTaxCalculationRuleInput = {
  label: string;
  value: string;
};

/**
 * Cautious tax estimate for one account, expressed in internal cents.
 */
export type PortfolioAccountTaxEstimate = {
  accountId?: string | undefined;
  accountName?: string | undefined;
  afterTaxValueCents: number | null;
  calculationInputs?: PortfolioTaxCalculationInput[] | undefined;
  confidence: TaxEstimateConfidence;
  estimatedTaxCents: number | null;
  grossValueCents: number;
  missingInputs: TaxEstimateMissingInput[];
  notEstimableReason: TaxEstimateNotEstimableReason | null;
  ruleId: string | null;
  ruleLabel: string;
  scenario: TaxEstimateScenario;
  status: TaxEstimateStatus;
  taxExplanation: PortfolioTaxExplanation;
  taxableGainCents: number | null;
  warnings: string[];
};

/**
 * Portfolio-level estimate summary that keeps non-estimable gross values
 * separate from estimable after-tax values.
 */
export type PortfolioTaxEstimateSummary = {
  /** First instant when the cached estimate must be recalculated. */
  validUntil?: string | undefined;
  accountEstimates: PortfolioAccountTaxEstimate[];
  estimatedAfterTaxValueForEstimableAccountsCents: number;
  grossTotalValueCents: number;
  grossValueForNotEstimableAccountsCents: number;
  hasPartialOrNonEstimableAccounts: boolean;
};

/**
 * Cautious tax estimate for a displayed unrealized gain/loss amount.
 */
export type PortfolioUnrealizedGainTaxEstimate = {
  accountId?: string | undefined;
  accountName?: string | undefined;
  afterTaxGainCents: number | null;
  calculationInputs?: PortfolioTaxCalculationInput[] | undefined;
  confidence: TaxEstimateConfidence;
  estimatedTaxCents: number | null;
  grossGainCents: number;
  missingInputs: TaxEstimateMissingInput[];
  notEstimableReason: TaxEstimateNotEstimableReason | null;
  ruleId: string | null;
  ruleLabel: string;
  scenario: TaxEstimateScenario;
  status: TaxEstimateStatus;
  taxExplanation: PortfolioTaxExplanation;
  warnings: string[];
};

/**
 * Portfolio-level summary for unrealized gain/loss after-tax estimates.
 */
export type PortfolioUnrealizedGainTaxEstimateSummary = {
  accountEstimates: PortfolioUnrealizedGainTaxEstimate[];
  afterTaxGainForEstimableAccountsCents: number;
  grossGainForNotEstimableAccountsCents: number;
  grossGainTotalCents: number;
  hasPartialOrNonEstimableAccounts: boolean;
};

/**
 * Structured explanation of the inputs and rule metadata behind one displayed
 * tax estimate.
 */
export type PortfolioTaxCalculationMethod = {
  afterTaxAmountCents: number | null;
  calculationInputs: PortfolioTaxCalculationInput[];
  confidence: TaxEstimateConfidence;
  estimatedAt: Date | null;
  estimatedTaxCents: number | null;
  grossAmountCents: number;
  missingInputs: TaxEstimateMissingInput[];
  ruleInputs: PortfolioTaxCalculationRuleInput[];
  ruleSourceNotes: readonly PortfolioTaxRuleSourceNote[];
  taxDataCompleteness: TaxDataCompleteness;
  ruleEffectiveFrom: string | null;
  ruleEffectiveTo: string | null;
  ruleDisplayLabel: string;
  ruleId: string | null;
  ruleIsEffectiveOnEstimateDate: boolean | null;
  ruleLabel: string;
  scenario: TaxEstimateScenario;
  status: TaxEstimateStatus;
  taxableGainCents: number | null;
  warnings: string[];
};

/**
 * Account data required to tax the displayed unrealized gain/loss.
 */
export type PortfolioUnrealizedGainTaxEstimateInput = {
  accountId?: string | undefined;
  accountKind: PortfolioAccountKind;
  accountName?: string | undefined;
  corporateActions?: readonly PortfolioCorporateActionSummary[];
  estimatedAt?: Date | undefined;
  openedAt: Date;
  perContributionDeductibility?:
    | PortfolioPerContributionDeductibility
    | null
    | undefined;
  perDeductedContributionShareBps?: number | null | undefined;
  perAnnuityStartAge?: number | null | undefined;
  perAnnuityType?: PortfolioPerAnnuityType | null | undefined;
  taxLots?: readonly PortfolioTaxLotSummary[];
  taxProfile?: PortfolioTaxProfile | undefined;
  taxExitMode?: PortfolioTaxExitMode | null | undefined;
  unrealizedGainLoss: PortfolioUnrealizedGainLossSummary | null;
};

/**
 * Account data required by the pure tax engine.
 */
export type PortfolioAccountTaxEstimateInput = {
  accountId?: string | undefined;
  accountKind: PortfolioAccountKind;
  accountName?: string | undefined;
  corporateActions?: readonly PortfolioCorporateActionSummary[];
  estimatedAt?: Date | undefined;
  grossValue: string;
  openedAt: Date;
  perContributionDeductibility?:
    | PortfolioPerContributionDeductibility
    | null
    | undefined;
  perDeductedContributionShareBps?: number | null | undefined;
  perAnnuityStartAge?: number | null | undefined;
  perAnnuityType?: PortfolioPerAnnuityType | null | undefined;
  positions: readonly PortfolioPositionSummary[];
  taxLots?: readonly PortfolioTaxLotSummary[];
  taxExitMode?: PortfolioTaxExitMode | null | undefined;
  taxProfile?: PortfolioTaxProfile | undefined;
  transactions: readonly PortfolioTransactionSummary[];
  valuationSnapshots: readonly PortfolioValuationSnapshotSummary[];
};

export const TAX_ESTIMATE_SCENARIO: TaxEstimateScenario =
  'FULL_LIQUIDATION_TODAY';

export const TAX_ESTIMATE_HELP_TEXT =
  'Simulation indicative en cas de retrait total aujourd’hui.';
