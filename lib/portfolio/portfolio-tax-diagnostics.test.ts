import { describe, expect, it } from '@jest/globals';

import {
  formatPortfolioTaxMissingInputRequirement,
  getPortfolioTaxMissingInputActions,
  getPortfolioTaxMissingInputHref,
  getPortfolioTaxMissingInputReason,
  getPortfolioTaxNotEstimableReasonText,
} from './portfolio-tax-diagnostics';

describe('portfolio tax diagnostics', () => {
  it('formats missing inputs for short dashboard reasons and method drawers', () => {
    expect(getPortfolioTaxMissingInputReason('missing_cost_basis')).toBe(
      'prix de revient incomplet.',
    );
    expect(
      getPortfolioTaxMissingInputReason('missing_crypto_disposal_history'),
    ).toBe('historique des cessions crypto incomplet.');
    expect(
      getPortfolioTaxMissingInputReason('missing_crypto_liquidation_basis'),
    ).toBe(
      'assiette globale crypto après cessions ou conversions non reconstruite.',
    );
    expect(
      getPortfolioTaxMissingInputReason(
        'missing_employee_savings_availability',
      ),
    ).toBe('date de disponibilité de l’épargne salariale manquante.');
    expect(
      formatPortfolioTaxMissingInputRequirement(
        'missing_crypto_liquidation_basis',
      ),
    ).toBe(
      'assiette globale du portefeuille crypto après cessions ou conversions',
    );
    expect(
      formatPortfolioTaxMissingInputRequirement(
        'missing_life_insurance_premium_history',
      ),
    ).toBe('historique fiscal des versements assurance-vie');
    expect(
      formatPortfolioTaxMissingInputRequirement(
        'missing_employee_savings_availability',
      ),
    ).toBe('date de disponibilité des versements d’épargne salariale');
  });

  it('routes missing settings and account assumptions to the right screens', () => {
    expect(
      getPortfolioTaxMissingInputHref({
        accountId: 'account-1',
        missingInputs: ['missing_marginal_income_tax_rate'],
      }),
    ).toBe('/settings');
    expect(
      getPortfolioTaxMissingInputHref({
        accountId: 'account-1',
        missingInputs: ['missing_exit_mode'],
      }),
    ).toBe('/accounts/account-1#tax-assumptions');
    expect(
      getPortfolioTaxMissingInputHref({
        accountTaxAssumptionsHref: '#tax-assumptions',
        missingInputs: ['missing_per_contribution_split'],
      }),
    ).toBe('#tax-assumptions');
    expect(
      getPortfolioTaxMissingInputHref({
        accountId: 'account-1',
        missingInputs: ['missing_cost_basis'],
      }),
    ).toBe('/accounts/account-1#tax-history');
    expect(
      getPortfolioTaxMissingInputHref({
        accountTaxHistoryHref: '#tax-history',
        missingInputs: ['missing_life_insurance_premium_history'],
      }),
    ).toBe('#tax-history');
    expect(
      getPortfolioTaxMissingInputHref({
        accountId: 'account-1',
        missingInputs: ['missing_crypto_liquidation_basis'],
      }),
    ).toBe('/accounts/account-1#tax-history');
    expect(
      getPortfolioTaxMissingInputHref({
        accountId: 'account-1',
        missingInputs: ['missing_employee_savings_availability'],
      }),
    ).toBe('/accounts/account-1#tax-history');
    expect(
      getPortfolioTaxMissingInputActions({
        accountId: 'account-1',
        missingInputs: [
          'missing_exit_mode',
          'missing_marginal_income_tax_rate',
          'missing_cost_basis',
        ],
      }),
    ).toEqual([
      {
        href: '/accounts/account-1#tax-assumptions',
        label: 'Compte',
      },
      {
        href: '/settings',
        label: 'Profil fiscal',
      },
      {
        href: '/accounts/account-1#tax-history',
        label: 'Historique fiscal',
      },
    ]);
  });

  it('formats fallback non-estimable reasons', () => {
    expect(getPortfolioTaxNotEstimableReasonText('requires_tax_profile')).toBe(
      'Fiscalité dépendante du profil fiscal ou du mode de sortie.',
    );
    expect(getPortfolioTaxNotEstimableReasonText('unsupported_tax_case')).toBe(
      'Fiscalité non modélisée dans cette version.',
    );
    expect(getPortfolioTaxNotEstimableReasonText('insufficient_history')).toBe(
      'Historique insuffisant pour estimer la fiscalité.',
    );
  });
});
