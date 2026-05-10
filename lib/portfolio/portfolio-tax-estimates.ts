/**
 * @fileoverview Pure estimated after-tax portfolio value helpers.
 */

import {
  PORTFOLIO_ACCOUNT_KIND_LABELS,
  PORTFOLIO_ACCOUNT_KINDS,
} from '@/lib/constants/portfolio';
import type {
  PortfolioAccountKind,
  PortfolioPositionSummary,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';

import {
  calculatePortfolioUnrealizedGainLoss,
  type PortfolioUnrealizedGainLossSummary,
} from './portfolio-performance';
import {
  PORTFOLIO_TAX_RULES,
  type PortfolioTaxRuleConfig,
} from './portfolio-tax-rules';
import { calculatePortfolioNetCashContributions } from './portfolio-transactions';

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
 * Explicit tax scenario modeled by v1 estimates.
 */
export type TaxEstimateScenario = 'FULL_LIQUIDATION_TODAY';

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
  accountName?: string | undefined;
  afterTaxValueCents: number | null;
  confidence: TaxEstimateConfidence;
  estimatedTaxCents: number | null;
  grossValueCents: number;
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
  afterTaxGainCents: number | null;
  confidence: TaxEstimateConfidence;
  estimatedTaxCents: number | null;
  grossGainCents: number;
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
 * Account data required to tax the displayed unrealized gain/loss.
 */
export type PortfolioUnrealizedGainTaxEstimateInput = {
  accountKind: PortfolioAccountKind;
  estimatedAt?: Date | undefined;
  openedAt: Date;
  unrealizedGainLoss: PortfolioUnrealizedGainLossSummary | null;
};

type TaxOnGainEstimate = {
  afterTaxGainCents: number;
  confidence: TaxEstimateConfidence;
  estimatedTaxCents: number;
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
  openedAt: Date;
  taxableGainCents: number;
  warnings?: string[];
};

/**
 * Account data required by the pure tax engine.
 */
export type PortfolioAccountTaxEstimateInput = {
  accountKind: PortfolioAccountKind;
  accountName?: string | undefined;
  estimatedAt?: Date | undefined;
  grossValue: string;
  openedAt: Date;
  positions: readonly PortfolioPositionSummary[];
  transactions: readonly PortfolioTransactionSummary[];
  valuationSnapshots: readonly PortfolioValuationSnapshotSummary[];
};

const TAX_ESTIMATE_SCENARIO: TaxEstimateScenario = 'FULL_LIQUIDATION_TODAY';

export const TAX_ESTIMATE_HELP_TEXT =
  'Estimation en cas de retrait total aujourd’hui, selon les règles fiscales françaises utilisées pour cette estimation.';

const PEA_STANDARD_WARNING =
  'Estimation hors cas particuliers de retrait anticipé et hors règles historiques fines de prélèvements sociaux.';
const ASSURANCE_VIE_STANDARD_WARNING =
  'Estimation simplifiée en cas de retrait total aujourd’hui : le taux exact des prélèvements sociaux peut dépendre de la nature du contrat et de la date d’acquisition des produits.';
const CTO_PARTIAL_WARNING =
  'Estimation partielle : certaines positions ne disposent pas d’un prix de revient fiable.';
const CRYPTO_PARTIAL_WARNING =
  'Estimation simplifiée sur la plus-value latente. La fiscalité crypto réelle dépend des cessions imposables et de l’historique complet du portefeuille.';

const ACCOUNT_TAX_EXPLANATIONS = {
  [PORTFOLIO_ACCOUNT_KINDS.pea]: {
    description: `Avant 5 ans, l’estimation applique une fiscalité de type PFU de ${formatTaxRate(PORTFOLIO_TAX_RULES.pfu2026CapitalIncome.totalFlatTaxRate)} sur les gains, dont ${formatTaxRate(PORTFOLIO_TAX_RULES.pfu2026CapitalIncome.incomeTaxRate)} d’impôt sur le revenu et ${formatTaxRate(PORTFOLIO_TAX_RULES.pfu2026CapitalIncome.socialContributionRate)} de prélèvements sociaux. Après 5 ans, les gains sont estimés exonérés d’impôt sur le revenu mais restent soumis aux prélèvements sociaux de ${formatTaxRate(PORTFOLIO_TAX_RULES.pfu2026CapitalIncome.socialContributionRate)}.`,
    title: 'PEA',
  },
  [PORTFOLIO_ACCOUNT_KINDS.lifeInsurance]: {
    description: `Estimation simplifiée en cas de retrait total aujourd’hui. Avant 8 ans, l’estimation applique une taxation forfaitaire de ${formatTaxRate(PORTFOLIO_TAX_RULES.assuranceVieDefault2026Pre8Years.totalFlatTaxRate)} sur les gains. Après 8 ans, les gains sont soumis à l’impôt sur le revenu après un abattement annuel de ${formatTaxAllowance(PORTFOLIO_TAX_RULES.assuranceVieDefault2026After8Years.allowanceCents?.single)} pour une personne seule ou ${formatTaxAllowance(PORTFOLIO_TAX_RULES.assuranceVieDefault2026After8Years.allowanceCents?.couple)} pour un couple soumis à imposition commune ; cette estimation applique ${formatTaxAllowance(PORTFOLIO_TAX_RULES.assuranceVieDefault2026After8Years.allowanceCents?.single)} par défaut, puis ${formatTaxRate(PORTFOLIO_TAX_RULES.assuranceVieDefault2026After8Years.incomeTaxRate)} d’impôt sur le revenu sur la part taxable et ${formatTaxRate(PORTFOLIO_TAX_RULES.assuranceVieDefault2026After8Years.socialContributionRate)} de prélèvements sociaux sur les gains.`,
    title: 'Assurance-vie',
  },
  [PORTFOLIO_ACCOUNT_KINDS.brokerage]: {
    description: `L’estimation CTO applique la fiscalité forfaitaire de ${formatTaxRate(PORTFOLIO_TAX_RULES.pfu2026CapitalIncome.totalFlatTaxRate)} aux plus-values latentes seulement lorsque le prix de revient est exploitable.`,
    title: 'CTO',
  },
  [PORTFOLIO_ACCOUNT_KINDS.crypto]: {
    description: `Estimation simplifiée sur la plus-value latente mesurable avec un taux forfaitaire de ${formatTaxRate(PORTFOLIO_TAX_RULES.pfu2026CapitalIncome.totalFlatTaxRate)}. La fiscalité crypto réelle dépend des cessions imposables et de l’historique complet.`,
    title: 'Crypto',
  },
  [PORTFOLIO_ACCOUNT_KINDS.per]: {
    description:
      'La fiscalité dépend du profil fiscal, du choix de déduction des versements et du mode de sortie.',
    title: 'PER',
  },
  [PORTFOLIO_ACCOUNT_KINDS.pee]: {
    description:
      'La fiscalité dépend des conditions de blocage, du motif de déblocage et de l’historique des gains.',
    title: 'PEE',
  },
  [PORTFOLIO_ACCOUNT_KINDS.perco]: {
    description:
      'La fiscalité dépend des conditions de blocage, du motif de déblocage et du mode de sortie.',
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
    description:
      'La fiscalité du PEL dépend de sa date d’ouverture, de son âge et des règles applicables à ses intérêts.',
    title: 'PEL',
  },
  [PORTFOLIO_ACCOUNT_KINDS.cel]: {
    description:
      'La fiscalité du CEL dépend de sa date d’ouverture et des règles applicables à ses intérêts.',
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

  if (grossValueCents <= 0) {
    return createZeroTaxEstimate({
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
      confidence: 'high',
      grossValueCents,
      accountKind: input.accountKind,
      accountName: input.accountName,
      ruleLabel: 'Épargne réglementée exonérée',
      status: 'exempt',
    });
  }

  if (isNotEstimableAccount(input.accountKind)) {
    return {
      afterTaxValueCents: null,
      accountName: input.accountName,
      confidence: 'low',
      estimatedTaxCents: null,
      grossValueCents,
      notEstimableReason: getNotEstimableReason(input.accountKind),
      ruleId: null,
      ruleLabel: getNotEstimableRuleLabel(input.accountKind),
      scenario: TAX_ESTIMATE_SCENARIO,
      status: 'not_estimable',
      taxExplanation: getAccountTaxExplanation(input.accountKind),
      taxableGainCents: null,
      warnings: [getNotEstimableWarning(input.accountKind)],
    };
  }

  if (input.accountKind === PORTFOLIO_ACCOUNT_KINDS.pea) {
    return calculatePeaTaxEstimate(input, grossValueCents);
  }

  if (input.accountKind === PORTFOLIO_ACCOUNT_KINDS.lifeInsurance) {
    return calculateLifeInsuranceTaxEstimate(input, grossValueCents);
  }

  if (input.accountKind === PORTFOLIO_ACCOUNT_KINDS.brokerage) {
    return calculateInvestmentCostBasisTaxEstimate({
      input,
      grossValueCents,
      partialWarning: CTO_PARTIAL_WARNING,
      partialRuleLabel:
        'CTO : estimation partielle faute de prix de revient complet',
      statusWhenMeasurable: 'estimated',
    });
  }

  if (input.accountKind === PORTFOLIO_ACCOUNT_KINDS.crypto) {
    return calculateInvestmentCostBasisTaxEstimate({
      input,
      grossValueCents,
      partialWarning: CRYPTO_PARTIAL_WARNING,
      partialRuleLabel: 'Crypto : estimation simplifiée',
      statusWhenMeasurable: 'partial',
    });
  }

  return calculateGenericSavingsTaxEstimate(input, grossValueCents);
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
      accountKind: input.accountKind,
      confidence: 'high',
      estimatedTaxCents: 0,
      grossGainCents,
      ruleId: null,
      ruleLabel:
        'Aucune fiscalité estimée en l’absence de plus-value latente positive',
      status: 'estimated',
      warnings: [],
    });
  }

  if (!input.unrealizedGainLoss) {
    return createNotEstimableUnrealizedGainEstimate(
      input.accountKind,
      grossGainCents,
    );
  }

  if (isNotEstimableAccount(input.accountKind)) {
    return {
      afterTaxGainCents: null,
      confidence: 'low',
      estimatedTaxCents: null,
      grossGainCents,
      notEstimableReason: getNotEstimableReason(input.accountKind),
      ruleId: null,
      ruleLabel: getNotEstimableRuleLabel(input.accountKind),
      scenario: TAX_ESTIMATE_SCENARIO,
      status: 'not_estimable',
      taxExplanation: getAccountTaxExplanation(input.accountKind),
      warnings: [getNotEstimableWarning(input.accountKind)],
    };
  }

  if (input.accountKind === PORTFOLIO_ACCOUNT_KINDS.pea) {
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

/**
 * Formats internal cents as the decimal money string used by UI formatters.
 *
 * @param cents Internal cent amount.
 * @returns Decimal money string with two decimals.
 */
export function centsToMoneyAmount(cents: number) {
  const sign = cents < 0 ? '-' : '';
  const absoluteValue = Math.abs(cents);
  const wholePart = Math.floor(absoluteValue / 100);
  const decimalPart = String(absoluteValue % 100).padStart(2, '0');

  return `${sign}${wholePart}.${decimalPart}`;
}

function calculatePeaTaxEstimate(
  input: PortfolioAccountTaxEstimateInput,
  grossValueCents: number,
): PortfolioAccountTaxEstimate {
  const taxableGainCents = calculatePositiveContributionGainCents(
    grossValueCents,
    input.transactions,
  );
  const taxOnGain = calculateTaxOnGainEstimate({
    accountKind: input.accountKind,
    estimatedAt: input.estimatedAt,
    openedAt: input.openedAt,
    taxableGainCents,
  });

  return {
    afterTaxValueCents: grossValueCents - taxOnGain.estimatedTaxCents,
    accountName: input.accountName,
    confidence: taxOnGain.confidence,
    estimatedTaxCents: taxOnGain.estimatedTaxCents,
    grossValueCents,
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
): PortfolioAccountTaxEstimate {
  const taxableGainCents = calculatePositiveContributionGainCents(
    grossValueCents,
    input.transactions,
  );
  const taxOnGain = calculateTaxOnGainEstimate({
    accountKind: input.accountKind,
    estimatedAt: input.estimatedAt,
    openedAt: input.openedAt,
    taxableGainCents,
  });

  return {
    afterTaxValueCents: grossValueCents - taxOnGain.estimatedTaxCents,
    accountName: input.accountName,
    confidence: taxOnGain.confidence,
    estimatedTaxCents: taxOnGain.estimatedTaxCents,
    grossValueCents,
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

function calculateInvestmentCostBasisTaxEstimate({
  grossValueCents,
  input,
  partialRuleLabel,
  partialWarning,
  statusWhenMeasurable,
}: {
  grossValueCents: number;
  input: PortfolioAccountTaxEstimateInput;
  partialRuleLabel: string;
  partialWarning: string;
  statusWhenMeasurable: Extract<TaxEstimateStatus, 'estimated' | 'partial'>;
}): PortfolioAccountTaxEstimate {
  const unrealizedGainLoss = calculatePortfolioUnrealizedGainLoss([
    {
      accountName: input.accountName,
      accountKind: input.accountKind,
      positions: input.positions,
      transactions: input.transactions,
      valuationSnapshots: input.valuationSnapshots,
    },
  ]);

  if (
    !unrealizedGainLoss ||
    unrealizedGainLoss.excludedUnmeasurablePositionsCount > 0 ||
    Number(unrealizedGainLoss.excludedUnmeasurableValueTotal) > 0
  ) {
    return {
      afterTaxValueCents: null,
      accountName: input.accountName,
      confidence: 'low',
      estimatedTaxCents: null,
      grossValueCents,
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

  const taxableGainCents = Math.max(
    0,
    moneyAmountToCents(unrealizedGainLoss.amount ?? '0.00'),
  );
  const taxOnGain = calculateTaxOnGainEstimate({
    accountKind: input.accountKind,
    estimatedAt: input.estimatedAt,
    openedAt: input.openedAt,
    taxableGainCents,
    warnings:
      input.accountKind === PORTFOLIO_ACCOUNT_KINDS.crypto
        ? [partialWarning]
        : [],
  });

  return {
    afterTaxValueCents: grossValueCents - taxOnGain.estimatedTaxCents,
    accountName: input.accountName,
    confidence:
      statusWhenMeasurable === 'partial' ? 'low' : taxOnGain.confidence,
    estimatedTaxCents: taxOnGain.estimatedTaxCents,
    grossValueCents,
    notEstimableReason: taxOnGain.notEstimableReason,
    ruleId: taxOnGain.ruleId,
    ruleLabel: taxOnGain.ruleLabel,
    scenario: TAX_ESTIMATE_SCENARIO,
    status: statusWhenMeasurable,
    taxExplanation: taxOnGain.taxExplanation,
    taxableGainCents: taxOnGain.taxableGainCents,
    warnings: taxOnGain.warnings,
  };
}

function calculateGenericSavingsTaxEstimate(
  input: PortfolioAccountTaxEstimateInput,
  grossValueCents: number,
): PortfolioAccountTaxEstimate {
  const taxableGainCents = calculatePositiveContributionGainCents(
    grossValueCents,
    input.transactions,
  );
  const taxOnGain = calculateTaxOnGainEstimate({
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
    accountName: input.accountName,
    confidence: 'low',
    estimatedTaxCents: taxOnGain.estimatedTaxCents,
    grossValueCents,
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

function calculateTaxOnGainEstimate({
  accountKind,
  estimatedAt,
  openedAt,
  taxableGainCents,
  warnings = [],
}: TaxOnGainEstimateInput): TaxOnGainEstimate {
  if (taxableGainCents <= 0) {
    return {
      afterTaxGainCents: taxableGainCents,
      confidence: 'high',
      estimatedTaxCents: 0,
      notEstimableReason: null,
      ruleId: null,
      ruleLabel: 'Aucune fiscalité estimée en l’absence de gain positif',
      status: warnings.length > 0 ? 'partial' : 'estimated',
      taxExplanation: getAccountTaxExplanation(accountKind),
      taxableGainCents,
      warnings,
    };
  }

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.pea) {
    return calculatePeaTaxOnGain({
      estimatedAt,
      openedAt,
      taxableGainCents,
      warnings,
    });
  }

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.lifeInsurance) {
    return calculateLifeInsuranceTaxOnGain({
      estimatedAt,
      openedAt,
      taxableGainCents,
      warnings,
    });
  }

  return calculateFlatTaxOnGain({
    accountKind,
    taxableGainCents,
    warnings,
  });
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
    ? applyRate(taxableGainCents, rule.socialContributionRate)
    : applyRate(taxableGainCents, rule.totalFlatTaxRate);

  return {
    afterTaxGainCents: taxableGainCents - estimatedTaxCents,
    confidence: 'medium',
    estimatedTaxCents,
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
  openedAt,
  taxableGainCents,
  warnings,
}: Omit<TaxOnGainEstimateInput, 'accountKind'> & {
  warnings: string[];
}): TaxOnGainEstimate {
  const isMature = isAccountAtLeastYears(openedAt, 8, estimatedAt);
  const rule = isMature
    ? PORTFOLIO_TAX_RULES.assuranceVieDefault2026After8Years
    : PORTFOLIO_TAX_RULES.assuranceVieDefault2026Pre8Years;
  const estimatedTaxCents = isMature
    ? calculateMatureLifeInsuranceTax(taxableGainCents, rule)
    : applyRate(
        taxableGainCents,
        PORTFOLIO_TAX_RULES.assuranceVieDefault2026Pre8Years.totalFlatTaxRate,
      );

  return {
    afterTaxGainCents: taxableGainCents - estimatedTaxCents,
    confidence: 'medium',
    estimatedTaxCents,
    notEstimableReason: null,
    ruleId: rule.id,
    ruleLabel: isMature
      ? 'Assurance-vie de plus de 8 ans : abattement personne seule puis taxation estimée des gains'
      : 'Assurance-vie de moins de 8 ans : taxation forfaitaire simplifiée des gains',
    status: warnings.length > 0 ? 'partial' : 'estimated',
    taxExplanation: getAccountTaxExplanation(
      PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
    ),
    taxableGainCents,
    warnings: [
      ASSURANCE_VIE_STANDARD_WARNING,
      `Dans cette estimation, l’abattement annuel retenu est de ${formatTaxAllowance(PORTFOLIO_TAX_RULES.assuranceVieDefault2026After8Years.allowanceCents?.single)}, correspondant à une personne seule. Le foyer fiscal et les régimes historiques du contrat ne sont pas encore pris en compte.`,
      ...warnings,
    ],
  };
}

function calculateFlatTaxOnGain({
  accountKind,
  taxableGainCents,
  warnings,
}: Pick<TaxOnGainEstimateInput, 'accountKind' | 'taxableGainCents'> & {
  warnings: string[];
}): TaxOnGainEstimate {
  const rule = PORTFOLIO_TAX_RULES.pfu2026CapitalIncome;
  const estimatedTaxCents = applyRate(taxableGainCents, rule.totalFlatTaxRate);

  return {
    afterTaxGainCents: taxableGainCents - estimatedTaxCents,
    confidence:
      accountKind === PORTFOLIO_ACCOUNT_KINDS.brokerage ? 'medium' : 'low',
    estimatedTaxCents,
    notEstimableReason: null,
    ruleId: rule.id,
    ruleLabel: getFlatTaxRuleLabel(accountKind),
    status: warnings.length > 0 ? 'partial' : 'estimated',
    taxExplanation: getAccountTaxExplanation(accountKind),
    taxableGainCents,
    warnings,
  };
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
  const taxOnGain = calculateTaxOnGainEstimate({
    accountKind: input.accountKind,
    estimatedAt: input.estimatedAt,
    openedAt: input.openedAt,
    taxableGainCents: grossGainCents,
    warnings: getUnrealizedGainReliabilityWarnings(input.unrealizedGainLoss),
  });

  return createUnrealizedGainTaxEstimate({
    accountKind: input.accountKind,
    confidence: taxOnGain.confidence,
    estimatedTaxCents: taxOnGain.estimatedTaxCents,
    grossGainCents,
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
    taxableGainCents: grossGainCents,
    warnings: getUnrealizedGainReliabilityWarnings(input.unrealizedGainLoss),
  });

  return createUnrealizedGainTaxEstimate({
    accountKind: input.accountKind,
    confidence: taxOnGain.confidence,
    estimatedTaxCents: taxOnGain.estimatedTaxCents,
    grossGainCents,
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
  const taxOnGain = calculateTaxOnGainEstimate({
    accountKind: input.accountKind,
    estimatedAt: input.estimatedAt,
    openedAt: input.openedAt,
    taxableGainCents: grossGainCents,
    warnings: getUnrealizedGainReliabilityWarnings(input.unrealizedGainLoss),
  });

  return createUnrealizedGainTaxEstimate({
    accountKind: input.accountKind,
    confidence: taxOnGain.confidence,
    estimatedTaxCents: taxOnGain.estimatedTaxCents,
    grossGainCents,
    ruleId: taxOnGain.ruleId,
    ruleLabel: taxOnGain.ruleLabel,
    status: taxOnGain.status,
    warnings: taxOnGain.warnings,
  });
}

function calculateCryptoUnrealizedGainTaxEstimate(
  input: PortfolioUnrealizedGainTaxEstimateInput,
  grossGainCents: number,
): PortfolioUnrealizedGainTaxEstimate {
  const taxOnGain = calculateTaxOnGainEstimate({
    accountKind: input.accountKind,
    estimatedAt: input.estimatedAt,
    openedAt: input.openedAt,
    taxableGainCents: grossGainCents,
    warnings: [
      CRYPTO_PARTIAL_WARNING,
      ...getUnrealizedGainReliabilityWarnings(input.unrealizedGainLoss),
    ],
  });

  return createUnrealizedGainTaxEstimate({
    accountKind: input.accountKind,
    confidence: taxOnGain.confidence,
    estimatedTaxCents: taxOnGain.estimatedTaxCents,
    grossGainCents,
    ruleId: taxOnGain.ruleId,
    ruleLabel: taxOnGain.ruleLabel,
    status: 'partial',
    warnings: taxOnGain.warnings,
  });
}

function calculateGenericUnrealizedGainTaxEstimate(
  input: PortfolioUnrealizedGainTaxEstimateInput,
  grossGainCents: number,
): PortfolioUnrealizedGainTaxEstimate {
  const taxOnGain = calculateTaxOnGainEstimate({
    accountKind: input.accountKind,
    estimatedAt: input.estimatedAt,
    openedAt: input.openedAt,
    taxableGainCents: grossGainCents,
    warnings: getUnrealizedGainReliabilityWarnings(input.unrealizedGainLoss),
  });

  return createUnrealizedGainTaxEstimate({
    accountKind: input.accountKind,
    confidence: taxOnGain.confidence,
    estimatedTaxCents: taxOnGain.estimatedTaxCents,
    grossGainCents,
    ruleId: taxOnGain.ruleId,
    ruleLabel: taxOnGain.ruleLabel,
    status: 'partial',
    warnings: taxOnGain.warnings,
  });
}

function createUnrealizedGainTaxEstimate({
  accountKind,
  confidence,
  estimatedTaxCents,
  grossGainCents,
  ruleId,
  ruleLabel,
  status,
  warnings,
}: {
  accountKind: PortfolioAccountKind;
  confidence: TaxEstimateConfidence;
  estimatedTaxCents: number;
  grossGainCents: number;
  ruleId: string | null;
  ruleLabel: string;
  status: Extract<TaxEstimateStatus, 'estimated' | 'partial'>;
  warnings: string[];
}): PortfolioUnrealizedGainTaxEstimate {
  return {
    afterTaxGainCents: grossGainCents - estimatedTaxCents,
    confidence,
    estimatedTaxCents,
    grossGainCents,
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
  accountKind: PortfolioAccountKind,
  grossGainCents: number,
): PortfolioUnrealizedGainTaxEstimate {
  return {
    afterTaxGainCents: null,
    confidence: 'low',
    estimatedTaxCents: null,
    grossGainCents,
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
) {
  const allowanceCents = rule.allowanceCents?.single ?? 0;
  const incomeTaxableGainCents = Math.max(0, taxableGainCents - allowanceCents);

  return (
    applyRate(incomeTaxableGainCents, rule.incomeTaxRate) +
    applyRate(taxableGainCents, rule.socialContributionRate)
  );
}

function createZeroTaxEstimate({
  accountKind,
  accountName,
  confidence,
  grossValueCents,
  ruleLabel,
  status,
}: {
  accountKind: PortfolioAccountKind;
  accountName?: string | undefined;
  confidence: TaxEstimateConfidence;
  grossValueCents: number;
  ruleLabel: string;
  status: Extract<TaxEstimateStatus, 'estimated' | 'exempt'>;
}): PortfolioAccountTaxEstimate {
  return {
    afterTaxValueCents: grossValueCents,
    accountName,
    confidence,
    estimatedTaxCents: 0,
    grossValueCents,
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

function calculatePositiveContributionGainCents(
  grossValueCents: number,
  transactions: readonly PortfolioTransactionSummary[],
) {
  const netContributionsCents = moneyAmountToCents(
    calculatePortfolioNetCashContributions(transactions),
  );

  return Math.max(0, grossValueCents - netContributionsCents);
}

function isTaxExemptSavingsAccount(accountKind: PortfolioAccountKind) {
  return (
    accountKind === PORTFOLIO_ACCOUNT_KINDS.livretA ||
    accountKind === PORTFOLIO_ACCOUNT_KINDS.ldds ||
    accountKind === PORTFOLIO_ACCOUNT_KINDS.lep
  );
}

function isNotEstimableAccount(accountKind: PortfolioAccountKind) {
  return (
    accountKind === PORTFOLIO_ACCOUNT_KINDS.per ||
    accountKind === PORTFOLIO_ACCOUNT_KINDS.pee ||
    accountKind === PORTFOLIO_ACCOUNT_KINDS.perco ||
    accountKind === PORTFOLIO_ACCOUNT_KINDS.pel ||
    accountKind === PORTFOLIO_ACCOUNT_KINDS.cel
  );
}

function getNotEstimableRuleLabel(accountKind: PortfolioAccountKind) {
  if (
    accountKind === PORTFOLIO_ACCOUNT_KINDS.pel ||
    accountKind === PORTFOLIO_ACCOUNT_KINDS.cel
  ) {
    return 'PEL/CEL : fiscalité dépendante de la date d’ouverture et de l’âge du plan';
  }

  return 'Fiscalité dépendante du mode de sortie';
}

function getNotEstimableReason(
  accountKind: PortfolioAccountKind,
): TaxEstimateNotEstimableReason {
  if (
    accountKind === PORTFOLIO_ACCOUNT_KINDS.pel ||
    accountKind === PORTFOLIO_ACCOUNT_KINDS.cel
  ) {
    return 'insufficient_history';
  }

  if (
    accountKind === PORTFOLIO_ACCOUNT_KINDS.per ||
    accountKind === PORTFOLIO_ACCOUNT_KINDS.pee ||
    accountKind === PORTFOLIO_ACCOUNT_KINDS.perco
  ) {
    return 'requires_tax_profile';
  }

  return 'unsupported_tax_case';
}

function getNotEstimableWarning(accountKind: PortfolioAccountKind) {
  if (
    accountKind === PORTFOLIO_ACCOUNT_KINDS.pel ||
    accountKind === PORTFOLIO_ACCOUNT_KINDS.cel
  ) {
    return 'Non estimable pour l’instant : la fiscalité dépend de la date d’ouverture et de l’âge du plan.';
  }

  return 'Non estimable pour l’instant : la fiscalité dépend du mode de sortie, des conditions de déblocage et de l’historique fiscal.';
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

  return new Intl.NumberFormat('fr-FR', {
    maximumFractionDigits: 1,
    minimumFractionDigits: 0,
    style: 'percent',
  }).format(rate);
}

function formatTaxAllowance(allowanceCents: number | undefined) {
  if (typeof allowanceCents !== 'number') {
    return 'un abattement configuré';
  }

  return new Intl.NumberFormat('fr-FR', {
    currency: 'EUR',
    maximumFractionDigits: 0,
    minimumFractionDigits: 0,
    style: 'currency',
  }).format(allowanceCents / 100);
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

function applyRate(valueCents: number, rate?: number) {
  return Math.round(valueCents * (rate ?? 0));
}

function moneyAmountToCents(amount: string) {
  const normalizedAmount = amount.trim();
  const isNegative = normalizedAmount.startsWith('-');
  const absoluteAmount = isNegative
    ? normalizedAmount.slice(1)
    : normalizedAmount;
  const [wholePart = '0', decimalPart = ''] = absoluteAmount.split('.');
  const cents =
    Number(wholePart) * 100 + Number((decimalPart + '00').slice(0, 2));

  return isNegative ? -cents : cents;
}
