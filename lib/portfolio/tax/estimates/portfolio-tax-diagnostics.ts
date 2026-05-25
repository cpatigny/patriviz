/**
 * @fileoverview User-facing diagnostics for portfolio tax estimate gaps.
 */

import { APP_ROUTES, getAccountRoute } from '@/lib/constants/routes';

import type {
  TaxEstimateMissingInput,
  TaxEstimateNotEstimableReason,
} from './portfolio-tax-estimate-contracts';

const TAX_ASSUMPTIONS_MISSING_INPUTS = new Set<TaxEstimateMissingInput>([
  'missing_exit_mode',
  'missing_per_annuity_start_age',
  'missing_per_annuity_type',
  'missing_per_contribution_split',
  'missing_tax_profile',
]);

const TAX_HISTORY_MISSING_INPUTS = new Set<TaxEstimateMissingInput>([
  'missing_cost_basis',
  'missing_fiscal_history_cost_basis',
  'missing_crypto_disposal_history',
  'missing_crypto_liquidation_basis',
  'missing_employee_savings_availability',
  'missing_life_insurance_premium_history',
]);

const TAX_MISSING_INPUT_REASONS = {
  missing_cost_basis: 'prix de revient incomplet.',
  missing_fiscal_history_cost_basis:
    'historique fiscal avec prix de revient incomplet.',
  missing_crypto_disposal_history: 'historique des cessions crypto incomplet.',
  missing_crypto_liquidation_basis:
    'assiette globale crypto après cessions ou conversions non reconstruite.',
  missing_employee_savings_availability:
    'date de disponibilité de l’épargne salariale manquante.',
  missing_exit_mode: 'mode de sortie inconnu.',
  missing_life_insurance_premium_history:
    'historique fiscal du contrat incomplet.',
  missing_marginal_income_tax_rate: 'taux marginal d’imposition non renseigné.',
  missing_per_annuity_start_age:
    'âge au premier versement de la rente PER non renseigné.',
  missing_per_annuity_type: 'type de rente PER non renseigné.',
  missing_per_contribution_split: 'répartition des versements PER inconnue.',
  missing_tax_profile: 'foyer fiscal non renseigné.',
} as const satisfies Record<TaxEstimateMissingInput, string>;

const TAX_MISSING_INPUT_REQUIREMENTS = {
  missing_cost_basis: 'prix de revient complet',
  missing_fiscal_history_cost_basis:
    'prix de revient complet dans l’historique fiscal',
  missing_crypto_disposal_history: 'historique complet des cessions crypto',
  missing_crypto_liquidation_basis:
    'assiette globale du portefeuille crypto après cessions ou conversions',
  missing_employee_savings_availability:
    'date de disponibilité des versements d’épargne salariale',
  missing_exit_mode: 'mode de sortie',
  missing_life_insurance_premium_history:
    'historique fiscal des versements assurance-vie',
  missing_marginal_income_tax_rate: 'taux marginal d’imposition',
  missing_per_annuity_start_age: 'âge au premier versement de rente PER',
  missing_per_annuity_type: 'type de rente PER',
  missing_per_contribution_split: 'part des versements PER déduits',
  missing_tax_profile: 'profil fiscal du foyer',
} as const satisfies Record<TaxEstimateMissingInput, string>;

export type PortfolioTaxMissingInputAction = {
  href: string;
  label: string;
};

/**
 * Formats the short dashboard reason for one missing tax input.
 *
 * @param missingInput Structured missing input returned by a tax estimate.
 * @returns Short sentence fragment, or null when no input is provided.
 */
export function getPortfolioTaxMissingInputReason(
  missingInput: TaxEstimateMissingInput | undefined,
): string | null {
  return missingInput ? TAX_MISSING_INPUT_REASONS[missingInput] : null;
}

/**
 * Formats a concise reason covering every missing tax input on an estimate.
 *
 * @param missingInputs Structured missing inputs returned by a tax estimate.
 * @returns A short diagnostic sentence, or null when no input is missing.
 */
export function getPortfolioTaxMissingInputReasonSummary(
  missingInputs: readonly TaxEstimateMissingInput[],
): string | null {
  if (missingInputs.length === 0) {
    return null;
  }

  if (missingInputs.length === 1) {
    return getPortfolioTaxMissingInputReason(missingInputs[0]);
  }

  const requirements = missingInputs.map(
    formatPortfolioTaxMissingInputRequirement,
  );

  return `Données à compléter : ${formatRequirementList(requirements)}.`;
}

/**
 * Formats the method-drawer label for one missing tax input.
 *
 * @param missingInput Structured missing input returned by a tax estimate.
 * @returns Human-readable required data label.
 */
export function formatPortfolioTaxMissingInputRequirement(
  missingInput: TaxEstimateMissingInput,
): string {
  return TAX_MISSING_INPUT_REQUIREMENTS[missingInput];
}

/**
 * Formats a fallback reason when no structured missing input is available.
 *
 * @param reason Structured not-estimable reason returned by a tax estimate.
 * @returns User-facing fallback reason.
 */
export function getPortfolioTaxNotEstimableReasonText(
  reason: TaxEstimateNotEstimableReason | null,
): string {
  if (reason === 'requires_tax_profile') {
    return 'Profil fiscal ou mode de sortie nécessaire pour estimer la fiscalité.';
  }

  if (reason === 'unsupported_tax_case') {
    return 'Cas fiscal non couvert par l’estimation actuelle.';
  }

  return 'Historique fiscal incomplet pour estimer la fiscalité.';
}

/**
 * Resolves the best link for completing missing tax data.
 *
 * @param input Account id and missing inputs attached to a tax estimate.
 * @returns Route to settings or account assumptions, or null when no link fits.
 */
export function getPortfolioTaxMissingInputHref(input: {
  accountId?: string | undefined;
  accountTaxHistoryHref?: string | undefined;
  accountTaxAssumptionsHref?: string | undefined;
  missingInputs: readonly TaxEstimateMissingInput[];
}): string | null {
  return getPortfolioTaxMissingInputActions(input)[0]?.href ?? null;
}

/**
 * Resolves every useful correction link for missing tax data.
 *
 * @param input Account id and missing inputs attached to a tax estimate.
 * @returns Ordered unique action links for profile, account assumptions, and fiscal history.
 */
export function getPortfolioTaxMissingInputActions(input: {
  accountId?: string | undefined;
  accountTaxHistoryHref?: string | undefined;
  accountTaxAssumptionsHref?: string | undefined;
  missingInputs: readonly TaxEstimateMissingInput[];
}): PortfolioTaxMissingInputAction[] {
  const actions: PortfolioTaxMissingInputAction[] = [];

  if (
    input.missingInputs.some((missingInput) =>
      TAX_ASSUMPTIONS_MISSING_INPUTS.has(missingInput),
    )
  ) {
    const href =
      input.accountTaxAssumptionsHref ??
      (input.accountId
        ? `${getAccountRoute(input.accountId)}#tax-assumptions`
        : null);

    if (href) {
      actions.push({ href, label: 'Compte' });
    }
  }

  if (input.missingInputs.includes('missing_marginal_income_tax_rate')) {
    actions.push({ href: APP_ROUTES.settings, label: 'Profil fiscal' });
  }

  if (
    input.missingInputs.some((missingInput) =>
      TAX_HISTORY_MISSING_INPUTS.has(missingInput),
    )
  ) {
    const href =
      input.accountTaxHistoryHref ??
      (input.accountId
        ? `${getAccountRoute(input.accountId)}#tax-history`
        : null);

    if (href) {
      actions.push({ href, label: 'Historique fiscal' });
    }
  }

  return deduplicateTaxMissingInputActions(actions);
}

function deduplicateTaxMissingInputActions(
  actions: readonly PortfolioTaxMissingInputAction[],
): PortfolioTaxMissingInputAction[] {
  const seenHrefs = new Set<string>();

  return actions.filter((action) => {
    if (seenHrefs.has(action.href)) {
      return false;
    }

    seenHrefs.add(action.href);
    return true;
  });
}

function formatRequirementList(requirements: readonly string[]) {
  if (requirements.length <= 1) {
    return requirements[0] ?? '';
  }

  return `${requirements.slice(0, -1).join(', ')} et ${requirements.at(-1)}`;
}
