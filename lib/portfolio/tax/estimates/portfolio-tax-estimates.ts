/**
 * @fileoverview Pure estimated after-tax portfolio value helpers.
 */

import {
  getTaxMarginalIncomeRateValue,
  type TaxMarginalIncomeRate,
} from '@/lib/auth/profile-tax-settings';
import {
  PORTFOLIO_ACCOUNT_KIND_LABELS,
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_PER_ANNUITY_TYPES,
  PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES,
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_TAX_LOT_KINDS,
  PORTFOLIO_TAX_LOT_PRODUCT_TYPES,
  PORTFOLIO_TAX_EXIT_MODES,
  PORTFOLIO_TRANSACTION_KINDS,
} from '@/lib/constants/portfolio';
import type {
  PortfolioAccountKind,
  PortfolioPerAnnuityType,
  PortfolioPerContributionDeductibility,
  PortfolioPositionSummary,
  PortfolioTaxExitMode,
  PortfolioTaxLotSummary,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';

import { type PortfolioUnrealizedGainLossSummary } from '../../portfolio-performance';
import {
  calculatePortfolioAccountPositionCostBasis,
  isCoherentValuedCostBasis,
  isHeldCostBasis,
} from './portfolio-cost-basis';
import {
  getPortfolioTaxRuleConfig,
  isPortfolioTaxRuleEffectiveOn,
  LIFE_INSURANCE_PREMIUM_REGIME_CUTOFF_DISPLAY,
  PORTFOLIO_TAX_RULES,
  type PortfolioTaxRuleConfig,
  type PortfolioTaxRuleSourceNote,
} from '../rules/portfolio-tax-rules';
import {
  applyTaxRate,
  centsToMoneyAmount,
  clampNonNegativeCents,
  clampPositiveTaxableGain,
  decimalProductToCents,
  moneyAmountToCents,
  subtractAlreadyPaidTax,
} from '../shared/portfolio-tax-money';
import {
  allocateCapitalLossCarryforwards,
  getUsableCapitalLossCarryforwardBuckets,
  isCapitalLossCarryforwardExpired,
  type CapitalLossCarryforwardBucket,
} from '../shared/portfolio-tax-carryforwards';
import { PERCENT_BASIS_POINTS } from '../shared/portfolio-tax-assumptions';
import { calculatePortfolioNetCashContributions } from '../../portfolio-transactions';
import {
  getFrenchCryptoDisposalMissingInputs,
  getNetFrenchCryptoDisposalProceedsCents,
  type FrenchCryptoDisposalMissingInput,
  type FrenchCryptoDisposalTaxableGainInput,
} from './crypto-tax-disposal';

const TAX_RATE_FORMATTER = new Intl.NumberFormat('fr-FR', {
  maximumFractionDigits: 1,
  minimumFractionDigits: 0,
  style: 'percent',
});
const TAX_ALLOWANCE_FORMATTER = new Intl.NumberFormat('fr-FR', {
  currency: 'EUR',
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
  style: 'currency',
});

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
 * Account data required to tax the displayed unrealized gain/loss.
 */
export type PortfolioUnrealizedGainTaxEstimateInput = {
  accountId?: string | undefined;
  accountKind: PortfolioAccountKind;
  accountName?: string | undefined;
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

type TaxOnGainEstimate = {
  afterTaxGainCents: number;
  confidence: TaxEstimateConfidence;
  estimatedTaxCents: number;
  missingInputs: TaxEstimateMissingInput[];
  notEstimableReason: null;
  ruleId: string | null;
  ruleLabel: string;
  status: Extract<TaxEstimateStatus, 'estimated' | 'partial'>;
  taxExplanation: PortfolioTaxExplanation;
  taxableGainCents: number;
  warnings: string[];
};

type TaxOnGainEstimateInput = {
  accountKind: PortfolioAccountKind;
  estimatedAt?: Date | undefined;
  lifeInsurancePremiumHistory?:
    | 'known_historical_premiums'
    | 'known_post_2017_premiums'
    | 'unknown_or_historical_premiums'
    | undefined;
  openedAt: Date;
  socialContributionsAlreadyPaidCents?: number | undefined;
  taxableGainCents: number;
  taxExitMode?: PortfolioTaxExitMode | null | undefined;
  taxProfile: PortfolioTaxProfile;
  warnings?: string[];
};

/**
 * Account data required by the pure tax engine.
 */
export type PortfolioAccountTaxEstimateInput = {
  accountId?: string | undefined;
  accountKind: PortfolioAccountKind;
  accountName?: string | undefined;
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

const TAX_ESTIMATE_SCENARIO: TaxEstimateScenario = 'FULL_LIQUIDATION_TODAY';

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

export const TAX_ESTIMATE_HELP_TEXT =
  'Simulation indicative en cas de retrait total aujourd’hui.';

const PEA_STANDARD_WARNING =
  'Hors cas particuliers de retrait anticipé et hors règles historiques fines de prélèvements sociaux.';
const ASSURANCE_VIE_STANDARD_WARNING =
  'Le taux exact des prélèvements sociaux peut dépendre de la nature du contrat et de la date d’acquisition des produits.';
const ASSURANCE_VIE_PREMIUM_HISTORY_WARNING =
  'Historique des versements assurance-vie incomplet pour cette estimation : le calcul conserve l’hypothèse simplifiée des versements postérieurs à 2017.';
const CTO_PARTIAL_WARNING =
  'Certaines positions ne disposent pas d’un prix de revient fiable.';
const CRYPTO_PARTIAL_WARNING =
  'La fiscalité crypto réelle dépend des cessions imposables et de l’historique complet du portefeuille.';
const HOUSING_SAVINGS_STANDARD_WARNING =
  'Les prélèvements sociaux peuvent avoir déjà été prélevés annuellement par l’établissement ; si cet historique n’est pas renseigné, l’impôt estimé peut être surestimé.';
const EMPLOYEE_SAVINGS_STANDARD_WARNING =
  'Estimation simplifiée : les taux historiques de prélèvements sociaux et le détail gestionnaire des revenus du plan ne sont pas détaillés.';
const PER_CAPITAL_EXIT_STANDARD_WARNING =
  'Estimation simplifiée : les gains mesurables du PER sont taxés séparément de la part correspondant aux versements. La précision dépend du traitement fiscal des versements et des compartiments réels du PER.';
const PER_DEDUCTED_CONTRIBUTIONS_MISSING_TMI_WARNING =
  'Estimation partielle : renseignez le taux marginal d’imposition estimé du foyer pour estimer la fiscalité de la part correspondant aux versements déduits.';
const PER_MIXED_CONTRIBUTIONS_WARNING =
  'Estimation partielle : la répartition entre versements déduits et non déduits n’est pas connue.';

const PER_ANNUITY_STANDARD_WARNING =
  'Estimation simplifiée : le montant de rente réel dépend des paramètres de rente viagère et peut différer de cette approximation.';

const ACCOUNT_TAX_EXPLANATIONS = {
  [PORTFOLIO_ACCOUNT_KINDS.pea]: {
    description: `Avant 5 ans, l’estimation applique une fiscalité de type PFU de ${formatTaxRate(PORTFOLIO_TAX_RULES.pfu2026CapitalIncome.totalFlatTaxRate)} sur les gains, dont ${formatTaxRate(PORTFOLIO_TAX_RULES.pfu2026CapitalIncome.incomeTaxRate)} d’impôt sur le revenu et ${formatTaxRate(PORTFOLIO_TAX_RULES.pfu2026CapitalIncome.socialContributionRate)} de prélèvements sociaux. Après 5 ans, les gains sont estimés exonérés d’impôt sur le revenu mais restent soumis aux prélèvements sociaux de ${formatTaxRate(PORTFOLIO_TAX_RULES.pfu2026CapitalIncome.socialContributionRate)}.`,
    title: 'PEA',
  },
  [PORTFOLIO_ACCOUNT_KINDS.peaPme]: {
    description: `Avant 5 ans, l’estimation applique une fiscalité de type PFU de ${formatTaxRate(PORTFOLIO_TAX_RULES.pfu2026CapitalIncome.totalFlatTaxRate)} sur les gains, dont ${formatTaxRate(PORTFOLIO_TAX_RULES.pfu2026CapitalIncome.incomeTaxRate)} d’impôt sur le revenu et ${formatTaxRate(PORTFOLIO_TAX_RULES.pfu2026CapitalIncome.socialContributionRate)} de prélèvements sociaux. Après 5 ans, les gains sont estimés exonérés d’impôt sur le revenu mais restent soumis aux prélèvements sociaux de ${formatTaxRate(PORTFOLIO_TAX_RULES.pfu2026CapitalIncome.socialContributionRate)}.`,
    title: 'PEA-PME',
  },
  [PORTFOLIO_ACCOUNT_KINDS.lifeInsurance]: {
    description: `Le calcul porte uniquement sur les gains estimés, pas sur le capital versé. Avant 8 ans, les gains sont taxés forfaitairement à ${formatTaxRate(PORTFOLIO_TAX_RULES.assuranceVieDefault2026Pre8Years.totalFlatTaxRate)}. Après 8 ans, l’impôt sur le revenu est estimé après abattement annuel de ${formatTaxAllowance(PORTFOLIO_TAX_RULES.assuranceVieDefault2026After8Years.allowanceCents?.single)} pour une personne seule ou ${formatTaxAllowance(PORTFOLIO_TAX_RULES.assuranceVieDefault2026After8Years.allowanceCents?.couple)} pour un couple soumis à imposition commune ; la part taxable restante est estimée à ${formatTaxRate(PORTFOLIO_TAX_RULES.assuranceVieDefault2026After8Years.incomeTaxRate)}. Les prélèvements sociaux de ${formatTaxRate(PORTFOLIO_TAX_RULES.assuranceVieDefault2026After8Years.socialContributionRate)} restent estimés sur les gains.`,
    title: 'Assurance-vie',
  },
  [PORTFOLIO_ACCOUNT_KINDS.brokerage]: {
    description: `L’estimation CTO applique la fiscalité forfaitaire de ${formatTaxRate(PORTFOLIO_TAX_RULES.pfu2026CapitalIncome.totalFlatTaxRate)} aux plus-values latentes seulement lorsque le prix de revient est exploitable.`,
    title: 'CTO',
  },
  [PORTFOLIO_ACCOUNT_KINDS.crypto]: {
    description: `L’estimation applique un taux forfaitaire de ${formatTaxRate(PORTFOLIO_TAX_RULES.pfu2026CapitalIncome.totalFlatTaxRate)} à la plus-value latente mesurable.`,
    title: 'Crypto',
  },
  [PORTFOLIO_ACCOUNT_KINDS.per]: {
    description: `En cas de sortie en capital, les gains mesurables du PER sont estimés taxés à ${formatTaxRate(PORTFOLIO_TAX_RULES.perCapitalGain2026.totalFlatTaxRate)}. Pour les versements déduits, la part correspondant au capital est estimée avec le taux marginal d’imposition renseigné dans le foyer fiscal. Pour les versements non déduits, cette part est estimée non imposable. En sortie en rente viagère, l’estimation utilise le taux marginal d’imposition et l’âge au premier versement renseignés, avec une assiette différente selon que les versements ont été déduits ou non.`,
    title: 'PER',
  },
  [PORTFOLIO_ACCOUNT_KINDS.pee]: {
    description: `En cas de déblocage en capital, les sommes retirées sont estimées exonérées d’impôt sur le revenu. La part correspondant aux revenus et plus-values du plan est estimée soumise aux prélèvements sociaux de ${formatTaxRate(PORTFOLIO_TAX_RULES.employeeSavingsCapitalGain2026.socialContributionRate)}.`,
    title: 'PEE',
  },
  [PORTFOLIO_ACCOUNT_KINDS.perco]: {
    description: `En cas de sortie en capital, la part correspondant aux gains réalisés dans le PERCO est estimée exonérée d’impôt sur le revenu et soumise aux prélèvements sociaux de ${formatTaxRate(PORTFOLIO_TAX_RULES.employeeSavingsCapitalGain2026.socialContributionRate)}. La sortie en rente reste non estimée.`,
    title: 'PERCO / PERECO',
  },
  [PORTFOLIO_ACCOUNT_KINDS.livretA]: {
    description:
      'Les intérêts du Livret A sont estimés exonérés d’impôt sur le revenu et de prélèvements sociaux.',
    title: 'Livret A',
  },
  [PORTFOLIO_ACCOUNT_KINDS.ldds]: {
    description:
      'Les intérêts du LDDS sont estimés exonérés d’impôt sur le revenu et de prélèvements sociaux.',
    title: 'LDDS',
  },
  [PORTFOLIO_ACCOUNT_KINDS.lep]: {
    description:
      'Les intérêts du LEP sont estimés exonérés d’impôt sur le revenu et de prélèvements sociaux.',
    title: 'LEP',
  },
  [PORTFOLIO_ACCOUNT_KINDS.pel]: {
    description: `Le calcul estime la fiscalité des intérêts selon la date d’ouverture du plan. Pour un PEL ouvert avant 2018, l’impôt sur le revenu est estimé à 0 % pendant les 12 premières années ; après 12 ans, ou pour un PEL ouvert depuis 2018, les intérêts sont estimés imposables à ${formatTaxRate(PORTFOLIO_TAX_RULES.housingSavingsTaxable2026.incomeTaxRate)} d’impôt sur le revenu et ${formatTaxRate(PORTFOLIO_TAX_RULES.housingSavingsTaxable2026.socialContributionRate)} de prélèvements sociaux.`,
    title: 'PEL',
  },
  [PORTFOLIO_ACCOUNT_KINDS.cel]: {
    description: `Le calcul estime la fiscalité des intérêts selon la date d’ouverture du compte. Pour un CEL ouvert avant 2018, l’impôt sur le revenu est estimé à 0 %. Pour un CEL ouvert depuis 2018, les intérêts sont estimés imposables à ${formatTaxRate(PORTFOLIO_TAX_RULES.housingSavingsTaxable2026.incomeTaxRate)} d’impôt sur le revenu et ${formatTaxRate(PORTFOLIO_TAX_RULES.housingSavingsTaxable2026.socialContributionRate)} de prélèvements sociaux.`,
    title: 'CEL',
  },
  [PORTFOLIO_ACCOUNT_KINDS.termDeposit]: {
    description: `L’estimation applique la fiscalité forfaitaire de ${formatTaxRate(PORTFOLIO_TAX_RULES.pfu2026CapitalIncome.totalFlatTaxRate)} aux gains mesurables du compte à terme.`,
    title: 'Compte à terme',
  },
  [PORTFOLIO_ACCOUNT_KINDS.bankSavingsOther]: {
    description: `L’estimation applique la fiscalité forfaitaire de ${formatTaxRate(PORTFOLIO_TAX_RULES.pfu2026CapitalIncome.totalFlatTaxRate)} aux gains mesurables de cette épargne bancaire.`,
    title: 'Autre épargne bancaire',
  },
} as const satisfies Record<PortfolioAccountKind, PortfolioTaxExplanation>;

/**
 * Calculates one account's estimated value after taxes for a full liquidation
 * today scenario.
 *
 * @param input Account value, history, and metadata used for the estimate.
 * @returns A cautious account tax estimate with confidence and warnings.
 */
export function calculatePortfolioAccountTaxEstimate(
  input: PortfolioAccountTaxEstimateInput,
): PortfolioAccountTaxEstimate {
  const grossValueCents = moneyAmountToCents(input.grossValue);
  const taxProfile = input.taxProfile ?? DEFAULT_PORTFOLIO_TAX_PROFILE;

  if (grossValueCents <= 0) {
    return createZeroTaxEstimate({
      accountId: input.accountId,
      confidence: 'high',
      grossValueCents,
      accountKind: input.accountKind,
      accountName: input.accountName,
      ruleLabel: 'Aucune fiscalité estimée en l’absence de gain positif',
      status: 'estimated',
    });
  }

  if (isTaxExemptSavingsAccount(input.accountKind)) {
    return createZeroTaxEstimate({
      accountId: input.accountId,
      confidence: 'high',
      grossValueCents,
      accountKind: input.accountKind,
      accountName: input.accountName,
      ruleLabel: 'Épargne réglementée exonérée',
      status: 'exempt',
    });
  }

  if (isEmployeeSavingsAccount(input.accountKind)) {
    return calculateEmployeeSavingsTaxEstimate(input, grossValueCents);
  }

  if (input.accountKind === PORTFOLIO_ACCOUNT_KINDS.per) {
    return calculatePerTaxEstimate(input, grossValueCents, taxProfile);
  }

  if (isPeaTaxAccount(input.accountKind)) {
    return calculatePeaTaxEstimate(input, grossValueCents, taxProfile);
  }

  if (input.accountKind === PORTFOLIO_ACCOUNT_KINDS.lifeInsurance) {
    return calculateLifeInsuranceTaxEstimate(
      input,
      grossValueCents,
      taxProfile,
    );
  }

  if (isHousingSavingsAccount(input.accountKind)) {
    return calculateHousingSavingsTaxEstimate(input, grossValueCents);
  }

  if (input.accountKind === PORTFOLIO_ACCOUNT_KINDS.brokerage) {
    return calculateInvestmentCostBasisTaxEstimate({
      input,
      grossValueCents,
      partialWarning: CTO_PARTIAL_WARNING,
      partialMissingInputs: ['missing_cost_basis'],
      partialRuleLabel:
        'CTO : estimation partielle faute de prix de revient complet',
      statusWhenMeasurable: 'estimated',
    });
  }

  if (input.accountKind === PORTFOLIO_ACCOUNT_KINDS.crypto) {
    const cryptoFiscalHistory = summarizeCryptoFiscalHistory(
      input.taxLots ?? [],
    );

    return calculateInvestmentCostBasisTaxEstimate({
      input,
      grossValueCents,
      partialWarning: CRYPTO_PARTIAL_WARNING,
      partialMissingInputs: getCryptoPartialMissingInputs(cryptoFiscalHistory),
      partialRuleLabel: 'Crypto : estimation simplifiée',
      statusWhenMeasurable: 'partial',
    });
  }

  return calculateGenericSavingsTaxEstimate(input, grossValueCents, taxProfile);
}

/**
 * Aggregates account estimates without hiding gross values for accounts whose
 * tax cannot be estimated.
 *
 * @param accountEstimates Account estimates to summarize.
 * @returns Portfolio-level after-tax estimate summary.
 */
export function calculatePortfolioTaxEstimate(
  accountEstimates: readonly PortfolioAccountTaxEstimate[],
): PortfolioTaxEstimateSummary {
  return accountEstimates.reduce<PortfolioTaxEstimateSummary>(
    (summary, estimate) => {
      summary.accountEstimates.push(estimate);
      summary.grossTotalValueCents += estimate.grossValueCents;

      if (estimate.afterTaxValueCents === null) {
        summary.grossValueForNotEstimableAccountsCents +=
          estimate.grossValueCents;
      } else {
        summary.estimatedAfterTaxValueForEstimableAccountsCents +=
          estimate.afterTaxValueCents;
      }

      if (
        estimate.status === 'partial' ||
        estimate.status === 'not_estimable'
      ) {
        summary.hasPartialOrNonEstimableAccounts = true;
      }

      return summary;
    },
    {
      accountEstimates: [],
      estimatedAfterTaxValueForEstimableAccountsCents: 0,
      grossTotalValueCents: 0,
      grossValueForNotEstimableAccountsCents: 0,
      hasPartialOrNonEstimableAccounts: false,
    },
  );
}

/**
 * Calculates the after-tax estimate for one displayed unrealized gain/loss.
 *
 * @param input Account kind, opening date, and unrealized gain/loss summary.
 * @returns Tax estimate based on the same gross gain displayed by the card.
 */
export function calculatePortfolioUnrealizedGainTaxEstimate(
  input: PortfolioUnrealizedGainTaxEstimateInput,
): PortfolioUnrealizedGainTaxEstimate {
  const grossGainCents = moneyAmountToCents(
    input.unrealizedGainLoss?.amount ?? '0.00',
  );

  if (grossGainCents <= 0) {
    return createUnrealizedGainTaxEstimate({
      accountId: input.accountId,
      accountKind: input.accountKind,
      accountName: input.accountName,
      confidence: 'high',
      estimatedTaxCents: 0,
      grossGainCents,
      calculationInputs: getUnrealizedGainCalculationInputs(
        input.unrealizedGainLoss,
      ),
      missingInputs: [],
      ruleId: null,
      ruleLabel:
        'Aucune fiscalité estimée en l’absence de plus-value latente positive',
      status: 'estimated',
      warnings: [],
    });
  }

  if (!input.unrealizedGainLoss) {
    return createNotEstimableUnrealizedGainEstimate(
      input.accountId,
      input.accountKind,
      input.accountName,
      grossGainCents,
    );
  }

  if (isEmployeeSavingsAccount(input.accountKind)) {
    return calculateEmployeeSavingsUnrealizedGainTaxEstimate(
      input,
      grossGainCents,
    );
  }

  if (input.accountKind === PORTFOLIO_ACCOUNT_KINDS.per) {
    return calculatePerUnrealizedGainTaxEstimate(input, grossGainCents);
  }

  if (isPeaTaxAccount(input.accountKind)) {
    return calculatePeaUnrealizedGainTaxEstimate(input, grossGainCents);
  }

  if (input.accountKind === PORTFOLIO_ACCOUNT_KINDS.lifeInsurance) {
    return calculateLifeInsuranceUnrealizedGainTaxEstimate(
      input,
      grossGainCents,
    );
  }

  if (input.accountKind === PORTFOLIO_ACCOUNT_KINDS.brokerage) {
    return calculateBrokerageUnrealizedGainTaxEstimate(input, grossGainCents);
  }

  if (input.accountKind === PORTFOLIO_ACCOUNT_KINDS.crypto) {
    return calculateCryptoUnrealizedGainTaxEstimate(input, grossGainCents);
  }

  if (isHousingSavingsAccount(input.accountKind)) {
    return calculateHousingSavingsUnrealizedGainTaxEstimate(
      input,
      grossGainCents,
    );
  }

  return calculateGenericUnrealizedGainTaxEstimate(input, grossGainCents);
}

/**
 * Aggregates unrealized gain/loss tax estimates for dashboard display.
 *
 * @param accountEstimates Account-level unrealized gain tax estimates.
 * @returns Portfolio-level after-tax latent gain summary.
 */
export function calculatePortfolioUnrealizedGainTaxEstimateSummary(
  accountEstimates: readonly PortfolioUnrealizedGainTaxEstimate[],
): PortfolioUnrealizedGainTaxEstimateSummary {
  return accountEstimates.reduce<PortfolioUnrealizedGainTaxEstimateSummary>(
    (summary, estimate) => {
      summary.accountEstimates.push(estimate);
      summary.grossGainTotalCents += estimate.grossGainCents;

      if (estimate.afterTaxGainCents === null) {
        summary.grossGainForNotEstimableAccountsCents +=
          estimate.grossGainCents;
      } else {
        summary.afterTaxGainForEstimableAccountsCents +=
          estimate.afterTaxGainCents;
      }

      if (
        estimate.status === 'partial' ||
        estimate.status === 'not_estimable'
      ) {
        summary.hasPartialOrNonEstimableAccounts = true;
      }

      return summary;
    },
    {
      accountEstimates: [],
      afterTaxGainForEstimableAccountsCents: 0,
      grossGainForNotEstimableAccountsCents: 0,
      grossGainTotalCents: 0,
      hasPartialOrNonEstimableAccounts: false,
    },
  );
}

export { centsToMoneyAmount };

/**
 * Builds the calculation-method payload for an account value estimate.
 *
 * @param estimate Account after-tax estimate returned by the tax engine.
 * @returns Structured method details for UI/debug display.
 */
export function createPortfolioAccountTaxCalculationMethod(
  estimate: PortfolioAccountTaxEstimate,
  options: { estimatedAt?: Date | undefined } = {},
): PortfolioTaxCalculationMethod {
  return createTaxCalculationMethod({
    afterTaxAmountCents: estimate.afterTaxValueCents,
    calculationInputs: estimate.calculationInputs ?? [],
    confidence: estimate.confidence,
    estimatedTaxCents: estimate.estimatedTaxCents,
    grossAmountCents: estimate.grossValueCents,
    missingInputs: estimate.missingInputs,
    ruleId: estimate.ruleId,
    ruleLabel: estimate.ruleLabel,
    estimatedAt: options.estimatedAt,
    scenario: estimate.scenario,
    status: estimate.status,
    taxableGainCents: estimate.taxableGainCents,
    warnings: estimate.warnings,
  });
}

/**
 * Builds the calculation-method payload for an unrealized-gain tax estimate.
 *
 * @param estimate Unrealized-gain after-tax estimate returned by the tax
 * engine.
 * @returns Structured method details for UI/debug display.
 */
export function createPortfolioUnrealizedGainTaxCalculationMethod(
  estimate: PortfolioUnrealizedGainTaxEstimate,
  options: { estimatedAt?: Date | undefined } = {},
): PortfolioTaxCalculationMethod {
  return createTaxCalculationMethod({
    afterTaxAmountCents: estimate.afterTaxGainCents,
    calculationInputs: estimate.calculationInputs ?? [],
    confidence: estimate.confidence,
    estimatedTaxCents: estimate.estimatedTaxCents,
    grossAmountCents: estimate.grossGainCents,
    missingInputs: estimate.missingInputs,
    ruleId: estimate.ruleId,
    ruleLabel: estimate.ruleLabel,
    estimatedAt: options.estimatedAt,
    scenario: estimate.scenario,
    status: estimate.status,
    taxableGainCents: estimate.grossGainCents > 0 ? estimate.grossGainCents : 0,
    warnings: estimate.warnings,
  });
}

function createTaxCalculationMethod({
  afterTaxAmountCents,
  calculationInputs,
  confidence,
  estimatedTaxCents,
  grossAmountCents,
  missingInputs,
  ruleId,
  ruleLabel,
  estimatedAt,
  scenario,
  status,
  taxableGainCents,
  warnings,
}: {
  afterTaxAmountCents: number | null;
  calculationInputs: PortfolioTaxCalculationInput[];
  confidence: TaxEstimateConfidence;
  estimatedTaxCents: number | null;
  grossAmountCents: number;
  missingInputs: TaxEstimateMissingInput[];
  ruleId: string | null;
  ruleLabel: string;
  estimatedAt?: Date | undefined;
  scenario: TaxEstimateScenario;
  status: TaxEstimateStatus;
  taxableGainCents: number | null;
  warnings: string[];
}): PortfolioTaxCalculationMethod {
  const rule = getPortfolioTaxRuleConfig(ruleId);

  return {
    afterTaxAmountCents,
    calculationInputs,
    confidence,
    estimatedAt: estimatedAt ?? null,
    estimatedTaxCents,
    grossAmountCents,
    missingInputs,
    ruleInputs: rule ? getTaxRuleCalculationInputs(rule) : [],
    ruleSourceNotes: rule?.sourceNotes ?? [],
    ruleEffectiveFrom: rule?.effectiveFrom ?? null,
    ruleEffectiveTo: rule?.effectiveTo ?? null,
    ruleDisplayLabel: rule?.label ?? ruleLabel,
    ruleId,
    ruleIsEffectiveOnEstimateDate: getRuleIsEffectiveOnEstimateDate({
      estimatedAt,
      rule,
    }),
    ruleLabel,
    scenario,
    status,
    taxDataCompleteness: getPortfolioTaxDataCompleteness({
      afterTaxAmountCents,
      missingInputs,
      status,
    }),
    taxableGainCents,
    warnings,
  };
}

function addBrokerageCapitalLossCarryforwardCalculationInput(
  calculationInputs: PortfolioTaxCalculationInput[],
  accountKind: PortfolioAccountKind,
  estimatedAt: Date | undefined,
  taxProfile: PortfolioTaxProfile | undefined,
) {
  if (
    accountKind !== PORTFOLIO_ACCOUNT_KINDS.brokerage ||
    !taxProfile ||
    getCapitalLossCarryforwardBuckets(taxProfile).length === 0
  ) {
    return calculationInputs;
  }

  return [
    ...calculationInputs,
    ...getCapitalLossCarryforwardBuckets(taxProfile).map((bucket) => ({
      amountCents: bucket.amountCents,
      label: getCapitalLossCarryforwardCalculationInputLabel(
        bucket,
        estimatedAt,
      ),
    })),
  ];
}

function getCapitalLossCarryforwardCalculationInputLabel(
  bucket: CapitalLossCarryforwardBucket,
  estimatedAt: Date | undefined,
) {
  if (
    isCapitalLossCarryforwardExpired({
      estimatedAt,
      taxYear: bucket.taxYear,
    })
  ) {
    return `Moins-values mobilières reportables ${bucket.taxYear} ignorées`;
  }

  if (bucket.taxYear) {
    return `Moins-values mobilières reportables ${bucket.taxYear}`;
  }

  return 'Moins-values mobilières reportables renseignées';
}

function getRuleIsEffectiveOnEstimateDate({
  estimatedAt,
  rule,
}: {
  estimatedAt: Date | undefined;
  rule: PortfolioTaxRuleConfig | null;
}): boolean | null {
  if (!rule || !estimatedAt) {
    return null;
  }

  return isPortfolioTaxRuleEffectiveOn(rule, estimatedAt);
}

/**
 * Classifies whether an estimate is backed by complete, partial, or insufficient
 * fiscal data.
 *
 * @param input Estimate amount, status, and missing inputs.
 * @returns Fiscal data completeness state for audit displays.
 */
export function getPortfolioTaxDataCompleteness({
  afterTaxAmountCents,
  missingInputs,
  status,
}: {
  afterTaxAmountCents: number | null;
  missingInputs: readonly TaxEstimateMissingInput[];
  status: TaxEstimateStatus;
}): TaxDataCompleteness {
  if (status === 'not_estimable' || afterTaxAmountCents === null) {
    return 'insufficient';
  }

  if (status === 'partial' || missingInputs.length > 0) {
    return 'partial';
  }

  return 'complete';
}

function getTaxRuleCalculationInputs(
  rule: PortfolioTaxRuleConfig,
): PortfolioTaxCalculationRuleInput[] {
  return [
    createRateRuleInput('Taux forfaitaire total', rule.totalFlatTaxRate),
    createRateRuleInput('Impôt sur le revenu', rule.incomeTaxRate),
    createRateRuleInput('Prélèvements sociaux', rule.socialContributionRate),
    createAllowanceRuleInput(
      'Abattement personne seule',
      rule.allowanceCents?.single,
    ),
    createAllowanceRuleInput('Abattement couple', rule.allowanceCents?.couple),
  ].filter(
    (input): input is PortfolioTaxCalculationRuleInput => input !== null,
  );
}

function createRateRuleInput(label: string, rate: number | undefined) {
  if (typeof rate !== 'number') {
    return null;
  }

  return {
    label,
    value: formatTaxRate(rate),
  };
}

function createAllowanceRuleInput(
  label: string,
  allowanceCents: number | undefined,
) {
  if (typeof allowanceCents !== 'number') {
    return null;
  }

  return {
    label,
    value: formatTaxAllowance(allowanceCents),
  };
}

function calculatePeaTaxEstimate(
  input: PortfolioAccountTaxEstimateInput,
  grossValueCents: number,
  taxProfile: PortfolioTaxProfile,
): PortfolioAccountTaxEstimate {
  const contributionBasisCents = calculatePortfolioTaxContributionBasisCents(
    input.transactions,
  );
  const taxableGainCents = clampPositiveTaxableGain(
    grossValueCents - contributionBasisCents,
  );
  const taxOnGain = calculateTaxOnGainEstimate({
    accountKind: input.accountKind,
    estimatedAt: input.estimatedAt,
    openedAt: input.openedAt,
    taxProfile,
    taxableGainCents,
  });

  return {
    afterTaxValueCents: grossValueCents - taxOnGain.estimatedTaxCents,
    accountId: input.accountId,
    accountName: input.accountName,
    calculationInputs: [
      {
        amountCents: contributionBasisCents,
        label: 'Versements nets retenus',
      },
    ],
    confidence: taxOnGain.confidence,
    estimatedTaxCents: taxOnGain.estimatedTaxCents,
    grossValueCents,
    missingInputs: taxOnGain.missingInputs,
    notEstimableReason: taxOnGain.notEstimableReason,
    ruleId: taxOnGain.ruleId,
    ruleLabel: taxOnGain.ruleLabel,
    scenario: TAX_ESTIMATE_SCENARIO,
    status: taxOnGain.status,
    taxExplanation: taxOnGain.taxExplanation,
    taxableGainCents: taxOnGain.taxableGainCents,
    warnings: taxOnGain.warnings,
  };
}

function calculateLifeInsuranceTaxEstimate(
  input: PortfolioAccountTaxEstimateInput,
  grossValueCents: number,
  taxProfile: PortfolioTaxProfile,
): PortfolioAccountTaxEstimate {
  const taxLotProducts = calculateLifeInsuranceTaxLotProducts(
    input.taxLots ?? [],
    {
      estimatedAt: input.estimatedAt,
      openedAt: input.openedAt,
    },
  );
  const contributionBasisCents = calculatePortfolioTaxContributionBasisCents(
    input.transactions,
  );
  const taxableGainCents =
    taxLotProducts.status === 'available'
      ? taxLotProducts.taxableProductCents
      : clampPositiveTaxableGain(grossValueCents - contributionBasisCents);
  const taxOnGain = calculateTaxOnGainEstimate({
    accountKind: input.accountKind,
    estimatedAt: input.estimatedAt,
    lifeInsurancePremiumHistory:
      taxLotProducts.status === 'available'
        ? taxLotProducts.premiumHistory
        : getLifeInsurancePremiumHistoryStatus(input.transactions),
    openedAt: input.openedAt,
    socialContributionsAlreadyPaidCents:
      taxLotProducts.status === 'available'
        ? taxLotProducts.socialContributionsPaidCents
        : 0,
    taxProfile,
    taxableGainCents,
    warnings:
      taxLotProducts.status === 'available' ? taxLotProducts.warnings : [],
  });

  return {
    afterTaxValueCents: grossValueCents - taxOnGain.estimatedTaxCents,
    accountId: input.accountId,
    accountName: input.accountName,
    calculationInputs:
      taxLotProducts.status === 'available'
        ? taxLotProducts.calculationInputs
        : [
            {
              amountCents: contributionBasisCents,
              label: 'Versements nets retenus',
            },
          ],
    confidence: taxOnGain.confidence,
    estimatedTaxCents: taxOnGain.estimatedTaxCents,
    grossValueCents,
    missingInputs: taxOnGain.missingInputs,
    notEstimableReason: taxOnGain.notEstimableReason,
    ruleId: taxOnGain.ruleId,
    ruleLabel: taxOnGain.ruleLabel,
    scenario: TAX_ESTIMATE_SCENARIO,
    status: taxOnGain.status,
    taxExplanation: taxOnGain.taxExplanation,
    taxableGainCents: taxOnGain.taxableGainCents,
    warnings: taxOnGain.warnings,
  };
}

type LifeInsuranceTaxLotProducts =
  | {
      calculationInputs: PortfolioTaxCalculationInput[];
      premiumHistory: NonNullable<
        TaxOnGainEstimateInput['lifeInsurancePremiumHistory']
      >;
      socialContributionsPaidCents: number;
      status: 'available';
      taxableProductCents: number;
      warnings: string[];
    }
  | {
      status: 'unavailable';
    };

export type LifeInsuranceFiscalHistorySummary = {
  hasHistoricalPremiums: boolean;
  hasUnknownProductNature: boolean;
  post2017PremiumCents: number;
  pre2017PremiumCents: number;
  productCentsByNature: {
    euroFund: number;
    otherOrUnknown: number;
    unitLinked: number;
  };
  productCentsByRegime: {
    post2017: number;
    pre2017: number;
    unknown: number;
  };
  socialContributionsPaidCents: number;
  taxableProductCents: number;
};

export type PerFiscalHistorySummary = {
  deductedContributionCents: number;
  employerContributionCents: number;
  nonDeductedContributionCents: number;
  totalContributionCents: number;
};

export type EmployeeSavingsFiscalHistorySummary = {
  availablePaymentCents: number;
  lockedPaymentCents: number;
  productCents: number;
  totalPaymentCents: number;
  unknownAvailabilityPaymentCents: number;
};

export type CryptoFiscalHistorySummary = {
  acquisitionCents: number;
  completeDisposalCount: number;
  conversionCount: number;
  disposalAllocatedCostBasisCents: number;
  disposalCount: number;
  disposalTaxableGainCents: number;
  hasTaxableEvents: boolean;
  incompleteDisposalCount: number;
};

export type FrenchCryptoDisposalTaxableGainResult =
  | {
      status: 'complete';
      taxableGainCents: number;
      taxablePortfolioCostShareCents: number;
    }
  | {
      missingInputs: readonly FrenchCryptoDisposalMissingInput[];
      status: 'incomplete';
    };

function calculateLifeInsuranceTaxLotProducts(
  taxLots: readonly PortfolioTaxLotSummary[],
  input: {
    estimatedAt?: Date | undefined;
    openedAt: Date;
  },
): LifeInsuranceTaxLotProducts {
  const history = summarizeLifeInsuranceFiscalHistory(taxLots);

  if (history.taxableProductCents === 0) {
    return { status: 'unavailable' };
  }

  return {
    calculationInputs: getLifeInsuranceCalculationInputs(history),
    premiumHistory: getLifeInsurancePremiumHistoryStatusFromSummary(history),
    socialContributionsPaidCents: history.socialContributionsPaidCents,
    status: 'available',
    taxableProductCents: history.taxableProductCents,
    warnings: getLifeInsuranceTaxLotWarnings(history, {
      isMature: isAccountAtLeastYears(input.openedAt, 8, input.estimatedAt),
    }),
  };
}

function getLifeInsuranceCalculationInputs(
  history: LifeInsuranceFiscalHistorySummary,
): PortfolioTaxCalculationInput[] {
  return [
    {
      amountCents: history.pre2017PremiumCents,
      label: `Primes avant ${LIFE_INSURANCE_PREMIUM_REGIME_CUTOFF_DISPLAY}`,
    },
    {
      amountCents: history.post2017PremiumCents,
      label: `Primes depuis le ${LIFE_INSURANCE_PREMIUM_REGIME_CUTOFF_DISPLAY}`,
    },
    {
      amountCents: history.taxableProductCents,
      label: 'Produits taxables retenus',
    },
    {
      amountCents: history.socialContributionsPaidCents,
      label: 'Prélèvements sociaux déjà payés',
    },
  ].filter((input) => input.amountCents !== 0);
}

export function summarizeLifeInsuranceFiscalHistory(
  taxLots: readonly PortfolioTaxLotSummary[],
): LifeInsuranceFiscalHistorySummary {
  return taxLots.reduce<LifeInsuranceFiscalHistorySummary>(
    (summary, taxLot) => {
      if (taxLot.kind === PORTFOLIO_TAX_LOT_KINDS.lifeInsurancePre2017Premium) {
        summary.pre2017PremiumCents += moneyAmountToCents(
          taxLot.amount ?? '0.00',
        );
        summary.hasHistoricalPremiums = true;
      }

      if (
        taxLot.kind === PORTFOLIO_TAX_LOT_KINDS.lifeInsurancePost2017Premium
      ) {
        summary.post2017PremiumCents += moneyAmountToCents(
          taxLot.amount ?? '0.00',
        );
      }

      if (taxLot.kind === PORTFOLIO_TAX_LOT_KINDS.lifeInsuranceProduct) {
        const productCents = moneyAmountToCents(
          taxLot.taxableProductAmount ?? taxLot.amount ?? '0.00',
        );
        summary.taxableProductCents += productCents;
        addLifeInsuranceProductRegime(summary, taxLot, productCents);
        addLifeInsuranceProductNature(summary, taxLot, productCents);
      }

      if (
        taxLot.kind ===
        PORTFOLIO_TAX_LOT_KINDS.lifeInsuranceSocialContributionsPaid
      ) {
        summary.socialContributionsPaidCents += moneyAmountToCents(
          taxLot.socialContributionsPaidAmount ?? '0.00',
        );
        if (
          !taxLot.productType ||
          taxLot.productType === PORTFOLIO_TAX_LOT_PRODUCT_TYPES.other
        ) {
          summary.hasUnknownProductNature = true;
        }
      }

      return summary;
    },
    {
      hasHistoricalPremiums: false,
      hasUnknownProductNature: false,
      post2017PremiumCents: 0,
      pre2017PremiumCents: 0,
      productCentsByNature: {
        euroFund: 0,
        otherOrUnknown: 0,
        unitLinked: 0,
      },
      productCentsByRegime: {
        post2017: 0,
        pre2017: 0,
        unknown: 0,
      },
      socialContributionsPaidCents: 0,
      taxableProductCents: 0,
    },
  );
}

function getLifeInsurancePremiumHistoryStatusFromSummary(
  history: LifeInsuranceFiscalHistorySummary,
): NonNullable<TaxOnGainEstimateInput['lifeInsurancePremiumHistory']> {
  if (
    history.post2017PremiumCents > 0 &&
    history.pre2017PremiumCents === 0 &&
    history.productCentsByRegime.pre2017 === 0 &&
    history.productCentsByRegime.unknown === 0
  ) {
    return 'known_post_2017_premiums';
  }

  if (
    history.pre2017PremiumCents > 0 ||
    history.productCentsByRegime.pre2017 > 0
  ) {
    return 'known_historical_premiums';
  }

  return 'unknown_or_historical_premiums';
}

function addLifeInsuranceProductRegime(
  summary: LifeInsuranceFiscalHistorySummary,
  taxLot: PortfolioTaxLotSummary,
  productCents: number,
) {
  if (taxLot.taxRegime === 'LIFE_INSURANCE_POST_2017') {
    summary.productCentsByRegime.post2017 += productCents;
    return;
  }

  if (taxLot.taxRegime === 'LIFE_INSURANCE_PRE_2017') {
    summary.productCentsByRegime.pre2017 += productCents;
    summary.hasHistoricalPremiums = true;
    return;
  }

  summary.productCentsByRegime.unknown += productCents;
}

function addLifeInsuranceProductNature(
  summary: LifeInsuranceFiscalHistorySummary,
  taxLot: PortfolioTaxLotSummary,
  productCents: number,
) {
  if (taxLot.productType === PORTFOLIO_TAX_LOT_PRODUCT_TYPES.euroFund) {
    summary.productCentsByNature.euroFund += productCents;
    return;
  }

  if (taxLot.productType === PORTFOLIO_TAX_LOT_PRODUCT_TYPES.unitLinked) {
    summary.productCentsByNature.unitLinked += productCents;
    return;
  }

  summary.productCentsByNature.otherOrUnknown += productCents;
  summary.hasUnknownProductNature = true;
}

function getLifeInsuranceTaxLotWarnings(
  history: LifeInsuranceFiscalHistorySummary,
  input: { isMature: boolean },
) {
  const warnings: string[] = [];

  if (
    history.productCentsByRegime.unknown > 0 ||
    getLifeInsurancePremiumHistoryStatusFromSummary(history) ===
      'unknown_or_historical_premiums'
  ) {
    warnings.push(
      'Certains produits assurance-vie n’ont pas de régime fiscal identifié : le calcul reste partiel.',
    );
  }

  if (history.hasHistoricalPremiums && !input.isMature) {
    warnings.push(
      'L’historique contient des primes ou produits soumis à un régime ancien avant 8 ans : ce cas reste partiel.',
    );
  }

  if (history.hasUnknownProductNature) {
    warnings.push(
      'La nature de certains produits assurance-vie n’est pas précisée : le calcul ne distingue pas encore finement fonds euros et unités de compte.',
    );
  }

  return warnings;
}

function calculateInvestmentCostBasisTaxEstimate({
  grossValueCents,
  input,
  partialMissingInputs,
  partialRuleLabel,
  partialWarning,
  statusWhenMeasurable,
}: {
  grossValueCents: number;
  input: PortfolioAccountTaxEstimateInput;
  partialMissingInputs: TaxEstimateMissingInput[];
  partialRuleLabel: string;
  partialWarning: string;
  statusWhenMeasurable: Extract<TaxEstimateStatus, 'estimated' | 'partial'>;
}): PortfolioAccountTaxEstimate {
  const taxLotGain = calculatePositionTaxLotGainCents({
    accountKind: input.accountKind,
    estimatedAt: input.estimatedAt,
    positions: input.positions,
    taxLots: input.taxLots ?? [],
    valuationSnapshots: input.valuationSnapshots,
  });

  if (taxLotGain.status === 'complete') {
    return createInvestmentMeasurableTaxEstimate({
      calculationInputs: createInvestmentCalculationInputs(taxLotGain),
      grossValueCents,
      input,
      partialMissingInputs,
      partialWarning,
      statusWhenMeasurable,
      taxableGainCents: clampPositiveTaxableGain(taxLotGain.gainCents),
      measurableMissingInputs: [],
      warnings: createInvestmentTaxLotCostBasisWarnings(input, taxLotGain),
    });
  }

  if ((input.taxLots ?? []).length > 0) {
    return createIncompleteInvestmentCostBasisEstimate({
      grossValueCents,
      input,
      partialMissingInputs,
      partialRuleLabel,
      partialWarning,
    });
  }

  const transactionCostBasisGain = calculateTransactionCostBasisGainCents({
    accountKind: input.accountKind,
    estimatedAt: input.estimatedAt,
    positions: input.positions,
    transactions: input.transactions,
    valuationSnapshots: input.valuationSnapshots,
  });

  if (transactionCostBasisGain.status === 'incomplete') {
    return createIncompleteInvestmentCostBasisEstimate({
      grossValueCents,
      input,
      partialMissingInputs,
      partialRuleLabel,
      partialWarning,
    });
  }

  return createInvestmentMeasurableTaxEstimate({
    calculationInputs: createInvestmentCalculationInputs(
      transactionCostBasisGain,
    ),
    grossValueCents,
    input,
    partialMissingInputs,
    partialWarning,
    statusWhenMeasurable,
    taxableGainCents: clampPositiveTaxableGain(
      transactionCostBasisGain.gainCents,
    ),
    measurableMissingInputs: partialMissingInputs,
    warnings: ['Prix de revient calculé depuis l’historique des opérations.'],
  });
}

function createInvestmentTaxLotCostBasisWarnings(
  input: PortfolioAccountTaxEstimateInput,
  taxLotGain: Extract<TaxLotGainResult, { status: 'complete' }>,
) {
  const hasCapitalLossCarryforward =
    (input.taxProfile?.capitalLossCarryforwardCents ?? 0) > 0;

  return [
    taxLotGain.usedFifoCostBasis
      ? 'Prix de revient CTO calculé en FIFO depuis l’historique fiscal disponible.'
      : 'Prix de revient issu de l’historique fiscal disponible.',
    hasBrokerageDisposalTaxLots(input)
      ? getBrokerageDisposalTaxLotWarning(hasCapitalLossCarryforward)
      : null,
  ].filter((warning): warning is string => warning !== null);
}

function getBrokerageDisposalTaxLotWarning(
  hasCapitalLossCarryforward: boolean,
) {
  if (hasCapitalLossCarryforward) {
    return 'Les cessions CTO déjà renseignées ajustent le PRU restant ; les moins-values reportables renseignées dans le profil réduisent l’assiette taxable estimée.';
  }

  return 'Les cessions CTO déjà renseignées ajustent le PRU restant ; les moins-values reportables hors compte ne sont pas prises en compte.';
}

function hasBrokerageDisposalTaxLots(input: PortfolioAccountTaxEstimateInput) {
  return (
    input.accountKind === PORTFOLIO_ACCOUNT_KINDS.brokerage &&
    (input.taxLots ?? []).some(
      (taxLot) => taxLot.kind === PORTFOLIO_TAX_LOT_KINDS.securityDisposal,
    )
  );
}

function createIncompleteInvestmentCostBasisEstimate({
  grossValueCents,
  input,
  partialMissingInputs,
  partialRuleLabel,
  partialWarning,
}: {
  grossValueCents: number;
  input: PortfolioAccountTaxEstimateInput;
  partialMissingInputs: TaxEstimateMissingInput[];
  partialRuleLabel: string;
  partialWarning: string;
}): PortfolioAccountTaxEstimate {
  return {
    afterTaxValueCents: null,
    accountId: input.accountId,
    accountName: input.accountName,
    confidence: 'low',
    estimatedTaxCents: null,
    grossValueCents,
    missingInputs:
      input.accountKind === PORTFOLIO_ACCOUNT_KINDS.brokerage &&
      (input.taxLots ?? []).length > 0
        ? ['missing_fiscal_history_cost_basis']
        : partialMissingInputs,
    notEstimableReason: 'insufficient_history',
    ruleId: PORTFOLIO_TAX_RULES.pfu2026CapitalIncome.id,
    ruleLabel: partialRuleLabel,
    scenario: TAX_ESTIMATE_SCENARIO,
    status: 'partial',
    taxExplanation: getAccountTaxExplanation(input.accountKind),
    taxableGainCents: null,
    warnings: [partialWarning],
  };
}

function createInvestmentMeasurableTaxEstimate({
  calculationInputs,
  grossValueCents,
  input,
  measurableMissingInputs,
  partialMissingInputs,
  partialWarning,
  statusWhenMeasurable,
  taxableGainCents,
  warnings = [],
}: {
  calculationInputs: PortfolioTaxCalculationInput[];
  grossValueCents: number;
  input: PortfolioAccountTaxEstimateInput;
  measurableMissingInputs?: TaxEstimateMissingInput[];
  partialMissingInputs: TaxEstimateMissingInput[];
  partialWarning: string;
  statusWhenMeasurable: Extract<TaxEstimateStatus, 'estimated' | 'partial'>;
  taxableGainCents: number;
  warnings?: string[];
}): PortfolioAccountTaxEstimate {
  const taxOnGain = calculateTaxOnGainEstimate({
    accountKind: input.accountKind,
    estimatedAt: input.estimatedAt,
    openedAt: input.openedAt,
    taxProfile: input.taxProfile ?? DEFAULT_PORTFOLIO_TAX_PROFILE,
    taxableGainCents,
    warnings:
      input.accountKind === PORTFOLIO_ACCOUNT_KINDS.crypto
        ? [partialWarning, ...warnings]
        : warnings,
  });
  const taxOnGainMissingInputs =
    measurableMissingInputs?.length === 0
      ? taxOnGain.missingInputs.filter(
          (missingInput) => missingInput !== 'missing_crypto_disposal_history',
        )
      : taxOnGain.missingInputs;

  return {
    afterTaxValueCents: grossValueCents - taxOnGain.estimatedTaxCents,
    accountId: input.accountId,
    accountName: input.accountName,
    calculationInputs: addBrokerageCapitalLossCarryforwardCalculationInput(
      calculationInputs,
      input.accountKind,
      input.estimatedAt,
      input.taxProfile,
    ),
    confidence:
      statusWhenMeasurable === 'partial' ? 'low' : taxOnGain.confidence,
    estimatedTaxCents: taxOnGain.estimatedTaxCents,
    grossValueCents,
    missingInputs:
      statusWhenMeasurable === 'partial'
        ? mergeMissingInputs(
            taxOnGainMissingInputs,
            measurableMissingInputs ?? partialMissingInputs,
          )
        : taxOnGainMissingInputs,
    notEstimableReason: taxOnGain.notEstimableReason,
    ruleId: taxOnGain.ruleId,
    ruleLabel: taxOnGain.ruleLabel,
    scenario: TAX_ESTIMATE_SCENARIO,
    status:
      statusWhenMeasurable === 'partial' ||
      hasCapitalLossCarryforwardWarning(taxOnGain.warnings)
        ? 'partial'
        : 'estimated',
    taxExplanation: taxOnGain.taxExplanation,
    taxableGainCents: taxOnGain.taxableGainCents,
    warnings: taxOnGain.warnings,
  };
}

function hasCapitalLossCarryforwardWarning(warnings: readonly string[]) {
  return warnings.some((warning) =>
    warning.includes('Moins-values mobilières reportables'),
  );
}

type TaxLotGainResult =
  | {
      costBasisCents: number;
      gainCents: number;
      currentValueCents: number;
      status: 'complete';
      usedFifoCostBasis: boolean;
    }
  | {
      status: 'incomplete';
    };

function calculatePositionTaxLotGainCents({
  accountKind,
  estimatedAt,
  positions,
  taxLots,
  valuationSnapshots,
}: {
  accountKind: PortfolioAccountKind;
  estimatedAt?: Date | undefined;
  positions: readonly PortfolioPositionSummary[];
  taxLots: readonly PortfolioTaxLotSummary[];
  valuationSnapshots: readonly PortfolioValuationSnapshotSummary[];
}): TaxLotGainResult {
  if (taxLots.length === 0 || positions.length === 0) {
    return { status: 'incomplete' };
  }

  const latestValuations = getLatestValuationCentsByPositionId(
    valuationSnapshots,
    estimatedAt,
  );
  const valuedPositionIds = positions
    .map((position) => position.id)
    .filter((positionId) => (latestValuations.get(positionId) ?? 0) > 0);

  if (valuedPositionIds.length === 0) {
    return { status: 'incomplete' };
  }

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.crypto) {
    return calculateCryptoTaxLotLiquidationGainCents({
      currentValueByPositionId: latestValuations,
      taxLots,
      valuedPositionIds,
    });
  }

  const costBasis = buildPositionTaxLotCostBasis({
    accountKind,
    estimatedAt,
    taxLots,
  });

  if (
    costBasis.hasIncompleteIncomingTransfer ||
    costBasis.hasIncompleteDisposal ||
    costBasis.hasIncoherentCostBasis
  ) {
    return { status: 'incomplete' };
  }

  let currentValueCents = 0;
  let costBasisCents = 0;

  for (const positionId of valuedPositionIds) {
    if (!hasCompleteCostBasisForPosition(positionId, costBasis)) {
      return { status: 'incomplete' };
    }

    currentValueCents += latestValuations.get(positionId) ?? 0;
    costBasisCents += costBasis.byPositionId.get(positionId) ?? 0;
  }

  return {
    costBasisCents,
    gainCents: currentValueCents - costBasisCents,
    currentValueCents,
    status: 'complete',
    usedFifoCostBasis: costBasis.usedFifoCostBasis,
  };
}

function calculateTransactionCostBasisGainCents({
  accountKind,
  estimatedAt,
  positions,
  transactions,
  valuationSnapshots,
}: {
  accountKind: PortfolioAccountKind;
  estimatedAt?: Date | undefined;
  positions: readonly PortfolioPositionSummary[];
  transactions: readonly PortfolioTransactionSummary[];
  valuationSnapshots: readonly PortfolioValuationSnapshotSummary[];
}): TaxLotGainResult {
  if (positions.length === 0 || transactions.length === 0) {
    return { status: 'incomplete' };
  }

  const latestValuations = getLatestValuationCentsByPositionId(
    valuationSnapshots,
    estimatedAt,
  );
  const valuedInvestablePositions = positions.filter(
    (position) =>
      position.assetType !== PORTFOLIO_POSITION_ASSET_TYPES.cash &&
      (latestValuations.get(position.id) ?? 0) > 0,
  );

  if (valuedInvestablePositions.length === 0) {
    return { status: 'incomplete' };
  }

  const costBasisByPositionId = calculatePortfolioAccountPositionCostBasis(
    accountKind,
    positions,
    transactions.filter((transaction) =>
      isDateOnOrBefore(transaction.executedAt, estimatedAt),
    ),
  );
  let currentValueCents = 0;
  let costBasisCents = 0;

  for (const position of valuedInvestablePositions) {
    const latestValueCents = latestValuations.get(position.id) ?? 0;
    const costBasis = costBasisByPositionId.get(position.id);

    if (
      !costBasis ||
      !isHeldCostBasis(costBasis) ||
      !isCoherentValuedCostBasis(costBasis, latestValueCents)
    ) {
      return { status: 'incomplete' };
    }

    currentValueCents += latestValueCents;
    costBasisCents += costBasis.costBasisCents;
  }

  return {
    costBasisCents,
    gainCents: currentValueCents - costBasisCents,
    currentValueCents,
    status: 'complete',
    usedFifoCostBasis: false,
  };
}

function createInvestmentCalculationInputs(
  gain: Extract<TaxLotGainResult, { status: 'complete' }>,
): PortfolioTaxCalculationInput[] {
  return [
    {
      amountCents: gain.currentValueCents,
      label: 'Valeur des positions retenue',
    },
    {
      amountCents: gain.costBasisCents,
      label: 'Prix de revient retenu',
    },
  ];
}

type SecurityTaxLotCostBasis = {
  byPositionId: Map<string, number>;
  fifoLotsByPositionId: Map<string, SecurityTaxLotFifoLot[]>;
  hasIncompleteDisposal: boolean;
  hasIncompleteIncomingTransfer: boolean;
  hasIncoherentCostBasis: boolean;
  positionIds: Set<string>;
  usedFifoCostBasis: boolean;
};

type SecurityTaxLotFifoLot = {
  remainingCostBasisCents: number;
  remainingQuantity: bigint;
};

function buildPositionTaxLotCostBasis({
  accountKind,
  estimatedAt,
  taxLots,
}: {
  accountKind: PortfolioAccountKind;
  estimatedAt?: Date | undefined;
  taxLots: readonly PortfolioTaxLotSummary[];
}): SecurityTaxLotCostBasis {
  const costBasis: SecurityTaxLotCostBasis = {
    byPositionId: new Map<string, number>(),
    fifoLotsByPositionId: new Map<string, SecurityTaxLotFifoLot[]>(),
    hasIncompleteDisposal: false,
    hasIncompleteIncomingTransfer: false,
    hasIncoherentCostBasis: false,
    positionIds: new Set<string>(),
    usedFifoCostBasis: false,
  };

  for (const taxLot of [...taxLots].sort(compareTaxLotsByDate)) {
    addPositionTaxLotCostBasis({
      accountKind,
      costBasis,
      estimatedAt,
      taxLot,
    });
  }

  return costBasis;
}

function addPositionTaxLotCostBasis({
  accountKind,
  costBasis,
  estimatedAt,
  taxLot,
}: {
  accountKind: PortfolioAccountKind;
  costBasis: SecurityTaxLotCostBasis;
  estimatedAt?: Date | undefined;
  taxLot: PortfolioTaxLotSummary;
}) {
  const positionId = taxLot.portfolioPositionId;

  if (!positionId) {
    return;
  }

  if (isCostBasisDisposalTaxLotKind(accountKind, taxLot.kind)) {
    subtractPositionTaxLotDisposalCostBasis({
      costBasis,
      estimatedAt,
      positionId,
      taxLot,
    });
    return;
  }

  if (!isActiveCostBasisTaxLot({ accountKind, estimatedAt, taxLot })) {
    return;
  }

  costBasis.positionIds.add(positionId);

  const taxLotCostBasisCents = getTaxLotCostBasisCents({
    allowAmountFallback: taxLot.kind !== 'TRANSFER_IN',
    taxLot,
  });

  if (taxLot.kind === 'TRANSFER_IN' && taxLotCostBasisCents === null) {
    costBasis.hasIncompleteIncomingTransfer = true;
    return;
  }

  if (taxLotCostBasisCents === null) {
    return;
  }

  const feeInclusiveCostBasisCents =
    taxLotCostBasisCents + moneyAmountToCents(taxLot.feeAmount ?? '0.00');

  costBasis.byPositionId.set(
    positionId,
    (costBasis.byPositionId.get(positionId) ?? 0) + feeInclusiveCostBasisCents,
  );
  addPositionTaxLotFifoCostBasis({
    costBasis,
    costBasisCents: feeInclusiveCostBasisCents,
    positionId,
    taxLot,
  });
}

function subtractPositionTaxLotDisposalCostBasis({
  costBasis,
  estimatedAt,
  positionId,
  taxLot,
}: {
  costBasis: SecurityTaxLotCostBasis;
  estimatedAt?: Date | undefined;
  positionId: string;
  taxLot: PortfolioTaxLotSummary;
}) {
  if (taxLot.acquiredAt && !isDateOnOrBefore(taxLot.acquiredAt, estimatedAt)) {
    return;
  }

  costBasis.positionIds.add(positionId);

  const taxLotCostBasisCents =
    getTaxLotCostBasisCents({
      allowAmountFallback: false,
      taxLot,
    }) ?? consumePositionTaxLotFifoCostBasis({ costBasis, positionId, taxLot });

  if (taxLotCostBasisCents === null) {
    costBasis.hasIncompleteDisposal = true;
    return;
  }

  const nextCostBasisCents =
    (costBasis.byPositionId.get(positionId) ?? 0) - taxLotCostBasisCents;

  if (nextCostBasisCents < 0) {
    costBasis.hasIncoherentCostBasis = true;
    return;
  }

  costBasis.byPositionId.set(positionId, nextCostBasisCents);
}

function addPositionTaxLotFifoCostBasis({
  costBasis,
  costBasisCents,
  positionId,
  taxLot,
}: {
  costBasis: SecurityTaxLotCostBasis;
  costBasisCents: number;
  positionId: string;
  taxLot: PortfolioTaxLotSummary;
}) {
  if (!taxLot.quantity) {
    return;
  }

  const quantity = scaledDecimalToBigInt(taxLot.quantity, 8);

  if (quantity <= BigInt(0)) {
    return;
  }

  const existingLots = costBasis.fifoLotsByPositionId.get(positionId) ?? [];

  costBasis.fifoLotsByPositionId.set(positionId, [
    ...existingLots,
    {
      remainingCostBasisCents: costBasisCents,
      remainingQuantity: quantity,
    },
  ]);
}

function consumePositionTaxLotFifoCostBasis({
  costBasis,
  positionId,
  taxLot,
}: {
  costBasis: SecurityTaxLotCostBasis;
  positionId: string;
  taxLot: PortfolioTaxLotSummary;
}) {
  if (!taxLot.quantity) {
    return null;
  }

  const lots = costBasis.fifoLotsByPositionId.get(positionId);

  if (!lots || lots.length === 0) {
    return null;
  }

  let quantityToConsume = scaledDecimalToBigInt(taxLot.quantity, 8);
  let consumedCostBasisCents = 0;

  if (quantityToConsume <= BigInt(0)) {
    return null;
  }

  for (const lot of lots) {
    if (quantityToConsume === BigInt(0)) {
      break;
    }

    if (lot.remainingQuantity <= BigInt(0)) {
      continue;
    }

    const consumedQuantity =
      quantityToConsume > lot.remainingQuantity
        ? lot.remainingQuantity
        : quantityToConsume;
    const consumedLotCostBasisCents =
      consumedQuantity === lot.remainingQuantity
        ? lot.remainingCostBasisCents
        : Number(
            (BigInt(lot.remainingCostBasisCents) * consumedQuantity) /
              lot.remainingQuantity,
          );

    lot.remainingQuantity -= consumedQuantity;
    lot.remainingCostBasisCents -= consumedLotCostBasisCents;
    quantityToConsume -= consumedQuantity;
    consumedCostBasisCents += consumedLotCostBasisCents;
  }

  if (quantityToConsume > BigInt(0)) {
    costBasis.hasIncoherentCostBasis = true;
    return null;
  }

  costBasis.usedFifoCostBasis = true;

  return consumedCostBasisCents;
}

function getTaxLotCostBasisCents({
  allowAmountFallback,
  taxLot,
}: {
  allowAmountFallback: boolean;
  taxLot: PortfolioTaxLotSummary;
}) {
  if (taxLot.costBasisAmount) {
    return moneyAmountToCents(taxLot.costBasisAmount);
  }

  if (taxLot.quantity && taxLot.unitPrice) {
    return decimalProductToCents(taxLot.quantity, taxLot.unitPrice);
  }

  return allowAmountFallback && taxLot.amount
    ? moneyAmountToCents(taxLot.amount)
    : null;
}

function scaledDecimalToBigInt(value: string, scale: number) {
  const [integerPart = '0', decimalPart = ''] = value.split('.');
  const normalizedDecimalPart = decimalPart.padEnd(scale, '0').slice(0, scale);

  return (
    BigInt(integerPart) * BigInt(10) ** BigInt(scale) +
    BigInt(normalizedDecimalPart || '0')
  );
}

function compareTaxLotsByDate(
  left: PortfolioTaxLotSummary,
  right: PortfolioTaxLotSummary,
) {
  return (
    left.acquiredAt.getTime() - right.acquiredAt.getTime() ||
    left.createdAt.getTime() - right.createdAt.getTime() ||
    left.id.localeCompare(right.id)
  );
}

function isActiveCostBasisTaxLot({
  accountKind,
  estimatedAt,
  taxLot,
}: {
  accountKind: PortfolioAccountKind;
  estimatedAt?: Date | undefined;
  taxLot: PortfolioTaxLotSummary;
}) {
  if (
    !taxLot.portfolioPositionId ||
    !isCostBasisTaxLotKind(accountKind, taxLot.kind)
  ) {
    return false;
  }

  return (
    isDateOnOrBefore(taxLot.acquiredAt, estimatedAt) &&
    (!taxLot.disposedAt || !isDateOnOrBefore(taxLot.disposedAt, estimatedAt))
  );
}

function hasCompleteCostBasisForPosition(
  positionId: string,
  costBasis: SecurityTaxLotCostBasis,
) {
  return (
    costBasis.positionIds.has(positionId) &&
    costBasis.byPositionId.has(positionId)
  );
}

export function summarizeCryptoFiscalHistory(
  taxLots: readonly PortfolioTaxLotSummary[],
): CryptoFiscalHistorySummary {
  return taxLots.reduce<CryptoFiscalHistorySummary>(
    (summary, taxLot) => {
      if (taxLot.kind === PORTFOLIO_TAX_LOT_KINDS.cryptoAcquisition) {
        summary.acquisitionCents +=
          moneyAmountToCents(
            taxLot.costBasisAmount ?? taxLot.amount ?? '0.00',
          ) + moneyAmountToCents(taxLot.feeAmount ?? '0.00');
      }

      if (taxLot.kind === PORTFOLIO_TAX_LOT_KINDS.cryptoConversion) {
        summary.conversionCount += 1;
      }

      if (taxLot.kind === PORTFOLIO_TAX_LOT_KINDS.cryptoDisposal) {
        summary.disposalCount += 1;

        const disposalGain = calculateFrenchCryptoDisposalTaxableGain(
          getFrenchCryptoDisposalInputFromTaxLot(taxLot),
        );

        if (disposalGain.status === 'complete') {
          summary.completeDisposalCount += 1;
          summary.disposalAllocatedCostBasisCents +=
            disposalGain.taxablePortfolioCostShareCents;
          summary.disposalTaxableGainCents += disposalGain.taxableGainCents;
        } else {
          summary.incompleteDisposalCount += 1;
        }
      }

      summary.hasTaxableEvents = summary.disposalCount > 0;

      return summary;
    },
    {
      acquisitionCents: 0,
      completeDisposalCount: 0,
      conversionCount: 0,
      disposalAllocatedCostBasisCents: 0,
      disposalCount: 0,
      disposalTaxableGainCents: 0,
      hasTaxableEvents: false,
      incompleteDisposalCount: 0,
    },
  );
}

function calculateCryptoTaxLotLiquidationGainCents({
  currentValueByPositionId,
  taxLots,
  valuedPositionIds,
}: {
  currentValueByPositionId: Map<string, number>;
  taxLots: readonly PortfolioTaxLotSummary[];
  valuedPositionIds: readonly string[];
}): TaxLotGainResult {
  const cryptoFiscalHistory = summarizeCryptoFiscalHistory(taxLots);

  if (cryptoFiscalHistory.incompleteDisposalCount > 0) {
    return { status: 'incomplete' };
  }

  let currentValueCents = 0;

  for (const positionId of valuedPositionIds) {
    currentValueCents += currentValueByPositionId.get(positionId) ?? 0;
  }

  const remainingCostBasisCents =
    cryptoFiscalHistory.acquisitionCents -
    cryptoFiscalHistory.disposalAllocatedCostBasisCents;

  if (
    cryptoFiscalHistory.acquisitionCents <= 0 ||
    remainingCostBasisCents < 0
  ) {
    return { status: 'incomplete' };
  }

  return {
    costBasisCents: remainingCostBasisCents,
    gainCents: currentValueCents - remainingCostBasisCents,
    currentValueCents,
    status: 'complete',
    usedFifoCostBasis: false,
  };
}

function getFrenchCryptoDisposalInputFromTaxLot(
  taxLot: PortfolioTaxLotSummary,
): FrenchCryptoDisposalTaxableGainInput {
  return {
    disposalFeeCents: moneyAmountToCents(taxLot.feeAmount ?? '0.00'),
    disposalProceedsCents: moneyAmountToCents(taxLot.amount ?? '0.00'),
    globalAcquisitionCostCents: getOptionalMoneyMetadataCents(
      taxLot.metadata?.cryptoDisposal?.globalAcquisitionCostAmount,
    ),
    globalPortfolioValueBeforeDisposalCents: getOptionalMoneyMetadataCents(
      taxLot.metadata?.cryptoDisposal?.globalPortfolioValueBeforeDisposalAmount,
    ),
  };
}

function getOptionalMoneyMetadataCents(value: unknown) {
  return typeof value === 'string' ? moneyAmountToCents(value) : -1;
}

/**
 * Calculates the French taxable gain for one crypto disposal from explicit
 * portfolio-level inputs. The formula is intentionally isolated because the
 * app does not yet persist the full global portfolio value at each taxable
 * disposal.
 *
 * @param input Disposal proceeds, global acquisition cost, global portfolio
 * value before disposal, and optional disposal fee, all in cents.
 * @returns A complete taxable gain or the missing/invalid inputs.
 */
export function calculateFrenchCryptoDisposalTaxableGain(
  input: FrenchCryptoDisposalTaxableGainInput,
): FrenchCryptoDisposalTaxableGainResult {
  const missingInputs = getFrenchCryptoDisposalMissingInputs(input);

  if (missingInputs.length > 0) {
    return { missingInputs, status: 'incomplete' };
  }

  const netDisposalProceedsCents =
    getNetFrenchCryptoDisposalProceedsCents(input);
  const taxablePortfolioCostShareCents = Math.round(
    (input.globalAcquisitionCostCents * netDisposalProceedsCents) /
      input.globalPortfolioValueBeforeDisposalCents,
  );

  return {
    status: 'complete',
    taxableGainCents: netDisposalProceedsCents - taxablePortfolioCostShareCents,
    taxablePortfolioCostShareCents,
  };
}

function isCostBasisTaxLotKind(
  accountKind: PortfolioAccountKind,
  kind: PortfolioTaxLotSummary['kind'],
) {
  if (kind === 'TRANSFER_IN') {
    return true;
  }

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.crypto) {
    return kind === 'CRYPTO_ACQUISITION';
  }

  return kind === 'SECURITY_ACQUISITION';
}

function isCostBasisDisposalTaxLotKind(
  accountKind: PortfolioAccountKind,
  kind: PortfolioTaxLotSummary['kind'],
) {
  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.crypto) {
    return false;
  }

  return kind === 'SECURITY_DISPOSAL';
}

function getLatestValuationCentsByPositionId(
  valuationSnapshots: readonly PortfolioValuationSnapshotSummary[],
  estimatedAt?: Date | undefined,
) {
  const sortedSnapshots = [...valuationSnapshots]
    .filter(
      (snapshot) =>
        !estimatedAt || isDateOnOrBefore(snapshot.valuedAt, estimatedAt),
    )
    .sort((a, b) => b.valuedAt.getTime() - a.valuedAt.getTime());
  const valuations = new Map<string, number>();

  for (const snapshot of sortedSnapshots) {
    if (!valuations.has(snapshot.portfolioPositionId)) {
      valuations.set(
        snapshot.portfolioPositionId,
        moneyAmountToCents(snapshot.value),
      );
    }
  }

  return valuations;
}

function calculateGenericSavingsTaxEstimate(
  input: PortfolioAccountTaxEstimateInput,
  grossValueCents: number,
  taxProfile: PortfolioTaxProfile,
): PortfolioAccountTaxEstimate {
  const contributionBasisCents = calculatePortfolioTaxContributionBasisCents(
    input.transactions,
  );
  const taxableGainCents = clampPositiveTaxableGain(
    grossValueCents - contributionBasisCents,
  );
  const taxOnGain = calculateTaxOnGainEstimate({
    accountKind: input.accountKind,
    estimatedAt: input.estimatedAt,
    openedAt: input.openedAt,
    taxProfile,
    taxableGainCents,
    warnings:
      taxableGainCents > 0
        ? []
        : [
            'Estimation limitée : aucun gain positif mesurable depuis les flux saisis.',
          ],
  });

  return {
    afterTaxValueCents: grossValueCents - taxOnGain.estimatedTaxCents,
    accountId: input.accountId,
    accountName: input.accountName,
    calculationInputs: [
      {
        amountCents: contributionBasisCents,
        label: 'Versements nets retenus',
      },
    ],
    confidence: 'low',
    estimatedTaxCents: taxOnGain.estimatedTaxCents,
    grossValueCents,
    missingInputs: taxOnGain.missingInputs,
    notEstimableReason: taxOnGain.notEstimableReason,
    ruleId: taxOnGain.ruleId,
    ruleLabel: taxOnGain.ruleLabel,
    scenario: TAX_ESTIMATE_SCENARIO,
    status: taxableGainCents > 0 ? 'estimated' : 'partial',
    taxExplanation: taxOnGain.taxExplanation,
    taxableGainCents: taxOnGain.taxableGainCents,
    warnings: taxOnGain.warnings,
  };
}

function calculateHousingSavingsTaxEstimate(
  input: PortfolioAccountTaxEstimateInput,
  grossValueCents: number,
): PortfolioAccountTaxEstimate {
  const contributionBasisCents = calculatePortfolioTaxContributionBasisCents(
    input.transactions,
  );
  const taxableGainCents = clampPositiveTaxableGain(
    grossValueCents - contributionBasisCents,
  );
  const taxOnGain = calculateHousingSavingsTaxOnGain({
    accountKind: input.accountKind,
    estimatedAt: input.estimatedAt,
    openedAt: input.openedAt,
    taxableGainCents,
    warnings:
      taxableGainCents > 0
        ? []
        : [
            'Estimation limitée : aucun gain positif mesurable depuis les flux saisis.',
          ],
  });

  return {
    afterTaxValueCents: grossValueCents - taxOnGain.estimatedTaxCents,
    accountId: input.accountId,
    accountName: input.accountName,
    calculationInputs: [
      {
        amountCents: contributionBasisCents,
        label: 'Versements nets retenus',
      },
    ],
    confidence: 'medium',
    estimatedTaxCents: taxOnGain.estimatedTaxCents,
    grossValueCents,
    missingInputs: taxOnGain.missingInputs,
    notEstimableReason: taxOnGain.notEstimableReason,
    ruleId: taxOnGain.ruleId,
    ruleLabel: taxOnGain.ruleLabel,
    scenario: TAX_ESTIMATE_SCENARIO,
    status: taxableGainCents > 0 ? taxOnGain.status : 'partial',
    taxExplanation: taxOnGain.taxExplanation,
    taxableGainCents: taxOnGain.taxableGainCents,
    warnings: taxOnGain.warnings,
  };
}

function calculateEmployeeSavingsTaxEstimate(
  input: PortfolioAccountTaxEstimateInput,
  grossValueCents: number,
): PortfolioAccountTaxEstimate {
  if (
    !isEstimableEmployeeSavingsExitMode(input.accountKind, input.taxExitMode)
  ) {
    return createNotEstimableAccountTaxEstimate({
      accountId: input.accountId,
      accountKind: input.accountKind,
      accountName: input.accountName,
      grossValueCents,
      missingInputs: getEmployeeSavingsMissingInputs(input.taxExitMode),
      notEstimableReason: input.taxExitMode
        ? 'unsupported_tax_case'
        : 'requires_tax_profile',
      ruleLabel: getEmployeeSavingsNotEstimableRuleLabel(input.taxExitMode),
      warning: getEmployeeSavingsNotEstimableWarning(input.taxExitMode),
    });
  }

  const fiscalHistory = summarizeEmployeeSavingsFiscalHistory(
    input.taxLots ?? [],
    input.estimatedAt,
  );
  const taxableGainCents = getEmployeeSavingsTaxableGainCents({
    fiscalHistory,
    grossValueCents,
    transactions: input.transactions,
  });
  const taxOnGain = calculateEmployeeSavingsTaxOnGain({
    accountKind: input.accountKind,
    taxableGainCents,
    warnings: getEmployeeSavingsTaxWarnings({
      fiscalHistory,
      taxExitMode: input.taxExitMode,
      taxableGainCents,
    }),
  });

  return {
    afterTaxValueCents: grossValueCents - taxOnGain.estimatedTaxCents,
    accountId: input.accountId,
    accountName: input.accountName,
    calculationInputs: getEmployeeSavingsCalculationInputs({
      fiscalHistory,
      transactions: input.transactions,
    }),
    confidence: 'medium',
    estimatedTaxCents: taxOnGain.estimatedTaxCents,
    grossValueCents,
    missingInputs: mergeMissingInputs(
      taxOnGain.missingInputs,
      getEmployeeSavingsFiscalHistoryMissingInputs(fiscalHistory),
    ),
    notEstimableReason: taxOnGain.notEstimableReason,
    ruleId: taxOnGain.ruleId,
    ruleLabel: taxOnGain.ruleLabel,
    scenario: TAX_ESTIMATE_SCENARIO,
    status: taxableGainCents > 0 ? taxOnGain.status : 'partial',
    taxExplanation: taxOnGain.taxExplanation,
    taxableGainCents: taxOnGain.taxableGainCents,
    warnings: taxOnGain.warnings,
  };
}

function getEmployeeSavingsCalculationInputs({
  fiscalHistory,
  transactions,
}: {
  fiscalHistory: EmployeeSavingsFiscalHistorySummary;
  transactions: readonly PortfolioTransactionSummary[];
}): PortfolioTaxCalculationInput[] {
  if (fiscalHistory.totalPaymentCents === 0) {
    return [
      {
        amountCents: calculatePortfolioTaxContributionBasisCents(transactions),
        label: 'Versements retenus',
      },
    ];
  }

  return [
    {
      amountCents: fiscalHistory.availablePaymentCents,
      label: 'Versements disponibles retenus',
    },
    {
      amountCents: fiscalHistory.lockedPaymentCents,
      label: 'Versements encore bloqués',
    },
    {
      amountCents: fiscalHistory.unknownAvailabilityPaymentCents,
      label: 'Versements sans date de disponibilité',
    },
    {
      amountCents: fiscalHistory.productCents,
      label: 'Produits taxables retenus',
    },
  ].filter((input) => input.amountCents !== 0);
}

export function summarizeEmployeeSavingsFiscalHistory(
  taxLots: readonly PortfolioTaxLotSummary[],
  estimatedAt: Date | undefined,
): EmployeeSavingsFiscalHistorySummary {
  return taxLots.reduce<EmployeeSavingsFiscalHistorySummary>(
    (summary, taxLot) => {
      if (taxLot.kind === PORTFOLIO_TAX_LOT_KINDS.employeeSavingsPayment) {
        const amountCents = moneyAmountToCents(taxLot.amount ?? '0.00');

        summary.totalPaymentCents += amountCents;
        if (!taxLot.availableAt) {
          summary.unknownAvailabilityPaymentCents += amountCents;
        } else if (isDateOnOrBefore(taxLot.availableAt, estimatedAt)) {
          summary.availablePaymentCents += amountCents;
        } else {
          summary.lockedPaymentCents += amountCents;
        }
      }

      if (taxLot.kind === PORTFOLIO_TAX_LOT_KINDS.employeeSavingsProduct) {
        summary.productCents += moneyAmountToCents(
          taxLot.taxableProductAmount ?? taxLot.amount ?? '0.00',
        );
      }

      return summary;
    },
    {
      availablePaymentCents: 0,
      lockedPaymentCents: 0,
      productCents: 0,
      totalPaymentCents: 0,
      unknownAvailabilityPaymentCents: 0,
    },
  );
}

function getEmployeeSavingsTaxableGainCents({
  fiscalHistory,
  grossValueCents,
  transactions,
}: {
  fiscalHistory: EmployeeSavingsFiscalHistorySummary;
  grossValueCents: number;
  transactions: readonly PortfolioTransactionSummary[];
}) {
  if (fiscalHistory.productCents > 0) {
    return fiscalHistory.productCents;
  }

  if (fiscalHistory.totalPaymentCents > 0) {
    return clampPositiveTaxableGain(
      grossValueCents - fiscalHistory.totalPaymentCents,
    );
  }

  return calculatePositiveContributionGainCents(grossValueCents, transactions);
}

function getEmployeeSavingsTaxWarnings({
  fiscalHistory,
  taxableGainCents,
  taxExitMode,
}: {
  fiscalHistory: EmployeeSavingsFiscalHistorySummary;
  taxableGainCents: number;
  taxExitMode: PortfolioTaxExitMode | null | undefined;
}) {
  return [
    taxableGainCents > 0
      ? null
      : 'Estimation limitée : aucun gain positif mesurable depuis les flux saisis.',
    fiscalHistory.totalPaymentCents > 0
      ? 'Versements d’épargne salariale issus de l’historique fiscal disponible.'
      : null,
    taxExitMode === PORTFOLIO_TAX_EXIT_MODES.standardUnlocking &&
    fiscalHistory.lockedPaymentCents > 0
      ? 'Une partie de l’épargne salariale a une date de disponibilité future : l’estimation reste partielle.'
      : null,
    fiscalHistory.unknownAvailabilityPaymentCents > 0
      ? 'Une partie de l’épargne salariale n’a pas de date de disponibilité : l’estimation reste partielle.'
      : null,
  ].filter((warning): warning is string => warning !== null);
}

function getEmployeeSavingsFiscalHistoryMissingInputs(
  fiscalHistory: EmployeeSavingsFiscalHistorySummary,
): TaxEstimateMissingInput[] {
  return fiscalHistory.unknownAvailabilityPaymentCents > 0
    ? ['missing_employee_savings_availability']
    : [];
}

function calculatePerTaxEstimate(
  input: PortfolioAccountTaxEstimateInput,
  grossValueCents: number,
  taxProfile: PortfolioTaxProfile,
): PortfolioAccountTaxEstimate {
  const perFiscalHistory = summarizePerFiscalHistory(input.taxLots ?? []);
  const perContributionDeductibility =
    input.perContributionDeductibility ??
    getPerContributionDeductibilityFromHistory(perFiscalHistory);
  const perDeductedContributionShareBps =
    input.perDeductedContributionShareBps ??
    getPerDeductedContributionShareBpsFromHistory(perFiscalHistory);

  if (isEstimablePerAnnuityExit(input, taxProfile)) {
    const perAnnuityTax = calculatePerAnnuityTax({
      grossValueCents,
      perAnnuityStartAge: input.perAnnuityStartAge,
      perContributionDeductibility,
      perDeductedContributionShareBps,
      taxProfile,
    });

    return {
      afterTaxValueCents: grossValueCents - perAnnuityTax.estimatedTaxCents,
      accountId: input.accountId,
      accountName: input.accountName,
      calculationInputs: [
        {
          amountCents: grossValueCents,
          label: 'Capital converti en rente retenu',
        },
      ],
      confidence: perAnnuityTax.confidence,
      estimatedTaxCents: perAnnuityTax.estimatedTaxCents,
      grossValueCents,
      missingInputs: perAnnuityTax.missingInputs,
      notEstimableReason: null,
      ruleId: perAnnuityTax.ruleId,
      ruleLabel: perAnnuityTax.ruleLabel,
      scenario: TAX_ESTIMATE_SCENARIO,
      status: perAnnuityTax.status,
      taxExplanation: getAccountTaxExplanation(input.accountKind),
      taxableGainCents: perAnnuityTax.taxableGainCents,
      warnings: perAnnuityTax.warnings,
    };
  }

  if (
    !isEstimablePerCapitalExit({
      ...input,
      perContributionDeductibility,
    })
  ) {
    return createNotEstimableAccountTaxEstimate({
      accountId: input.accountId,
      accountKind: input.accountKind,
      accountName: input.accountName,
      grossValueCents,
      missingInputs: getNotEstimableMissingInputs(input, taxProfile),
      notEstimableReason: getNotEstimableReason(input.accountKind),
      ruleLabel: getNotEstimableRuleLabel(),
      warning: getNotEstimableWarning(input, taxProfile),
    });
  }

  const taxableGainCents = calculatePositiveContributionGainCents(
    grossValueCents,
    input.transactions,
  );
  const perTaxableGainCents =
    perFiscalHistory.totalContributionCents > 0
      ? clampPositiveTaxableGain(
          grossValueCents - perFiscalHistory.totalContributionCents,
        )
      : taxableGainCents;
  const perCapitalTax = calculatePerCapitalTax({
    grossValueCents,
    perContributionDeductibility,
    perDeductedContributionShareBps,
    perFiscalHistory,
    taxProfile,
    taxableGainCents: perTaxableGainCents,
    transactions: input.transactions,
  });

  return {
    afterTaxValueCents: grossValueCents - perCapitalTax.estimatedTaxCents,
    accountId: input.accountId,
    accountName: input.accountName,
    calculationInputs: perCapitalTax.calculationInputs,
    confidence: perCapitalTax.confidence,
    estimatedTaxCents: perCapitalTax.estimatedTaxCents,
    grossValueCents,
    missingInputs: perCapitalTax.missingInputs,
    notEstimableReason: null,
    ruleId: perCapitalTax.ruleId,
    ruleLabel: perCapitalTax.ruleLabel,
    scenario: TAX_ESTIMATE_SCENARIO,
    status: perCapitalTax.status,
    taxExplanation: getAccountTaxExplanation(input.accountKind),
    taxableGainCents: perCapitalTax.taxableGainCents,
    warnings: perCapitalTax.warnings,
  };
}

function calculatePerCapitalTax({
  grossValueCents,
  perContributionDeductibility,
  perDeductedContributionShareBps,
  perFiscalHistory,
  taxProfile,
  taxableGainCents,
  transactions,
}: {
  grossValueCents: number;
  perContributionDeductibility:
    | PortfolioPerContributionDeductibility
    | null
    | undefined;
  perDeductedContributionShareBps: number | null | undefined;
  perFiscalHistory: PerFiscalHistorySummary;
  taxProfile: PortfolioTaxProfile;
  taxableGainCents: number;
  transactions: readonly PortfolioTransactionSummary[];
}): {
  calculationInputs: PortfolioTaxCalculationInput[];
  confidence: TaxEstimateConfidence;
  estimatedTaxCents: number;
  missingInputs: TaxEstimateMissingInput[];
  ruleId: string;
  ruleLabel: string;
  status: Extract<TaxEstimateStatus, 'estimated' | 'partial'>;
  taxableGainCents: number;
  warnings: string[];
} {
  const rule = PORTFOLIO_TAX_RULES.perCapitalGain2026;
  const contributionBasisCents =
    perFiscalHistory.totalContributionCents > 0
      ? perFiscalHistory.totalContributionCents
      : calculatePortfolioTaxContributionBasisCents(transactions);
  const capitalPartCents = Math.min(
    grossValueCents,
    clampNonNegativeCents(contributionBasisCents),
  );
  const gainTaxCents = applyTaxRate(taxableGainCents, rule.totalFlatTaxRate);
  const warnings = getPerCapitalInitialWarnings({
    perFiscalHistory,
    taxableGainCents,
  });
  const contributionTax = calculatePerCapitalContributionTax({
    capitalPartCents,
    hasEmployerContributions: perFiscalHistory.employerContributionCents > 0,
    perContributionDeductibility,
    perDeductedContributionShareBps,
    taxProfile,
  });

  return {
    calculationInputs: getPerCapitalCalculationInputs({
      contributionBasisCents,
      perFiscalHistory,
    }),
    confidence: contributionTax.status === 'estimated' ? 'medium' : 'low',
    estimatedTaxCents: gainTaxCents + contributionTax.capitalTaxCents,
    missingInputs: contributionTax.missingInputs,
    ruleId: rule.id,
    ruleLabel:
      contributionTax.status === 'estimated'
        ? 'PER en capital : fiscalité estimée des gains et des versements'
        : 'PER en capital : estimation partielle',
    status: contributionTax.status,
    taxableGainCents,
    warnings: [...warnings, ...contributionTax.warnings],
  };
}

function getPerCapitalCalculationInputs({
  contributionBasisCents,
  perFiscalHistory,
}: {
  contributionBasisCents: number;
  perFiscalHistory: PerFiscalHistorySummary;
}): PortfolioTaxCalculationInput[] {
  if (perFiscalHistory.totalContributionCents === 0) {
    return [
      {
        amountCents: contributionBasisCents,
        label: 'Versements PER retenus',
      },
    ];
  }

  return [
    {
      amountCents: perFiscalHistory.deductedContributionCents,
      label: 'Versements déduits retenus',
    },
    {
      amountCents: perFiscalHistory.nonDeductedContributionCents,
      label: 'Versements non déduits retenus',
    },
    {
      amountCents: perFiscalHistory.employerContributionCents,
      label: 'Versements employeur retenus',
    },
  ].filter((input) => input.amountCents !== 0);
}

function calculatePerCapitalContributionTax({
  capitalPartCents,
  hasEmployerContributions,
  perContributionDeductibility,
  perDeductedContributionShareBps,
  taxProfile,
}: {
  capitalPartCents: number;
  hasEmployerContributions: boolean;
  perContributionDeductibility:
    | PortfolioPerContributionDeductibility
    | null
    | undefined;
  perDeductedContributionShareBps: number | null | undefined;
  taxProfile: PortfolioTaxProfile;
}) {
  if (
    perContributionDeductibility ===
    PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.deducted
  ) {
    return calculatePerDeductedCapitalContributionTax({
      capitalPartCents,
      hasEmployerContributions,
      taxProfile,
    });
  }

  if (
    perContributionDeductibility ===
    PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.notDeducted
  ) {
    return {
      capitalTaxCents: 0,
      missingInputs: [],
      status: hasEmployerContributions ? 'partial' : 'estimated',
      warnings: [
        'Versements non déduits : la part correspondant aux versements est estimée non imposable en sortie en capital.',
      ],
    } satisfies PerCapitalContributionTaxResult;
  }

  return calculatePerMixedCapitalContributionTax({
    capitalPartCents,
    hasEmployerContributions,
    perDeductedContributionShareBps,
    taxProfile,
  });
}

type PerCapitalContributionTaxResult = {
  capitalTaxCents: number;
  missingInputs: TaxEstimateMissingInput[];
  status: Extract<TaxEstimateStatus, 'estimated' | 'partial'>;
  warnings: string[];
};

function calculatePerDeductedCapitalContributionTax({
  capitalPartCents,
  hasEmployerContributions,
  taxProfile,
}: {
  capitalPartCents: number;
  hasEmployerContributions: boolean;
  taxProfile: PortfolioTaxProfile;
}): PerCapitalContributionTaxResult {
  if (taxProfile.marginalIncomeTaxRate === null) {
    return {
      capitalTaxCents: 0,
      missingInputs: ['missing_marginal_income_tax_rate'],
      status: 'partial',
      warnings: [PER_DEDUCTED_CONTRIBUTIONS_MISSING_TMI_WARNING],
    };
  }

  return {
    capitalTaxCents: applyTaxRate(
      capitalPartCents,
      taxProfile.marginalIncomeTaxRate,
    ),
    missingInputs: [],
    status: hasEmployerContributions ? 'partial' : 'estimated',
    warnings: [
      `Versements déduits : la part correspondant aux versements est estimée avec un taux marginal d’imposition de ${formatTaxRate(taxProfile.marginalIncomeTaxRate)}.`,
    ],
  };
}

function calculatePerMixedCapitalContributionTax({
  capitalPartCents,
  hasEmployerContributions,
  perDeductedContributionShareBps,
  taxProfile,
}: {
  capitalPartCents: number;
  hasEmployerContributions: boolean;
  perDeductedContributionShareBps: number | null | undefined;
  taxProfile: PortfolioTaxProfile;
}): PerCapitalContributionTaxResult {
  const deductedShare = getDeductedContributionShare(
    perDeductedContributionShareBps,
  );

  if (deductedShare === null) {
    return {
      capitalTaxCents: 0,
      missingInputs: ['missing_per_contribution_split'],
      status: 'partial',
      warnings: [PER_MIXED_CONTRIBUTIONS_WARNING],
    };
  }

  if (deductedShare > 0 && taxProfile.marginalIncomeTaxRate === null) {
    return {
      capitalTaxCents: 0,
      missingInputs: ['missing_marginal_income_tax_rate'],
      status: 'partial',
      warnings: [PER_DEDUCTED_CONTRIBUTIONS_MISSING_TMI_WARNING],
    };
  }

  return {
    capitalTaxCents: applyTaxRate(
      capitalPartCents,
      deductedShare * (taxProfile.marginalIncomeTaxRate ?? 0),
    ),
    missingInputs: [],
    status: hasEmployerContributions ? 'partial' : 'estimated',
    warnings: [
      `Versements mixtes : ${formatTaxRate(deductedShare)} de la part correspondant aux versements est estimée déduite et imposée avec le taux marginal d’imposition renseigné.`,
    ],
  };
}

function getPerCapitalInitialWarnings({
  perFiscalHistory,
  taxableGainCents,
}: {
  perFiscalHistory: PerFiscalHistorySummary;
  taxableGainCents: number;
}) {
  return [
    PER_CAPITAL_EXIT_STANDARD_WARNING,
    taxableGainCents <= 0
      ? 'Estimation limitée : aucun gain positif mesurable depuis les flux saisis.'
      : null,
    perFiscalHistory.totalContributionCents > 0
      ? 'Versements PER issus de l’historique fiscal disponible.'
      : null,
    perFiscalHistory.employerContributionCents > 0
      ? 'Versements employeur PER présents : ils sont rapprochés des versements déduits pour cette estimation simplifiée.'
      : null,
  ].filter((warning): warning is string => warning !== null);
}

export function summarizePerFiscalHistory(
  taxLots: readonly PortfolioTaxLotSummary[],
): PerFiscalHistorySummary {
  return taxLots.reduce<PerFiscalHistorySummary>(
    (summary, taxLot) => {
      if (taxLot.kind === PORTFOLIO_TAX_LOT_KINDS.perDeductedPayment) {
        summary.deductedContributionCents += moneyAmountToCents(
          taxLot.amount ?? '0.00',
        );
      }

      if (taxLot.kind === PORTFOLIO_TAX_LOT_KINDS.perNonDeductedPayment) {
        summary.nonDeductedContributionCents += moneyAmountToCents(
          taxLot.amount ?? '0.00',
        );
      }

      if (taxLot.kind === PORTFOLIO_TAX_LOT_KINDS.perEmployerPayment) {
        summary.employerContributionCents += moneyAmountToCents(
          taxLot.amount ?? '0.00',
        );
      }

      summary.totalContributionCents =
        summary.deductedContributionCents +
        summary.nonDeductedContributionCents +
        summary.employerContributionCents;

      return summary;
    },
    {
      deductedContributionCents: 0,
      employerContributionCents: 0,
      nonDeductedContributionCents: 0,
      totalContributionCents: 0,
    },
  );
}

function getPerContributionDeductibilityFromHistory(
  history: PerFiscalHistorySummary,
): PortfolioPerContributionDeductibility | null {
  if (history.totalContributionCents <= 0) {
    return null;
  }

  const deductedLikeContributionCents =
    history.deductedContributionCents + history.employerContributionCents;

  if (
    deductedLikeContributionCents > 0 &&
    history.nonDeductedContributionCents === 0
  ) {
    return PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.deducted;
  }

  if (
    deductedLikeContributionCents === 0 &&
    history.nonDeductedContributionCents > 0
  ) {
    return PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.notDeducted;
  }

  return PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.mixedOrUnknown;
}

function getPerDeductedContributionShareBpsFromHistory(
  history: PerFiscalHistorySummary,
) {
  if (history.totalContributionCents <= 0) {
    return null;
  }

  return Math.round(
    ((history.deductedContributionCents + history.employerContributionCents) /
      history.totalContributionCents) *
      PERCENT_BASIS_POINTS,
  );
}

function calculatePerAnnuityTax({
  grossValueCents,
  perAnnuityStartAge,
  perContributionDeductibility,
  perDeductedContributionShareBps,
  taxProfile,
}: {
  grossValueCents: number;
  perAnnuityStartAge: number | null | undefined;
  perContributionDeductibility:
    | PortfolioPerContributionDeductibility
    | null
    | undefined;
  perDeductedContributionShareBps: number | null | undefined;
  taxProfile: PortfolioTaxProfile;
}): {
  confidence: TaxEstimateConfidence;
  estimatedTaxCents: number;
  missingInputs: TaxEstimateMissingInput[];
  ruleId: string;
  ruleLabel: string;
  status: Extract<TaxEstimateStatus, 'partial'>;
  taxableGainCents: number;
  warnings: string[];
} {
  const rule = PORTFOLIO_TAX_RULES.perLifeAnnuity2026;
  const marginalIncomeTaxRate = taxProfile.marginalIncomeTaxRate ?? 0;
  const taxableFraction = getPerLifeAnnuityTaxableFraction(
    perAnnuityStartAge ?? 0,
  );
  const warnings = [PER_ANNUITY_STANDARD_WARNING];
  let incomeTaxCents = 0;
  let socialContributionCents = 0;
  let taxableGainCents = grossValueCents;

  if (
    perContributionDeductibility ===
    PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.deducted
  ) {
    taxableGainCents = applyTaxRate(
      grossValueCents,
      1 - (rule.pensionIncomeAllowanceRate ?? 0),
    );
    incomeTaxCents = applyTaxRate(taxableGainCents, marginalIncomeTaxRate);
    socialContributionCents = applyTaxRate(
      grossValueCents,
      (rule.socialContributionRate ?? 0) * taxableFraction,
    );
    warnings.push(
      `Versements déduits : la rente estimée est imposée comme une pension après abattement de ${formatTaxRate(rule.pensionIncomeAllowanceRate)}, avec un taux marginal d’imposition de ${formatTaxRate(marginalIncomeTaxRate)}. Les prélèvements sociaux sont estimés sur ${formatTaxRate(taxableFraction)} de la rente.`,
    );
  }

  if (
    perContributionDeductibility ===
    PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.notDeducted
  ) {
    taxableGainCents = applyTaxRate(grossValueCents, taxableFraction);
    incomeTaxCents = applyTaxRate(taxableGainCents, marginalIncomeTaxRate);
    socialContributionCents = applyTaxRate(
      taxableGainCents,
      rule.socialContributionRate,
    );
    warnings.push(
      `Versements non déduits : ${formatTaxRate(taxableFraction)} de la rente est estimé imposable selon l’âge au premier versement, avec un taux marginal d’imposition de ${formatTaxRate(marginalIncomeTaxRate)} et des prélèvements sociaux de ${formatTaxRate(rule.socialContributionRate)}.`,
    );
  }

  if (
    perContributionDeductibility ===
    PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.mixedOrUnknown
  ) {
    const deductedShare = getDeductedContributionShare(
      perDeductedContributionShareBps,
    );

    if (deductedShare !== null) {
      const deductedGrossValueCents = applyTaxRate(
        grossValueCents,
        deductedShare,
      );
      const notDeductedGrossValueCents =
        grossValueCents - deductedGrossValueCents;
      const deductedTaxableBaseCents = applyTaxRate(
        deductedGrossValueCents,
        1 - (rule.pensionIncomeAllowanceRate ?? 0),
      );
      const notDeductedTaxableBaseCents = applyTaxRate(
        notDeductedGrossValueCents,
        taxableFraction,
      );

      taxableGainCents = deductedTaxableBaseCents + notDeductedTaxableBaseCents;
      incomeTaxCents = applyTaxRate(taxableGainCents, marginalIncomeTaxRate);
      socialContributionCents =
        applyTaxRate(
          deductedGrossValueCents,
          (rule.socialContributionRate ?? 0) * taxableFraction,
        ) +
        applyTaxRate(notDeductedTaxableBaseCents, rule.socialContributionRate);
      warnings.push(
        `Versements mixtes : ${formatTaxRate(deductedShare)} de la rente est estimée issue de versements déduits. Cette part est estimée comme une pension après abattement de ${formatTaxRate(rule.pensionIncomeAllowanceRate)} ; le reste suit la fraction imposable selon l’âge au premier versement.`,
      );
    }
  }

  return {
    confidence: 'low',
    estimatedTaxCents: incomeTaxCents + socialContributionCents,
    missingInputs: [],
    ruleId: rule.id,
    ruleLabel: 'PER en rente viagère : estimation partielle',
    status: 'partial',
    taxableGainCents,
    warnings,
  };
}

function calculateTaxOnGainEstimate({
  accountKind,
  estimatedAt,
  lifeInsurancePremiumHistory,
  openedAt,
  taxProfile,
  taxableGainCents,
  warnings = [],
}: TaxOnGainEstimateInput): TaxOnGainEstimate {
  if (taxableGainCents <= 0) {
    return {
      afterTaxGainCents: taxableGainCents,
      confidence: 'high',
      estimatedTaxCents: 0,
      missingInputs: [],
      notEstimableReason: null,
      ruleId: null,
      ruleLabel: 'Aucune fiscalité estimée en l’absence de gain positif',
      status: warnings.length > 0 ? 'partial' : 'estimated',
      taxExplanation: getAccountTaxExplanation(accountKind),
      taxableGainCents,
      warnings,
    };
  }

  if (isPeaTaxAccount(accountKind)) {
    return calculatePeaTaxOnGain({
      estimatedAt,
      openedAt,
      taxProfile,
      taxableGainCents,
      warnings,
    });
  }

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.lifeInsurance) {
    return calculateLifeInsuranceTaxOnGain({
      estimatedAt,
      lifeInsurancePremiumHistory,
      openedAt,
      taxProfile,
      taxableGainCents,
      warnings,
    });
  }

  if (isHousingSavingsAccount(accountKind)) {
    return calculateHousingSavingsTaxOnGain({
      accountKind,
      estimatedAt,
      openedAt,
      taxableGainCents,
      warnings,
    });
  }

  if (isEmployeeSavingsAccount(accountKind)) {
    return calculateEmployeeSavingsTaxOnGain({
      accountKind,
      taxableGainCents,
      warnings,
    });
  }

  return calculateFlatTaxOnGain({
    accountKind,
    estimatedAt,
    taxProfile,
    taxableGainCents,
    warnings,
  });
}

function calculateHousingSavingsTaxOnGain({
  accountKind,
  estimatedAt,
  openedAt,
  taxableGainCents,
  warnings,
}: Pick<
  TaxOnGainEstimateInput,
  'accountKind' | 'estimatedAt' | 'openedAt' | 'taxableGainCents'
> & {
  warnings: string[];
}): TaxOnGainEstimate {
  const rule = getHousingSavingsTaxRule(accountKind, openedAt, estimatedAt);
  const estimatedTaxCents =
    applyTaxRate(taxableGainCents, rule.incomeTaxRate ?? 0) +
    applyTaxRate(taxableGainCents, rule.socialContributionRate ?? 0);

  return {
    afterTaxGainCents: taxableGainCents - estimatedTaxCents,
    confidence: 'medium',
    estimatedTaxCents,
    missingInputs: [],
    notEstimableReason: null,
    ruleId: rule.id,
    ruleLabel: getHousingSavingsRuleLabel(accountKind, rule),
    status: warnings.length > 0 ? 'partial' : 'estimated',
    taxExplanation: getAccountTaxExplanation(accountKind),
    taxableGainCents,
    warnings: [HOUSING_SAVINGS_STANDARD_WARNING, ...warnings],
  };
}

function calculateEmployeeSavingsTaxOnGain({
  accountKind,
  taxableGainCents,
  warnings,
}: Pick<TaxOnGainEstimateInput, 'accountKind' | 'taxableGainCents'> & {
  warnings: string[];
}): TaxOnGainEstimate {
  const rule = PORTFOLIO_TAX_RULES.employeeSavingsCapitalGain2026;
  const estimatedTaxCents = applyTaxRate(
    taxableGainCents,
    rule.socialContributionRate,
  );

  return {
    afterTaxGainCents: taxableGainCents - estimatedTaxCents,
    confidence: 'medium',
    estimatedTaxCents,
    missingInputs: [],
    notEstimableReason: null,
    ruleId: rule.id,
    ruleLabel: getEmployeeSavingsRuleLabel(accountKind),
    status: warnings.length > 0 ? 'partial' : 'estimated',
    taxExplanation: getAccountTaxExplanation(accountKind),
    taxableGainCents,
    warnings: [EMPLOYEE_SAVINGS_STANDARD_WARNING, ...warnings],
  };
}

function calculatePerCapitalGainTaxOnGain({
  taxableGainCents,
  warnings,
}: Pick<TaxOnGainEstimateInput, 'taxableGainCents'> & {
  warnings: string[];
}): TaxOnGainEstimate {
  const rule = PORTFOLIO_TAX_RULES.perCapitalGain2026;
  const estimatedTaxCents = applyTaxRate(
    taxableGainCents,
    rule.totalFlatTaxRate,
  );

  return {
    afterTaxGainCents: taxableGainCents - estimatedTaxCents,
    confidence: 'low',
    estimatedTaxCents,
    missingInputs: [],
    notEstimableReason: null,
    ruleId: rule.id,
    ruleLabel:
      'PER en capital : PFU estimé sur les gains, fiscalité du capital non estimée',
    status: 'partial',
    taxExplanation: getAccountTaxExplanation(PORTFOLIO_ACCOUNT_KINDS.per),
    taxableGainCents,
    warnings: [PER_CAPITAL_EXIT_STANDARD_WARNING, ...warnings],
  };
}

function calculatePeaTaxOnGain({
  estimatedAt,
  openedAt,
  taxableGainCents,
  warnings,
}: Omit<TaxOnGainEstimateInput, 'accountKind'> & {
  warnings: string[];
}): TaxOnGainEstimate {
  const rule = PORTFOLIO_TAX_RULES.pfu2026CapitalIncome;
  const isMature = isAccountAtLeastYears(openedAt, 5, estimatedAt);
  const estimatedTaxCents = isMature
    ? applyTaxRate(taxableGainCents, rule.socialContributionRate)
    : applyTaxRate(taxableGainCents, rule.totalFlatTaxRate);

  return {
    afterTaxGainCents: taxableGainCents - estimatedTaxCents,
    confidence: 'medium',
    estimatedTaxCents,
    missingInputs: [],
    notEstimableReason: null,
    ruleId: rule.id,
    ruleLabel: isMature
      ? 'PEA de plus de 5 ans : impôt sur le revenu estimé à 0 €, prélèvements sociaux estimés sur les gains'
      : 'PEA de moins de 5 ans : PFU estimé sur les gains',
    status: warnings.length > 0 ? 'partial' : 'estimated',
    taxExplanation: getAccountTaxExplanation(PORTFOLIO_ACCOUNT_KINDS.pea),
    taxableGainCents,
    warnings: [PEA_STANDARD_WARNING, ...warnings],
  };
}

function calculateLifeInsuranceTaxOnGain({
  estimatedAt,
  lifeInsurancePremiumHistory,
  openedAt,
  socialContributionsAlreadyPaidCents = 0,
  taxProfile,
  taxableGainCents,
  warnings,
}: Omit<TaxOnGainEstimateInput, 'accountKind'> & {
  warnings: string[];
}): TaxOnGainEstimate {
  const isMature = isAccountAtLeastYears(openedAt, 8, estimatedAt);
  const rule = isMature
    ? PORTFOLIO_TAX_RULES.assuranceVieDefault2026After8Years
    : PORTFOLIO_TAX_RULES.assuranceVieDefault2026Pre8Years;
  const grossEstimatedTaxCents = isMature
    ? calculateMatureLifeInsuranceTax(taxableGainCents, rule, taxProfile)
    : applyTaxRate(
        taxableGainCents,
        PORTFOLIO_TAX_RULES.assuranceVieDefault2026Pre8Years.totalFlatTaxRate,
      );
  const estimatedTaxCents = subtractAlreadyPaidTax(
    grossEstimatedTaxCents,
    socialContributionsAlreadyPaidCents,
  );

  const missingInputs = getLifeInsuranceMissingInputs(
    taxProfile,
    lifeInsurancePremiumHistory,
  );
  const taxProfileWarnings = getLifeInsuranceTaxProfileWarnings(
    taxProfile,
    lifeInsurancePremiumHistory,
  );

  return {
    afterTaxGainCents: taxableGainCents - estimatedTaxCents,
    confidence: 'medium',
    estimatedTaxCents,
    missingInputs,
    notEstimableReason: null,
    ruleId: rule.id,
    ruleLabel: isMature
      ? 'Assurance-vie de plus de 8 ans : abattement annuel puis taxation estimée des gains'
      : 'Assurance-vie de moins de 8 ans : taxation forfaitaire simplifiée des gains',
    status:
      warnings.length > 0 || missingInputs.length > 0 ? 'partial' : 'estimated',
    taxExplanation: getAccountTaxExplanation(
      PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
    ),
    taxableGainCents,
    warnings: [
      ASSURANCE_VIE_STANDARD_WARNING,
      ...taxProfileWarnings,
      ...warnings,
    ],
  };
}

function calculateFlatTaxOnGain({
  accountKind,
  estimatedAt,
  taxProfile,
  taxableGainCents,
  warnings,
}: Pick<
  TaxOnGainEstimateInput,
  'accountKind' | 'estimatedAt' | 'taxProfile' | 'taxableGainCents'
> & {
  warnings: string[];
}): TaxOnGainEstimate {
  const rule = PORTFOLIO_TAX_RULES.pfu2026CapitalIncome;
  const carryforwardAllocation =
    accountKind === PORTFOLIO_ACCOUNT_KINDS.brokerage
      ? allocateCapitalLossCarryforwards({
          buckets: getUsableCapitalLossCarryforwardBuckets(
            getCapitalLossCarryforwardBuckets(taxProfile),
            estimatedAt,
          ),
          taxableGainCents,
        })
      : null;
  const taxableGainAfterCarryforwardCents =
    carryforwardAllocation?.taxableGainAfterCarryforwardCents ??
    taxableGainCents;
  const estimatedTaxCents = applyTaxRate(
    taxableGainAfterCarryforwardCents,
    rule.totalFlatTaxRate,
  );
  const expiredCapitalLossCarryforwardWarnings =
    getExpiredCapitalLossCarryforwardWarnings(
      accountKind,
      taxProfile,
      estimatedAt,
    );
  const combinedWarnings =
    taxableGainAfterCarryforwardCents !== taxableGainCents
      ? [
          ...getCapitalLossCarryforwardAllocationWarnings(
            carryforwardAllocation,
          ),
          ...warnings,
        ]
      : [...expiredCapitalLossCarryforwardWarnings, ...warnings];

  return {
    afterTaxGainCents: taxableGainCents - estimatedTaxCents,
    confidence:
      accountKind === PORTFOLIO_ACCOUNT_KINDS.brokerage ? 'medium' : 'low',
    estimatedTaxCents,
    missingInputs: [],
    notEstimableReason: null,
    ruleId: rule.id,
    ruleLabel: getFlatTaxRuleLabel(accountKind),
    status: combinedWarnings.length > 0 ? 'partial' : 'estimated',
    taxExplanation: getAccountTaxExplanation(accountKind),
    taxableGainCents: taxableGainAfterCarryforwardCents,
    warnings: combinedWarnings,
  };
}

function getCapitalLossCarryforwardAllocationWarnings(
  carryforwardAllocation: ReturnType<
    typeof allocateCapitalLossCarryforwards
  > | null,
) {
  if (!carryforwardAllocation || carryforwardAllocation.allocatedCents <= 0) {
    return [];
  }

  const allocationDetails = carryforwardAllocation.allocations
    .map((allocation) => {
      const yearLabel = allocation.taxYear ? ` ${allocation.taxYear}` : '';
      const remainingLabel =
        allocation.remainingCents > 0
          ? `, ${centsToMoneyAmount(allocation.remainingCents)} € restant`
          : '';

      return `${centsToMoneyAmount(allocation.allocatedCents)} € imputés${yearLabel}${remainingLabel}`;
    })
    .join(' ; ');

  return [
    `Moins-values mobilières reportables retenues : ${allocationDetails}.`,
  ];
}

function getExpiredCapitalLossCarryforwardWarnings(
  accountKind: PortfolioAccountKind,
  taxProfile: PortfolioTaxProfile,
  estimatedAt: Date | undefined,
) {
  if (
    accountKind !== PORTFOLIO_ACCOUNT_KINDS.brokerage ||
    getCapitalLossCarryforwardBuckets(taxProfile).length === 0
  ) {
    return [];
  }

  return getCapitalLossCarryforwardBuckets(taxProfile)
    .filter((bucket) =>
      isCapitalLossCarryforwardExpired({
        estimatedAt,
        taxYear: bucket.taxYear,
      }),
    )
    .map(
      (bucket) =>
        `Moins-values mobilières reportables ${bucket.taxYear} ignorées car leur délai de report est dépassé.`,
    );
}

function getCapitalLossCarryforwardBuckets(
  taxProfile: PortfolioTaxProfile,
): CapitalLossCarryforwardBucket[] {
  if (taxProfile.capitalLossCarryforwardBuckets.length > 0) {
    return taxProfile.capitalLossCarryforwardBuckets;
  }

  if (taxProfile.capitalLossCarryforwardCents <= 0) {
    return [];
  }

  return [
    {
      amountCents: taxProfile.capitalLossCarryforwardCents,
      taxYear: taxProfile.capitalLossCarryforwardTaxYear,
    },
  ];
}

function getFlatTaxRuleLabel(accountKind: PortfolioAccountKind) {
  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.brokerage) {
    return 'CTO : PFU estimé sur plus-value latente mesurable';
  }

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.crypto) {
    return 'Crypto : estimation simplifiée sur plus-value latente mesurable';
  }

  return 'Épargne bancaire taxable : PFU estimé sur gain mesurable';
}

function calculateLifeInsuranceUnrealizedGainTaxEstimate(
  input: PortfolioUnrealizedGainTaxEstimateInput,
  grossGainCents: number,
): PortfolioUnrealizedGainTaxEstimate {
  const taxLotProducts = calculateLifeInsuranceTaxLotProducts(
    input.taxLots ?? [],
    {
      estimatedAt: input.estimatedAt,
      openedAt: input.openedAt,
    },
  );
  const taxOnGain = calculateTaxOnGainEstimate({
    accountKind: input.accountKind,
    estimatedAt: input.estimatedAt,
    lifeInsurancePremiumHistory:
      taxLotProducts.status === 'available'
        ? taxLotProducts.premiumHistory
        : undefined,
    openedAt: input.openedAt,
    socialContributionsAlreadyPaidCents:
      taxLotProducts.status === 'available'
        ? taxLotProducts.socialContributionsPaidCents
        : 0,
    taxProfile: input.taxProfile ?? DEFAULT_PORTFOLIO_TAX_PROFILE,
    taxableGainCents: grossGainCents,
    warnings: [
      ...(taxLotProducts.status === 'available' ? taxLotProducts.warnings : []),
      ...getUnrealizedGainReliabilityWarnings(input.unrealizedGainLoss),
    ],
  });

  return createUnrealizedGainTaxEstimate({
    accountId: input.accountId,
    accountKind: input.accountKind,
    accountName: input.accountName,
    confidence: taxOnGain.confidence,
    estimatedTaxCents: taxOnGain.estimatedTaxCents,
    grossGainCents,
    calculationInputs: addBrokerageCapitalLossCarryforwardCalculationInput(
      getUnrealizedGainCalculationInputs(input.unrealizedGainLoss),
      input.accountKind,
      input.estimatedAt,
      input.taxProfile,
    ),
    missingInputs: taxOnGain.missingInputs,
    ruleId: taxOnGain.ruleId,
    ruleLabel: taxOnGain.ruleLabel,
    status: taxOnGain.status,
    warnings: taxOnGain.warnings,
  });
}

function calculatePeaUnrealizedGainTaxEstimate(
  input: PortfolioUnrealizedGainTaxEstimateInput,
  grossGainCents: number,
): PortfolioUnrealizedGainTaxEstimate {
  const taxOnGain = calculateTaxOnGainEstimate({
    accountKind: input.accountKind,
    estimatedAt: input.estimatedAt,
    openedAt: input.openedAt,
    taxProfile: input.taxProfile ?? DEFAULT_PORTFOLIO_TAX_PROFILE,
    taxableGainCents: grossGainCents,
    warnings: getUnrealizedGainReliabilityWarnings(input.unrealizedGainLoss),
  });

  return createUnrealizedGainTaxEstimate({
    accountId: input.accountId,
    accountKind: input.accountKind,
    accountName: input.accountName,
    confidence: taxOnGain.confidence,
    estimatedTaxCents: taxOnGain.estimatedTaxCents,
    grossGainCents,
    calculationInputs: getUnrealizedGainCalculationInputs(
      input.unrealizedGainLoss,
    ),
    missingInputs: taxOnGain.missingInputs,
    ruleId: taxOnGain.ruleId,
    ruleLabel: taxOnGain.ruleLabel,
    status: taxOnGain.status,
    warnings: taxOnGain.warnings,
  });
}

function calculateBrokerageUnrealizedGainTaxEstimate(
  input: PortfolioUnrealizedGainTaxEstimateInput,
  grossGainCents: number,
): PortfolioUnrealizedGainTaxEstimate {
  if ((input.taxLots ?? []).length > 0) {
    const taxLotCostBasis = buildPositionTaxLotCostBasis({
      accountKind: input.accountKind,
      estimatedAt: input.estimatedAt,
      taxLots: input.taxLots ?? [],
    });

    if (hasIncompleteInvestmentTaxLotCostBasis(taxLotCostBasis)) {
      return createIncompleteUnrealizedGainTaxEstimate({
        accountId: input.accountId,
        accountKind: input.accountKind,
        accountName: input.accountName,
        grossGainCents,
        missingInputs: ['missing_fiscal_history_cost_basis'],
        ruleId: PORTFOLIO_TAX_RULES.pfu2026CapitalIncome.id,
        ruleLabel:
          'CTO : estimation partielle faute de prix de revient complet',
        warnings: [CTO_PARTIAL_WARNING],
      });
    }
  }

  const taxOnGain = calculateTaxOnGainEstimate({
    accountKind: input.accountKind,
    estimatedAt: input.estimatedAt,
    openedAt: input.openedAt,
    taxProfile: input.taxProfile ?? DEFAULT_PORTFOLIO_TAX_PROFILE,
    taxableGainCents: grossGainCents,
    warnings: getUnrealizedGainReliabilityWarnings(input.unrealizedGainLoss),
  });

  return createUnrealizedGainTaxEstimate({
    accountId: input.accountId,
    accountKind: input.accountKind,
    accountName: input.accountName,
    confidence: taxOnGain.confidence,
    estimatedTaxCents: taxOnGain.estimatedTaxCents,
    grossGainCents,
    calculationInputs: addBrokerageCapitalLossCarryforwardCalculationInput(
      getUnrealizedGainCalculationInputs(input.unrealizedGainLoss),
      input.accountKind,
      input.estimatedAt,
      input.taxProfile,
    ),
    missingInputs: taxOnGain.missingInputs,
    ruleId: taxOnGain.ruleId,
    ruleLabel: taxOnGain.ruleLabel,
    status: taxOnGain.status,
    warnings: taxOnGain.warnings,
  });
}

function hasIncompleteInvestmentTaxLotCostBasis(
  costBasis: SecurityTaxLotCostBasis,
): boolean {
  return (
    costBasis.hasIncompleteIncomingTransfer ||
    costBasis.hasIncompleteDisposal ||
    costBasis.hasIncoherentCostBasis
  );
}

function createIncompleteUnrealizedGainTaxEstimate({
  accountId,
  accountKind,
  accountName,
  grossGainCents,
  missingInputs,
  ruleId,
  ruleLabel,
  warnings,
}: {
  accountId?: string | undefined;
  accountKind: PortfolioAccountKind;
  accountName?: string | undefined;
  grossGainCents: number;
  missingInputs: TaxEstimateMissingInput[];
  ruleId: string | null;
  ruleLabel: string;
  warnings: string[];
}): PortfolioUnrealizedGainTaxEstimate {
  return {
    accountId,
    accountName,
    afterTaxGainCents: null,
    confidence: 'low',
    estimatedTaxCents: null,
    grossGainCents,
    missingInputs,
    notEstimableReason: 'insufficient_history',
    ruleId,
    ruleLabel,
    scenario: TAX_ESTIMATE_SCENARIO,
    status: 'partial',
    taxExplanation: getAccountTaxExplanation(accountKind),
    warnings,
  };
}

function calculateCryptoUnrealizedGainTaxEstimate(
  input: PortfolioUnrealizedGainTaxEstimateInput,
  grossGainCents: number,
): PortfolioUnrealizedGainTaxEstimate {
  const cryptoFiscalHistory = summarizeCryptoFiscalHistory(input.taxLots ?? []);
  const taxOnGain = calculateTaxOnGainEstimate({
    accountKind: input.accountKind,
    estimatedAt: input.estimatedAt,
    openedAt: input.openedAt,
    taxProfile: input.taxProfile ?? DEFAULT_PORTFOLIO_TAX_PROFILE,
    taxableGainCents: grossGainCents,
    warnings: [
      CRYPTO_PARTIAL_WARNING,
      ...getUnrealizedGainReliabilityWarnings(input.unrealizedGainLoss),
    ],
  });

  return createUnrealizedGainTaxEstimate({
    accountId: input.accountId,
    accountKind: input.accountKind,
    accountName: input.accountName,
    confidence: taxOnGain.confidence,
    estimatedTaxCents: taxOnGain.estimatedTaxCents,
    grossGainCents,
    calculationInputs: getUnrealizedGainCalculationInputs(
      input.unrealizedGainLoss,
    ),
    missingInputs: mergeMissingInputs(
      taxOnGain.missingInputs,
      getCryptoPartialMissingInputs(cryptoFiscalHistory),
    ),
    ruleId: taxOnGain.ruleId,
    ruleLabel: taxOnGain.ruleLabel,
    status: 'partial',
    warnings: taxOnGain.warnings,
  });
}

function getCryptoPartialMissingInputs(
  cryptoFiscalHistory: CryptoFiscalHistorySummary,
): TaxEstimateMissingInput[] {
  if (cryptoFiscalHistory.incompleteDisposalCount > 0) {
    return ['missing_crypto_disposal_history'];
  }

  if (
    cryptoFiscalHistory.disposalAllocatedCostBasisCents >
    cryptoFiscalHistory.acquisitionCents
  ) {
    return ['missing_crypto_liquidation_basis'];
  }

  if (cryptoFiscalHistory.acquisitionCents > 0) {
    return [];
  }

  return ['missing_crypto_disposal_history'];
}

function calculateGenericUnrealizedGainTaxEstimate(
  input: PortfolioUnrealizedGainTaxEstimateInput,
  grossGainCents: number,
): PortfolioUnrealizedGainTaxEstimate {
  const taxOnGain = calculateTaxOnGainEstimate({
    accountKind: input.accountKind,
    estimatedAt: input.estimatedAt,
    openedAt: input.openedAt,
    taxProfile: input.taxProfile ?? DEFAULT_PORTFOLIO_TAX_PROFILE,
    taxableGainCents: grossGainCents,
    warnings: getUnrealizedGainReliabilityWarnings(input.unrealizedGainLoss),
  });

  return createUnrealizedGainTaxEstimate({
    accountId: input.accountId,
    accountKind: input.accountKind,
    accountName: input.accountName,
    confidence: taxOnGain.confidence,
    estimatedTaxCents: taxOnGain.estimatedTaxCents,
    grossGainCents,
    calculationInputs: getUnrealizedGainCalculationInputs(
      input.unrealizedGainLoss,
    ),
    missingInputs: taxOnGain.missingInputs,
    ruleId: taxOnGain.ruleId,
    ruleLabel: taxOnGain.ruleLabel,
    status: 'partial',
    warnings: taxOnGain.warnings,
  });
}

function calculateHousingSavingsUnrealizedGainTaxEstimate(
  input: PortfolioUnrealizedGainTaxEstimateInput,
  grossGainCents: number,
): PortfolioUnrealizedGainTaxEstimate {
  const taxOnGain = calculateHousingSavingsTaxOnGain({
    accountKind: input.accountKind,
    estimatedAt: input.estimatedAt,
    openedAt: input.openedAt,
    taxableGainCents: grossGainCents,
    warnings: getUnrealizedGainReliabilityWarnings(input.unrealizedGainLoss),
  });

  return createUnrealizedGainTaxEstimate({
    accountId: input.accountId,
    accountKind: input.accountKind,
    accountName: input.accountName,
    confidence: taxOnGain.confidence,
    estimatedTaxCents: taxOnGain.estimatedTaxCents,
    grossGainCents,
    calculationInputs: getUnrealizedGainCalculationInputs(
      input.unrealizedGainLoss,
    ),
    missingInputs: taxOnGain.missingInputs,
    ruleId: taxOnGain.ruleId,
    ruleLabel: taxOnGain.ruleLabel,
    status: taxOnGain.status,
    warnings: taxOnGain.warnings,
  });
}

function calculateEmployeeSavingsUnrealizedGainTaxEstimate(
  input: PortfolioUnrealizedGainTaxEstimateInput,
  grossGainCents: number,
): PortfolioUnrealizedGainTaxEstimate {
  if (
    !isEstimableEmployeeSavingsExitMode(input.accountKind, input.taxExitMode)
  ) {
    return {
      accountId: input.accountId,
      accountName: input.accountName,
      afterTaxGainCents: null,
      confidence: 'low',
      estimatedTaxCents: null,
      grossGainCents,
      missingInputs: getEmployeeSavingsMissingInputs(input.taxExitMode),
      notEstimableReason: input.taxExitMode
        ? 'unsupported_tax_case'
        : 'requires_tax_profile',
      ruleId: null,
      ruleLabel: getEmployeeSavingsNotEstimableRuleLabel(input.taxExitMode),
      scenario: TAX_ESTIMATE_SCENARIO,
      status: 'not_estimable',
      taxExplanation: getAccountTaxExplanation(input.accountKind),
      warnings: [getEmployeeSavingsNotEstimableWarning(input.taxExitMode)],
    };
  }

  const fiscalHistory = summarizeEmployeeSavingsFiscalHistory(
    input.taxLots ?? [],
    input.estimatedAt,
  );
  const taxOnGain = calculateEmployeeSavingsTaxOnGain({
    accountKind: input.accountKind,
    taxableGainCents: grossGainCents,
    warnings: [
      ...getEmployeeSavingsTaxWarnings({
        fiscalHistory,
        taxableGainCents: grossGainCents,
        taxExitMode: input.taxExitMode,
      }).filter(
        (warning) =>
          !warning.startsWith(
            'Estimation limitée : aucun gain positif mesurable',
          ) && !warning.startsWith('Versements d’épargne salariale issus'),
      ),
      ...getUnrealizedGainReliabilityWarnings(input.unrealizedGainLoss),
    ],
  });

  return createUnrealizedGainTaxEstimate({
    accountId: input.accountId,
    accountKind: input.accountKind,
    accountName: input.accountName,
    confidence: taxOnGain.confidence,
    estimatedTaxCents: taxOnGain.estimatedTaxCents,
    grossGainCents,
    calculationInputs: getUnrealizedGainCalculationInputs(
      input.unrealizedGainLoss,
    ),
    missingInputs: mergeMissingInputs(
      taxOnGain.missingInputs,
      getEmployeeSavingsFiscalHistoryMissingInputs(fiscalHistory),
    ),
    ruleId: taxOnGain.ruleId,
    ruleLabel: taxOnGain.ruleLabel,
    status: taxOnGain.status,
    warnings: taxOnGain.warnings,
  });
}

function calculatePerUnrealizedGainTaxEstimate(
  input: PortfolioUnrealizedGainTaxEstimateInput,
  grossGainCents: number,
): PortfolioUnrealizedGainTaxEstimate {
  if (!isEstimablePerCapitalExit(input)) {
    const taxProfile = input.taxProfile ?? DEFAULT_PORTFOLIO_TAX_PROFILE;

    return {
      accountId: input.accountId,
      accountName: input.accountName,
      afterTaxGainCents: null,
      confidence: 'low',
      estimatedTaxCents: null,
      grossGainCents,
      missingInputs: getNotEstimableMissingInputs(input, taxProfile),
      notEstimableReason: getNotEstimableReason(input.accountKind),
      ruleId: null,
      ruleLabel: getNotEstimableRuleLabel(),
      scenario: TAX_ESTIMATE_SCENARIO,
      status: 'not_estimable',
      taxExplanation: getAccountTaxExplanation(input.accountKind),
      warnings: [getNotEstimableWarning(input, taxProfile)],
    };
  }

  const taxOnGain = calculatePerCapitalGainTaxOnGain({
    taxableGainCents: grossGainCents,
    warnings: getUnrealizedGainReliabilityWarnings(input.unrealizedGainLoss),
  });

  return createUnrealizedGainTaxEstimate({
    accountId: input.accountId,
    accountKind: input.accountKind,
    accountName: input.accountName,
    confidence: taxOnGain.confidence,
    estimatedTaxCents: taxOnGain.estimatedTaxCents,
    grossGainCents,
    calculationInputs: getUnrealizedGainCalculationInputs(
      input.unrealizedGainLoss,
    ),
    missingInputs: taxOnGain.missingInputs,
    ruleId: taxOnGain.ruleId,
    ruleLabel: taxOnGain.ruleLabel,
    status: taxOnGain.status,
    warnings: taxOnGain.warnings,
  });
}

function createUnrealizedGainTaxEstimate({
  accountId,
  accountKind,
  accountName,
  calculationInputs,
  confidence,
  estimatedTaxCents,
  grossGainCents,
  missingInputs,
  ruleId,
  ruleLabel,
  status,
  warnings,
}: {
  accountId?: string | undefined;
  accountKind: PortfolioAccountKind;
  accountName?: string | undefined;
  calculationInputs?: PortfolioTaxCalculationInput[] | undefined;
  confidence: TaxEstimateConfidence;
  estimatedTaxCents: number;
  grossGainCents: number;
  missingInputs: TaxEstimateMissingInput[];
  ruleId: string | null;
  ruleLabel: string;
  status: Extract<TaxEstimateStatus, 'estimated' | 'partial'>;
  warnings: string[];
}): PortfolioUnrealizedGainTaxEstimate {
  return {
    accountId,
    accountName,
    afterTaxGainCents: grossGainCents - estimatedTaxCents,
    calculationInputs,
    confidence,
    estimatedTaxCents,
    grossGainCents,
    missingInputs,
    notEstimableReason: null,
    ruleId,
    ruleLabel,
    scenario: TAX_ESTIMATE_SCENARIO,
    status,
    taxExplanation: getAccountTaxExplanation(accountKind),
    warnings,
  };
}

function createNotEstimableUnrealizedGainEstimate(
  accountId: string | undefined,
  accountKind: PortfolioAccountKind,
  accountName: string | undefined,
  grossGainCents: number,
): PortfolioUnrealizedGainTaxEstimate {
  return {
    accountId,
    accountName,
    afterTaxGainCents: null,
    confidence: 'low',
    estimatedTaxCents: null,
    grossGainCents,
    missingInputs: ['missing_cost_basis'],
    notEstimableReason: 'insufficient_history',
    ruleId: null,
    ruleLabel: 'Plus-value latente non disponible',
    scenario: TAX_ESTIMATE_SCENARIO,
    status: 'not_estimable',
    taxExplanation: getAccountTaxExplanation(accountKind),
    warnings: [
      'Non estimable : la plus-value latente brute n’est pas disponible.',
    ],
  };
}

function getUnrealizedGainCalculationInputs(
  unrealizedGainLoss: PortfolioUnrealizedGainLossSummary | null,
): PortfolioTaxCalculationInput[] {
  if (!unrealizedGainLoss) {
    return [];
  }

  return [
    {
      label: 'Valeur retenue des positions et supports',
      amountCents: moneyAmountToCents(unrealizedGainLoss.currentValueTotal),
    },
    {
      label: 'Prix de revient retenu',
      amountCents: moneyAmountToCents(unrealizedGainLoss.costBasisTotal),
    },
  ];
}

function getUnrealizedGainReliabilityWarnings(
  unrealizedGainLoss: PortfolioUnrealizedGainLossSummary | null,
) {
  if (!unrealizedGainLoss) {
    return ['La plus-value latente brute n’est pas disponible.'];
  }

  if (unrealizedGainLoss.excludedUnmeasurablePositionsCount === 0) {
    return [];
  }

  return [
    'Estimation partielle : certaines positions valorisées sont exclues de la plus-value latente car leur prix de revient n’est pas fiable.',
  ];
}

function calculateMatureLifeInsuranceTax(
  taxableGainCents: number,
  rule: PortfolioTaxRuleConfig,
  taxProfile: PortfolioTaxProfile,
) {
  const allowanceCents = getLifeInsuranceAllowanceCents(rule, taxProfile);
  const incomeTaxableGainCents = clampPositiveTaxableGain(
    taxableGainCents - allowanceCents,
  );

  return (
    applyTaxRate(incomeTaxableGainCents, rule.incomeTaxRate) +
    applyTaxRate(taxableGainCents, rule.socialContributionRate)
  );
}

function createZeroTaxEstimate({
  accountId,
  accountKind,
  accountName,
  confidence,
  grossValueCents,
  ruleLabel,
  status,
}: {
  accountId?: string | undefined;
  accountKind: PortfolioAccountKind;
  accountName?: string | undefined;
  confidence: TaxEstimateConfidence;
  grossValueCents: number;
  ruleLabel: string;
  status: Extract<TaxEstimateStatus, 'estimated' | 'exempt'>;
}): PortfolioAccountTaxEstimate {
  return {
    afterTaxValueCents: grossValueCents,
    accountId,
    accountName,
    confidence,
    estimatedTaxCents: 0,
    grossValueCents,
    missingInputs: [],
    notEstimableReason: null,
    ruleId: null,
    ruleLabel,
    scenario: TAX_ESTIMATE_SCENARIO,
    status,
    taxExplanation: getAccountTaxExplanation(accountKind),
    taxableGainCents: 0,
    warnings: [],
  };
}

function createNotEstimableAccountTaxEstimate({
  accountId,
  accountKind,
  accountName,
  grossValueCents,
  missingInputs,
  notEstimableReason,
  ruleLabel,
  warning,
}: {
  accountId?: string | undefined;
  accountKind: PortfolioAccountKind;
  accountName?: string | undefined;
  grossValueCents: number;
  missingInputs: TaxEstimateMissingInput[];
  notEstimableReason: TaxEstimateNotEstimableReason;
  ruleLabel: string;
  warning: string;
}): PortfolioAccountTaxEstimate {
  return {
    afterTaxValueCents: null,
    accountId,
    accountName,
    confidence: 'low',
    estimatedTaxCents: null,
    grossValueCents,
    missingInputs,
    notEstimableReason,
    ruleId: null,
    ruleLabel,
    scenario: TAX_ESTIMATE_SCENARIO,
    status: 'not_estimable',
    taxExplanation: getAccountTaxExplanation(accountKind),
    taxableGainCents: null,
    warnings: [warning],
  };
}

function calculatePositiveContributionGainCents(
  grossValueCents: number,
  transactions: readonly PortfolioTransactionSummary[],
) {
  const netContributionsCents =
    calculatePortfolioTaxContributionBasisCents(transactions);

  return clampPositiveTaxableGain(grossValueCents - netContributionsCents);
}

function calculatePortfolioTaxContributionBasisCents(
  transactions: readonly PortfolioTransactionSummary[],
) {
  const netCashContributionsCents = moneyAmountToCents(
    calculatePortfolioNetCashContributions(transactions),
  );
  const initialPositionBasisCents = transactions.reduce(
    (total, transaction) => {
      if (transaction.kind !== PORTFOLIO_TRANSACTION_KINDS.positionOpening) {
        return total;
      }

      return total + moneyAmountToCents(transaction.amount);
    },
    0,
  );

  return netCashContributionsCents + initialPositionBasisCents;
}

function getLifeInsurancePremiumHistoryStatus(
  transactions: readonly PortfolioTransactionSummary[],
): NonNullable<TaxOnGainEstimateInput['lifeInsurancePremiumHistory']> {
  const premiumTransactions = transactions.filter(
    (transaction) =>
      (transaction.kind === PORTFOLIO_TRANSACTION_KINDS.cashDeposit ||
        transaction.kind === PORTFOLIO_TRANSACTION_KINDS.positionOpening) &&
      moneyAmountToCents(transaction.amount) > 0,
  );

  if (premiumTransactions.length === 0) {
    return 'unknown_or_historical_premiums';
  }

  const post2017PremiumCutoffDate =
    PORTFOLIO_TAX_RULES.assuranceVieDefault2026Pre8Years
      .lifeInsurancePremiumRegimeCutoffDate;

  if (!post2017PremiumCutoffDate) {
    return 'unknown_or_historical_premiums';
  }

  const post2017PremiumCutoff = new Date(
    `${post2017PremiumCutoffDate}T00:00:00.000Z`,
  );

  return premiumTransactions.every(
    (transaction) => transaction.executedAt >= post2017PremiumCutoff,
  )
    ? 'known_post_2017_premiums'
    : 'unknown_or_historical_premiums';
}

function isTaxExemptSavingsAccount(accountKind: PortfolioAccountKind) {
  return (
    accountKind === PORTFOLIO_ACCOUNT_KINDS.livretA ||
    accountKind === PORTFOLIO_ACCOUNT_KINDS.ldds ||
    accountKind === PORTFOLIO_ACCOUNT_KINDS.lep
  );
}

function isPeaTaxAccount(accountKind: PortfolioAccountKind) {
  return (
    accountKind === PORTFOLIO_ACCOUNT_KINDS.pea ||
    accountKind === PORTFOLIO_ACCOUNT_KINDS.peaPme
  );
}

function isEstimablePerCapitalExit(input: {
  accountKind: PortfolioAccountKind;
  perContributionDeductibility?:
    | PortfolioPerContributionDeductibility
    | null
    | undefined;
  taxExitMode?: PortfolioTaxExitMode | null | undefined;
}) {
  if (input.accountKind !== PORTFOLIO_ACCOUNT_KINDS.per) {
    return false;
  }

  return (
    input.taxExitMode === PORTFOLIO_TAX_EXIT_MODES.capital &&
    (input.perContributionDeductibility ===
      PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.deducted ||
      input.perContributionDeductibility ===
        PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.notDeducted ||
      input.perContributionDeductibility ===
        PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.mixedOrUnknown)
  );
}

function isEstimablePerAnnuityExit(
  input: {
    accountKind: PortfolioAccountKind;
    perAnnuityStartAge?: number | null | undefined;
    perAnnuityType?: PortfolioPerAnnuityType | null | undefined;
    perContributionDeductibility?:
      | PortfolioPerContributionDeductibility
      | null
      | undefined;
    perDeductedContributionShareBps?: number | null | undefined;
    taxExitMode?: PortfolioTaxExitMode | null | undefined;
  },
  taxProfile: PortfolioTaxProfile,
) {
  if (
    input.accountKind !== PORTFOLIO_ACCOUNT_KINDS.per ||
    input.taxExitMode !== PORTFOLIO_TAX_EXIT_MODES.annuity
  ) {
    return false;
  }

  return (
    input.perAnnuityType === PORTFOLIO_PER_ANNUITY_TYPES.lifeAnnuity &&
    typeof input.perAnnuityStartAge === 'number' &&
    taxProfile.marginalIncomeTaxRate !== null &&
    (input.perContributionDeductibility ===
      PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.deducted ||
      input.perContributionDeductibility ===
        PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.notDeducted ||
      (input.perContributionDeductibility ===
        PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.mixedOrUnknown &&
        getDeductedContributionShare(input.perDeductedContributionShareBps) !==
          null))
  );
}

function getDeductedContributionShare(
  perDeductedContributionShareBps: number | null | undefined,
) {
  if (
    typeof perDeductedContributionShareBps !== 'number' ||
    perDeductedContributionShareBps < 0 ||
    perDeductedContributionShareBps > PERCENT_BASIS_POINTS
  ) {
    return null;
  }

  return perDeductedContributionShareBps / PERCENT_BASIS_POINTS;
}

function getPerLifeAnnuityTaxableFraction(ageAtFirstPayment: number) {
  const fraction =
    PORTFOLIO_TAX_RULES.perLifeAnnuity2026.perLifeAnnuityTaxableFractions?.find(
      (candidate) =>
        candidate.underAge === null || ageAtFirstPayment < candidate.underAge,
    );

  return fraction?.taxableFraction ?? 0;
}

function getNotEstimableRuleLabel() {
  return 'Fiscalité dépendante du mode de sortie';
}

function getNotEstimableReason(
  accountKind: PortfolioAccountKind,
): TaxEstimateNotEstimableReason {
  if (
    accountKind === PORTFOLIO_ACCOUNT_KINDS.per ||
    accountKind === PORTFOLIO_ACCOUNT_KINDS.pee ||
    accountKind === PORTFOLIO_ACCOUNT_KINDS.perco
  ) {
    return 'requires_tax_profile';
  }

  return 'unsupported_tax_case';
}

function getNotEstimableWarning(
  input: {
    accountKind: PortfolioAccountKind;
    perContributionDeductibility?:
      | PortfolioPerContributionDeductibility
      | null
      | undefined;
    perDeductedContributionShareBps?: number | null | undefined;
    perAnnuityStartAge?: number | null | undefined;
    perAnnuityType?: PortfolioPerAnnuityType | null | undefined;
    taxExitMode?: PortfolioTaxExitMode | null | undefined;
  },
  taxProfile: PortfolioTaxProfile = DEFAULT_PORTFOLIO_TAX_PROFILE,
) {
  if (input.accountKind === PORTFOLIO_ACCOUNT_KINDS.per) {
    const missingInputs = getNotEstimableMissingInputs(input, taxProfile);

    if (missingInputs.length === 0) {
      if (input.taxExitMode === PORTFOLIO_TAX_EXIT_MODES.annuity) {
        return 'Non estimable : la sortie en rente PER nécessite les paramètres réels de rente viagère, l’âge au premier versement et le régime fiscal des versements.';
      }

      return 'Non estimable : ce mode de sortie PER nécessite des règles de sortie plus précises.';
    }

    if (
      missingInputs.includes('missing_exit_mode') &&
      missingInputs.includes('missing_tax_profile')
    ) {
      return 'Non estimable : renseignez le mode de sortie prévu et le traitement fiscal des versements PER.';
    }

    if (missingInputs.includes('missing_exit_mode')) {
      return 'Non estimable : renseignez le mode de sortie prévu du PER.';
    }

    if (missingInputs.includes('missing_per_contribution_split')) {
      return 'Non estimable : indiquez la répartition entre versements PER déduits et non déduits.';
    }

    if (
      missingInputs.includes('missing_per_annuity_type') ||
      missingInputs.includes('missing_per_annuity_start_age')
    ) {
      return 'Non estimable : renseignez le type de rente PER et l’âge au premier versement.';
    }

    if (missingInputs.includes('missing_marginal_income_tax_rate')) {
      return 'Non estimable : renseignez le taux marginal d’imposition du foyer.';
    }

    return 'Non estimable : renseignez le traitement fiscal des versements PER.';
  }

  return 'Non estimable : la fiscalité dépend du mode de sortie, des conditions de déblocage et de l’historique fiscal.';
}

function getNotEstimableMissingInputs(
  input: {
    accountKind: PortfolioAccountKind;
    perAnnuityStartAge?: number | null | undefined;
    perAnnuityType?: PortfolioPerAnnuityType | null | undefined;
    perContributionDeductibility?:
      | PortfolioPerContributionDeductibility
      | null
      | undefined;
    perDeductedContributionShareBps?: number | null | undefined;
    taxExitMode?: PortfolioTaxExitMode | null | undefined;
  },
  taxProfile: PortfolioTaxProfile = DEFAULT_PORTFOLIO_TAX_PROFILE,
): TaxEstimateMissingInput[] {
  if (input.accountKind !== PORTFOLIO_ACCOUNT_KINDS.per) {
    return [];
  }

  return getPerMissingInputs(input, taxProfile);
}

function getPerMissingInputs(
  input: {
    perAnnuityStartAge?: number | null | undefined;
    perAnnuityType?: PortfolioPerAnnuityType | null | undefined;
    perContributionDeductibility?:
      | PortfolioPerContributionDeductibility
      | null
      | undefined;
    perDeductedContributionShareBps?: number | null | undefined;
    taxExitMode?: PortfolioTaxExitMode | null | undefined;
  },
  taxProfile: PortfolioTaxProfile,
): TaxEstimateMissingInput[] {
  const missingInputs: TaxEstimateMissingInput[] = [];

  if (!input.taxExitMode) {
    missingInputs.push('missing_exit_mode');
  }

  if (!input.perContributionDeductibility) {
    missingInputs.push('missing_tax_profile');
  }

  if (input.taxExitMode !== PORTFOLIO_TAX_EXIT_MODES.annuity) {
    return missingInputs;
  }

  return mergeMissingInputs(
    missingInputs,
    getPerAnnuityMissingInputs(input, taxProfile),
  );
}

function getPerAnnuityMissingInputs(
  input: {
    perAnnuityStartAge?: number | null | undefined;
    perAnnuityType?: PortfolioPerAnnuityType | null | undefined;
    perContributionDeductibility?:
      | PortfolioPerContributionDeductibility
      | null
      | undefined;
    perDeductedContributionShareBps?: number | null | undefined;
  },
  taxProfile: PortfolioTaxProfile,
): TaxEstimateMissingInput[] {
  const missingInputs: TaxEstimateMissingInput[] = [];

  if (
    input.perContributionDeductibility ===
      PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.mixedOrUnknown &&
    getDeductedContributionShare(input.perDeductedContributionShareBps) === null
  ) {
    missingInputs.push('missing_per_contribution_split');
  }

  const deductedShare = getDeductedContributionShare(
    input.perDeductedContributionShareBps,
  );
  const requiresMarginalIncomeTaxRate =
    input.perContributionDeductibility ===
      PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.deducted ||
    input.perContributionDeductibility ===
      PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.notDeducted ||
    (input.perContributionDeductibility ===
      PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.mixedOrUnknown &&
      deductedShare !== null);

  if (
    requiresMarginalIncomeTaxRate &&
    taxProfile.marginalIncomeTaxRate === null
  ) {
    missingInputs.push('missing_marginal_income_tax_rate');
  }

  if (input.perAnnuityType !== PORTFOLIO_PER_ANNUITY_TYPES.lifeAnnuity) {
    missingInputs.push('missing_per_annuity_type');
  }

  if (typeof input.perAnnuityStartAge !== 'number') {
    missingInputs.push('missing_per_annuity_start_age');
  }

  return missingInputs;
}

function isEmployeeSavingsAccount(accountKind: PortfolioAccountKind) {
  return (
    accountKind === PORTFOLIO_ACCOUNT_KINDS.pee ||
    accountKind === PORTFOLIO_ACCOUNT_KINDS.perco
  );
}

function isEstimableEmployeeSavingsExitMode(
  accountKind: PortfolioAccountKind,
  taxExitMode: PortfolioTaxExitMode | null | undefined,
) {
  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.pee) {
    return (
      taxExitMode === PORTFOLIO_TAX_EXIT_MODES.standardUnlocking ||
      taxExitMode === PORTFOLIO_TAX_EXIT_MODES.earlyRelease
    );
  }

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.perco) {
    return (
      taxExitMode === PORTFOLIO_TAX_EXIT_MODES.capital ||
      taxExitMode === PORTFOLIO_TAX_EXIT_MODES.earlyRelease
    );
  }

  return false;
}

function getEmployeeSavingsMissingInputs(
  taxExitMode: PortfolioTaxExitMode | null | undefined,
): TaxEstimateMissingInput[] {
  if (!taxExitMode) {
    return ['missing_exit_mode'];
  }

  return [];
}

function getEmployeeSavingsNotEstimableRuleLabel(
  taxExitMode: PortfolioTaxExitMode | null | undefined,
) {
  return taxExitMode === PORTFOLIO_TAX_EXIT_MODES.annuity
    ? 'Sortie en rente non estimée'
    : 'Mode de sortie requis';
}

function getEmployeeSavingsNotEstimableWarning(
  taxExitMode: PortfolioTaxExitMode | null | undefined,
) {
  return taxExitMode === PORTFOLIO_TAX_EXIT_MODES.annuity
    ? 'Non estimable : la sortie en rente nécessite les paramètres réels de rente viagère.'
    : 'Non estimable : renseignez le mode de sortie prévu du compte.';
}

function getEmployeeSavingsRuleLabel(accountKind: PortfolioAccountKind) {
  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.pee) {
    return 'PEE : impôt sur le revenu estimé à 0 €, prélèvements sociaux estimés sur les gains';
  }

  return 'PERCO / PERECO en capital : impôt sur le revenu estimé à 0 €, prélèvements sociaux estimés sur les gains';
}

function getLifeInsuranceMissingInputs(
  taxProfile: PortfolioTaxProfile,
  lifeInsurancePremiumHistory: TaxOnGainEstimateInput['lifeInsurancePremiumHistory'],
): TaxEstimateMissingInput[] {
  const missingInputs: TaxEstimateMissingInput[] = [];

  if (
    !lifeInsurancePremiumHistory ||
    lifeInsurancePremiumHistory === 'unknown_or_historical_premiums'
  ) {
    missingInputs.push('missing_life_insurance_premium_history');
  }

  if (!taxProfile.householdStatus) {
    missingInputs.push('missing_tax_profile');
  }

  return missingInputs;
}

function getLifeInsuranceTaxProfileWarnings(
  taxProfile: PortfolioTaxProfile,
  lifeInsurancePremiumHistory: TaxOnGainEstimateInput['lifeInsurancePremiumHistory'],
) {
  const allowanceCents = getLifeInsuranceAllowanceCents(
    PORTFOLIO_TAX_RULES.assuranceVieDefault2026After8Years,
    taxProfile,
  );
  const householdLabel =
    taxProfile.householdStatus === 'couple'
      ? 'un couple soumis à imposition commune'
      : 'une personne seule';
  const missingProfileSuffix = taxProfile.householdStatus
    ? ''
    : ' Le foyer fiscal n’est pas encore renseigné.';

  const premiumHistoryWarnings =
    lifeInsurancePremiumHistory === 'known_post_2017_premiums' ||
    lifeInsurancePremiumHistory === 'known_historical_premiums'
      ? []
      : [ASSURANCE_VIE_PREMIUM_HISTORY_WARNING];

  return [
    `Abattement annuel retenu : ${formatTaxAllowance(allowanceCents)} (${householdLabel}).${missingProfileSuffix} L’estimation utilise l’historique fiscal disponible et reste indicative.`,
    ...premiumHistoryWarnings,
  ];
}

function getLifeInsuranceAllowanceCents(
  rule: PortfolioTaxRuleConfig,
  taxProfile: PortfolioTaxProfile,
) {
  return taxProfile.householdStatus === 'couple'
    ? (rule.allowanceCents?.couple ?? 0)
    : (rule.allowanceCents?.single ?? 0);
}

function mergeMissingInputs(
  base: readonly TaxEstimateMissingInput[],
  extra: readonly TaxEstimateMissingInput[],
) {
  return Array.from(new Set([...base, ...extra]));
}

function isHousingSavingsAccount(accountKind: PortfolioAccountKind) {
  return (
    accountKind === PORTFOLIO_ACCOUNT_KINDS.pel ||
    accountKind === PORTFOLIO_ACCOUNT_KINDS.cel
  );
}

function getHousingSavingsTaxRule(
  accountKind: PortfolioAccountKind,
  openedAt: Date,
  estimatedAt: Date | undefined,
) {
  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.cel) {
    return openedAt < new Date('2018-01-01T00:00:00.000Z')
      ? PORTFOLIO_TAX_RULES.housingSavingsIncomeTaxExempt2026
      : PORTFOLIO_TAX_RULES.housingSavingsTaxable2026;
  }

  if (openedAt >= new Date('2018-01-01T00:00:00.000Z')) {
    return PORTFOLIO_TAX_RULES.housingSavingsTaxable2026;
  }

  return isAccountAtLeastYears(openedAt, 12, estimatedAt)
    ? PORTFOLIO_TAX_RULES.housingSavingsTaxable2026
    : PORTFOLIO_TAX_RULES.housingSavingsIncomeTaxExempt2026;
}

function getHousingSavingsRuleLabel(
  accountKind: PortfolioAccountKind,
  rule: PortfolioTaxRuleConfig,
) {
  const accountLabel = PORTFOLIO_ACCOUNT_KIND_LABELS[accountKind];

  if (rule.id === PORTFOLIO_TAX_RULES.housingSavingsTaxable2026.id) {
    return `${accountLabel} : intérêts estimés imposables au PFU`;
  }

  return `${accountLabel} : impôt sur le revenu estimé à 0 €, prélèvements sociaux estimés sur les gains`;
}

function getAccountTaxExplanation(
  accountKind: PortfolioAccountKind,
): PortfolioTaxExplanation {
  return (
    ACCOUNT_TAX_EXPLANATIONS[accountKind] ?? {
      description:
        'L’estimation fiscale dépend du type de compte et des informations disponibles dans l’historique.',
      title: PORTFOLIO_ACCOUNT_KIND_LABELS[accountKind] ?? accountKind,
    }
  );
}

function formatTaxRate(rate: number | undefined) {
  if (typeof rate !== 'number') {
    return 'un taux configuré';
  }

  return TAX_RATE_FORMATTER.format(rate);
}

function formatTaxAllowance(allowanceCents: number | undefined) {
  if (typeof allowanceCents !== 'number') {
    return 'un abattement configuré';
  }

  return TAX_ALLOWANCE_FORMATTER.format(allowanceCents / 100);
}

function isAccountAtLeastYears(
  openedAt: Date,
  years: number,
  estimatedAt = new Date(),
) {
  const threshold = new Date(openedAt);
  threshold.setFullYear(openedAt.getFullYear() + years);

  return estimatedAt.getTime() >= threshold.getTime();
}

function isDateOnOrBefore(date: Date, comparedTo = new Date()) {
  return date.getTime() <= comparedTo.getTime();
}
