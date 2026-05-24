/**
 * @fileoverview User-facing account tax estimate explanations.
 */

import {
  PORTFOLIO_ACCOUNT_KIND_LABELS,
  PORTFOLIO_ACCOUNT_KINDS,
} from '@/lib/constants/portfolio';
import type { PortfolioAccountKind } from '@/lib/types/portfolio';

import { PORTFOLIO_TAX_RULES } from '../rules/portfolio-tax-rules';
import {
  formatTaxAllowance,
  formatTaxRate,
} from './portfolio-tax-estimate-formatters';
import type { PortfolioTaxExplanation } from './portfolio-tax-estimates';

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

export function getAccountTaxExplanation(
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
