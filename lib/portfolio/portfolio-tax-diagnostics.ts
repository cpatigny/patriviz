/**
 * @fileoverview User-facing diagnostics for portfolio tax estimate gaps.
 */

import { APP_ROUTES, getAccountRoute } from '@/lib/constants/routes';

import type {
  TaxEstimateMissingInput,
  TaxEstimateNotEstimableReason,
} from './portfolio-tax-estimates';

const TAX_ASSUMPTIONS_MISSING_INPUTS = new Set<TaxEstimateMissingInput>([
  'missing_exit_mode',
  'missing_per_annuity_start_age',
  'missing_per_annuity_type',
  'missing_per_contribution_split',
  'missing_tax_profile',
]);

const TAX_HISTORY_MISSING_INPUTS = new Set<TaxEstimateMissingInput>([
  'missing_cost_basis',
  'missing_crypto_disposal_history',
  'missing_crypto_liquidation_basis',
  'missing_life_insurance_premium_history',
]);

/**
 * Formats the short dashboard reason for one missing tax input.
 *
 * @param missingInput Structured missing input returned by a tax estimate.
 * @returns Short sentence fragment, or null when no input is provided.
 */
export function getPortfolioTaxMissingInputReason(
  missingInput: TaxEstimateMissingInput | undefined,
): string | null {
  switch (missingInput) {
    case 'missing_cost_basis':
      return 'prix de revient incomplet.';
    case 'missing_crypto_disposal_history':
      return 'historique des cessions crypto incomplet.';
    case 'missing_crypto_liquidation_basis':
      return 'assiette globale crypto après cessions ou conversions non reconstruite.';
    case 'missing_exit_mode':
      return 'mode de sortie inconnu.';
    case 'missing_life_insurance_premium_history':
      return 'historique fiscal du contrat incomplet.';
    case 'missing_marginal_income_tax_rate':
      return 'taux marginal d’imposition non renseigné.';
    case 'missing_per_annuity_start_age':
      return 'âge au premier versement de la rente PER non renseigné.';
    case 'missing_per_annuity_type':
      return 'type de rente PER non renseigné.';
    case 'missing_per_contribution_split':
      return 'répartition des versements PER inconnue.';
    case 'missing_tax_profile':
      return 'foyer fiscal non renseigné.';
    case undefined:
      return null;
  }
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
  switch (missingInput) {
    case 'missing_cost_basis':
      return 'prix de revient complet';
    case 'missing_crypto_disposal_history':
      return 'historique complet des cessions crypto';
    case 'missing_crypto_liquidation_basis':
      return 'assiette globale du portefeuille crypto après cessions ou conversions';
    case 'missing_exit_mode':
      return 'mode de sortie';
    case 'missing_life_insurance_premium_history':
      return 'historique fiscal des versements assurance-vie';
    case 'missing_marginal_income_tax_rate':
      return 'taux marginal d’imposition';
    case 'missing_per_annuity_start_age':
      return 'âge au premier versement de rente PER';
    case 'missing_per_annuity_type':
      return 'type de rente PER';
    case 'missing_per_contribution_split':
      return 'part des versements PER déduits';
    case 'missing_tax_profile':
      return 'profil fiscal du foyer';
  }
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
    return 'Fiscalité dépendante du profil fiscal ou du mode de sortie.';
  }

  if (reason === 'unsupported_tax_case') {
    return 'Fiscalité non modélisée dans cette version.';
  }

  return 'Historique insuffisant pour estimer la fiscalité.';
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
  if (input.missingInputs.includes('missing_marginal_income_tax_rate')) {
    return APP_ROUTES.settings;
  }

  if (
    input.missingInputs.some((missingInput) =>
      TAX_ASSUMPTIONS_MISSING_INPUTS.has(missingInput),
    )
  ) {
    if (input.accountTaxAssumptionsHref) {
      return input.accountTaxAssumptionsHref;
    }

    return input.accountId
      ? `${getAccountRoute(input.accountId)}#tax-assumptions`
      : null;
  }

  if (
    input.missingInputs.some((missingInput) =>
      TAX_HISTORY_MISSING_INPUTS.has(missingInput),
    )
  ) {
    if (input.accountTaxHistoryHref) {
      return input.accountTaxHistoryHref;
    }

    return input.accountId
      ? `${getAccountRoute(input.accountId)}#tax-history`
      : null;
  }

  return null;
}
