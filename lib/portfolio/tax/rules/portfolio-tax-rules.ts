/**
 * @fileoverview Versioned French tax-rule configuration used by portfolio
 * after-tax estimates.
 */

/**
 * Official reference attached to a versioned tax rule.
 */
export type PortfolioTaxRuleSourceNote = {
  accessedAt: string;
  label: string;
  url: string;
};

/**
 * Versioned fiscal configuration used by the pure portfolio tax engine.
 */
export type PortfolioTaxRuleConfig = {
  allowanceCents?: {
    couple?: number;
    single?: number;
  };
  effectiveFrom: string;
  effectiveTo?: string;
  id: string;
  incomeTaxRate?: number;
  label: string;
  lifeInsurancePremiumRegimeCutoffDate?: string;
  lifeInsurancePremiumRegimeCutoffDisplay?: string;
  pensionIncomeAllowanceRate?: number;
  perLifeAnnuityTaxableFractions?: readonly {
    taxableFraction: number;
    underAge: number | null;
  }[];
  socialContributionRate?: number;
  sourceNotes: PortfolioTaxRuleSourceNote[];
  totalFlatTaxRate?: number;
};

/**
 * Maintenance issue detected on the versioned fiscal rule registry.
 */
export type PortfolioTaxRuleFreshnessDiagnostic =
  | {
      ageInDays: number;
      kind: 'source_accessed_in_future' | 'source_stale';
      sourceLabel: string;
      sourceUrl: string;
    }
  | {
      daysUntilExpiration: number;
      effectiveTo: string;
      kind: 'rule_expired' | 'rule_expiring';
      ruleId: string;
      ruleLabel: string;
    };

/**
 * Date when the active fiscal source set was last reviewed by maintainers.
 */
export const PORTFOLIO_TAX_RULES_REVIEWED_AT = '2026-05-11';

/**
 * Maximum age accepted for active fiscal source notes before maintainers must
 * review official sources again.
 */
export const PORTFOLIO_TAX_RULE_SOURCE_MAX_AGE_DAYS = 370;

/**
 * Number of days before `effectiveTo` when maintainers should prepare the next
 * rule version.
 */
export const PORTFOLIO_TAX_RULE_EXPIRY_WARNING_DAYS = 45;

const TAX_RULES_ACCESSED_AT = PORTFOLIO_TAX_RULES_REVIEWED_AT;
export const LIFE_INSURANCE_PREMIUM_REGIME_CUTOFF_DATE = '2017-09-27';
export const LIFE_INSURANCE_PREMIUM_REGIME_CUTOFF_DISPLAY = '27/09/2017';

const VALUES_MOBILIERES_SOURCE = {
  accessedAt: TAX_RULES_ACCESSED_AT,
  label: 'Impots.gouv - valeurs mobilières, PFU 2026',
  url: 'https://www.impots.gouv.fr/particulier/questions/jai-des-valeurs-mobilieres-comment-sont-elles-imposees',
} as const;

const CAPITAL_GAINS_SOURCE = {
  accessedAt: TAX_RULES_ACCESSED_AT,
  label: 'Impots.gouv - plus-values mobilières',
  url: 'https://www.impots.gouv.fr/particulier/questions/jai-realise-une-plus-value-mobiliere-comment-est-elle-imposee',
} as const;

const ASSURANCE_VIE_PEA_SOURCE = {
  accessedAt: TAX_RULES_ACCESSED_AT,
  label: 'Impots.gouv - assurance-vie et PEA',
  url: 'https://www.impots.gouv.fr/particulier/lassurance-vie-et-le-pea-0',
} as const;

const ASSURANCE_VIE_POST_2018_SOURCE = {
  accessedAt: TAX_RULES_ACCESSED_AT,
  label: 'Impots.gouv - assurance-vie depuis 2018',
  url: 'https://www.impots.gouv.fr/particulier/questions/jai-effectue-des-retraits-sur-mon-contrat-dassurance-vie-quelles-sont-les',
} as const;

const PEA_WITHDRAWALS_SOURCE = {
  accessedAt: TAX_RULES_ACCESSED_AT,
  label: 'Impots.gouv - retraits PEA',
  url: 'https://www.impots.gouv.fr/particulier/questions/jai-un-plan-depargne-en-actions-pea-les-retraits-sont-ils-imposables',
} as const;

const PEL_CEL_SOURCE = {
  accessedAt: TAX_RULES_ACCESSED_AT,
  label: 'BOFiP - PEL et CEL',
  url: 'https://bofip.impots.gouv.fr/bofip/857-PGP.html/identifiant%3DBOI-RPPM-RCM-10-10-50-20191220',
} as const;

const PEL_IMPOTS_SOURCE = {
  accessedAt: TAX_RULES_ACCESSED_AT,
  label: 'Impots.gouv - imposition des intérêts PEL',
  url: 'https://www.impots.gouv.fr/particulier/questions/dans-quels-cas-les-interets-de-mon-plan-depargne-logement-pel-sont-ils',
} as const;

const CRYPTO_SOURCE = {
  accessedAt: TAX_RULES_ACCESSED_AT,
  label: 'Impots.gouv - cessions d’actifs numériques',
  url: 'https://www.impots.gouv.fr/particulier/questions/comment-declarer-les-plus-ou-moins-values-sur-cessions-dactifs-numeriques',
} as const;

const PEE_SOURCE = {
  accessedAt: TAX_RULES_ACCESSED_AT,
  label: 'Service-Public - fiscalité du PEE',
  url: 'https://www.service-public.fr/particuliers/vosdroits/F2142',
} as const;

const PERCO_SOURCE = {
  accessedAt: TAX_RULES_ACCESSED_AT,
  label: 'Service-Public - fiscalité du PERCO',
  url: 'https://www.service-public.fr/particuliers/vosdroits/F10260',
} as const;

const PER_INDIVIDUAL_SOURCE = {
  accessedAt: TAX_RULES_ACCESSED_AT,
  label: 'Service-Public - fiscalité du PER individuel',
  url: 'https://www.service-public.fr/particuliers/vosdroits/F36526/0',
} as const;

const PER_BOFIP_SOURCE = {
  accessedAt: TAX_RULES_ACCESSED_AT,
  label: 'BOFiP - synthèse du régime d’imposition des PER',
  url: 'https://bofip.impots.gouv.fr/bofip/14911-PGP.html/identifiant%3DBOI-ANNX-000513-20260217',
} as const;

/**
 * All official references considered by the v1 after-tax estimate model.
 */
export const PORTFOLIO_TAX_SOURCE_NOTES = [
  VALUES_MOBILIERES_SOURCE,
  CAPITAL_GAINS_SOURCE,
  ASSURANCE_VIE_PEA_SOURCE,
  ASSURANCE_VIE_POST_2018_SOURCE,
  PEA_WITHDRAWALS_SOURCE,
  PEL_CEL_SOURCE,
  PEL_IMPOTS_SOURCE,
  CRYPTO_SOURCE,
  PEE_SOURCE,
  PERCO_SOURCE,
  PER_INDIVIDUAL_SOURCE,
  PER_BOFIP_SOURCE,
] as const satisfies readonly PortfolioTaxRuleSourceNote[];

/**
 * Versioned 2026 French tax rules used for informational full-liquidation
 * estimates.
 */
export const PORTFOLIO_TAX_RULES = {
  pfu2026CapitalIncome: {
    effectiveFrom: '2026-01-01',
    id: 'PFU_2026_CAPITAL_INCOME',
    incomeTaxRate: 0.128,
    label: 'PFU 2026 sur revenus et plus-values mobilières',
    socialContributionRate: 0.186,
    sourceNotes: [
      VALUES_MOBILIERES_SOURCE,
      CAPITAL_GAINS_SOURCE,
      PEA_WITHDRAWALS_SOURCE,
    ],
    totalFlatTaxRate: 0.314,
  },
  assuranceVieDefault2026Pre8Years: {
    effectiveFrom: '2026-01-01',
    id: 'ASSURANCE_VIE_DEFAULT_2026_PRE_8_YEARS',
    incomeTaxRate: 0.128,
    lifeInsurancePremiumRegimeCutoffDate:
      LIFE_INSURANCE_PREMIUM_REGIME_CUTOFF_DATE,
    lifeInsurancePremiumRegimeCutoffDisplay:
      LIFE_INSURANCE_PREMIUM_REGIME_CUTOFF_DISPLAY,
    label: 'Assurance-vie de moins de 8 ans, hypothèse post-2017',
    socialContributionRate: 0.186,
    sourceNotes: [ASSURANCE_VIE_PEA_SOURCE, ASSURANCE_VIE_POST_2018_SOURCE],
    totalFlatTaxRate: 0.314,
  },
  assuranceVieDefault2026After8Years: {
    allowanceCents: {
      couple: 920000,
      single: 460000,
    },
    effectiveFrom: '2026-01-01',
    id: 'ASSURANCE_VIE_DEFAULT_2026_AFTER_8_YEARS',
    incomeTaxRate: 0.075,
    lifeInsurancePremiumRegimeCutoffDate:
      LIFE_INSURANCE_PREMIUM_REGIME_CUTOFF_DATE,
    lifeInsurancePremiumRegimeCutoffDisplay:
      LIFE_INSURANCE_PREMIUM_REGIME_CUTOFF_DISPLAY,
    label: 'Assurance-vie de plus de 8 ans, abattement annuel',
    socialContributionRate: 0.186,
    sourceNotes: [ASSURANCE_VIE_PEA_SOURCE, ASSURANCE_VIE_POST_2018_SOURCE],
  },
  housingSavingsIncomeTaxExempt2026: {
    effectiveFrom: '2026-01-01',
    id: 'HOUSING_SAVINGS_IR_EXEMPT_2026',
    incomeTaxRate: 0,
    label:
      'PEL/CEL exonéré d’impôt sur le revenu, prélèvements sociaux estimés',
    socialContributionRate: 0.186,
    sourceNotes: [PEL_CEL_SOURCE, PEL_IMPOTS_SOURCE],
  },
  housingSavingsTaxable2026: {
    effectiveFrom: '2026-01-01',
    id: 'HOUSING_SAVINGS_TAXABLE_2026',
    incomeTaxRate: 0.128,
    label: 'PEL/CEL imposable, PFU 2026 estimé',
    socialContributionRate: 0.186,
    sourceNotes: [VALUES_MOBILIERES_SOURCE, PEL_CEL_SOURCE, PEL_IMPOTS_SOURCE],
    totalFlatTaxRate: 0.314,
  },
  employeeSavingsCapitalGain2026: {
    effectiveFrom: '2026-01-01',
    id: 'EMPLOYEE_SAVINGS_CAPITAL_GAIN_2026',
    incomeTaxRate: 0,
    label: 'PEE/PERCO en capital : impôt sur le revenu estimé à 0 €',
    socialContributionRate: 0.172,
    sourceNotes: [PEE_SOURCE, PERCO_SOURCE],
  },
  perCapitalGain2026: {
    effectiveFrom: '2026-01-01',
    id: 'PER_CAPITAL_GAIN_2026',
    incomeTaxRate: 0.128,
    label: 'PER en capital : PFU 2026 estimé sur les gains',
    socialContributionRate: 0.186,
    sourceNotes: [PER_INDIVIDUAL_SOURCE, PER_BOFIP_SOURCE],
    totalFlatTaxRate: 0.314,
  },
  perLifeAnnuity2026: {
    effectiveFrom: '2026-01-01',
    id: 'PER_LIFE_ANNUITY_2026',
    label: 'PER en rente viagère : estimation simplifiée',
    pensionIncomeAllowanceRate: 0.1,
    perLifeAnnuityTaxableFractions: [
      { taxableFraction: 0.7, underAge: 50 },
      { taxableFraction: 0.5, underAge: 60 },
      { taxableFraction: 0.4, underAge: 70 },
      { taxableFraction: 0.3, underAge: null },
    ],
    socialContributionRate: 0.172,
    sourceNotes: [PER_INDIVIDUAL_SOURCE, PER_BOFIP_SOURCE],
  },
} as const satisfies Record<string, PortfolioTaxRuleConfig>;

/**
 * Finds the full versioned configuration for a tax rule id.
 *
 * @param ruleId Versioned rule id returned by a portfolio tax estimate.
 * @returns Full tax rule configuration for that rule, or null.
 */
export function getPortfolioTaxRuleConfig(
  ruleId: string | null | undefined,
): PortfolioTaxRuleConfig | null {
  if (!ruleId) {
    return null;
  }

  return (
    Object.values(PORTFOLIO_TAX_RULES).find(
      (candidate) => candidate.id === ruleId,
    ) ?? null
  );
}

/**
 * Checks whether a versioned fiscal rule is effective on an estimation date.
 *
 * @param rule Versioned fiscal rule configuration.
 * @param estimatedAt Date used for the fiscal estimate.
 * @returns True when the date is inside the rule validity window.
 */
export function isPortfolioTaxRuleEffectiveOn(
  rule: PortfolioTaxRuleConfig,
  estimatedAt: Date,
) {
  const estimateDate = toUtcDateKey(estimatedAt);

  return (
    rule.effectiveFrom <= estimateDate &&
    (!rule.effectiveTo || estimateDate <= rule.effectiveTo)
  );
}

/**
 * Finds the official source notes attached to a tax rule id.
 *
 * @param ruleId Versioned rule id returned by a portfolio tax estimate.
 * @returns Official source notes for that rule, or an empty list.
 */
export function getPortfolioTaxRuleSourceNotes(
  ruleId: string | null | undefined,
): readonly PortfolioTaxRuleSourceNote[] {
  return getPortfolioTaxRuleConfig(ruleId)?.sourceNotes ?? [];
}

/**
 * Checks source review age and rule expiration windows for fiscal governance.
 *
 * @param input Optional check date and thresholds, primarily used by tests and
 * maintenance scripts.
 * @returns Ordered freshness diagnostics for stale sources, future source dates,
 * expired rules, and rules that need a replacement soon.
 */
export function getPortfolioTaxRuleFreshnessDiagnostics(input?: {
  checkedAt?: Date | undefined;
  expiryWarningDays?: number | undefined;
  maxSourceAgeDays?: number | undefined;
  rules?: readonly PortfolioTaxRuleConfig[] | undefined;
  sourceNotes?: readonly PortfolioTaxRuleSourceNote[] | undefined;
}): PortfolioTaxRuleFreshnessDiagnostic[] {
  const checkedAt = input?.checkedAt ?? new Date();
  const sourceNotes = input?.sourceNotes ?? PORTFOLIO_TAX_SOURCE_NOTES;
  const rules: readonly PortfolioTaxRuleConfig[] =
    input?.rules ?? Object.values(PORTFOLIO_TAX_RULES);

  return [
    ...getTaxRuleSourceFreshnessDiagnostics({
      checkedAt,
      maxSourceAgeDays:
        input?.maxSourceAgeDays ?? PORTFOLIO_TAX_RULE_SOURCE_MAX_AGE_DAYS,
      sourceNotes,
    }),
    ...getTaxRuleExpirationDiagnostics({
      checkedAt,
      expiryWarningDays:
        input?.expiryWarningDays ?? PORTFOLIO_TAX_RULE_EXPIRY_WARNING_DAYS,
      rules,
    }),
  ];
}

function getTaxRuleSourceFreshnessDiagnostics({
  checkedAt,
  maxSourceAgeDays,
  sourceNotes,
}: {
  checkedAt: Date;
  maxSourceAgeDays: number;
  sourceNotes: readonly PortfolioTaxRuleSourceNote[];
}): PortfolioTaxRuleFreshnessDiagnostic[] {
  const checkedAtDate = new Date(`${toUtcDateKey(checkedAt)}T00:00:00.000Z`);
  const diagnostics: PortfolioTaxRuleFreshnessDiagnostic[] = [];

  for (const sourceNote of sourceNotes) {
    const ageInDays = getUtcDateDifferenceInDays(
      checkedAtDate,
      sourceNote.accessedAt,
    );

    if (ageInDays < 0) {
      diagnostics.push({
        ageInDays,
        kind: 'source_accessed_in_future',
        sourceLabel: sourceNote.label,
        sourceUrl: sourceNote.url,
      });
      continue;
    }

    if (ageInDays > maxSourceAgeDays) {
      diagnostics.push({
        ageInDays,
        kind: 'source_stale',
        sourceLabel: sourceNote.label,
        sourceUrl: sourceNote.url,
      });
    }
  }

  return diagnostics;
}

function getTaxRuleExpirationDiagnostics({
  checkedAt,
  expiryWarningDays,
  rules,
}: {
  checkedAt: Date;
  expiryWarningDays: number;
  rules: readonly PortfolioTaxRuleConfig[];
}): PortfolioTaxRuleFreshnessDiagnostic[] {
  const checkedAtKey = toUtcDateKey(checkedAt);
  const diagnostics: PortfolioTaxRuleFreshnessDiagnostic[] = [];

  for (const rule of rules) {
    if (!rule.effectiveTo) {
      continue;
    }

    const daysUntilExpiration = getUtcDateDifferenceInDays(
      new Date(`${rule.effectiveTo}T00:00:00.000Z`),
      checkedAtKey,
    );

    if (daysUntilExpiration < 0) {
      diagnostics.push({
        daysUntilExpiration,
        effectiveTo: rule.effectiveTo,
        kind: 'rule_expired',
        ruleId: rule.id,
        ruleLabel: rule.label,
      });
      continue;
    }

    if (daysUntilExpiration <= expiryWarningDays) {
      diagnostics.push({
        daysUntilExpiration,
        effectiveTo: rule.effectiveTo,
        kind: 'rule_expiring',
        ruleId: rule.id,
        ruleLabel: rule.label,
      });
    }
  }

  return diagnostics;
}

function toUtcDateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function getUtcDateDifferenceInDays(endDate: Date, startDateKey: string) {
  const startDate = new Date(`${startDateKey}T00:00:00.000Z`);

  return Math.round(
    (endDate.getTime() - startDate.getTime()) / (24 * 60 * 60 * 1000),
  );
}
