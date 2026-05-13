import { describe, expect, it } from '@jest/globals';

import {
  TAX_ESTIMATE_MISSING_INPUTS,
  type TaxEstimateMissingInput,
  type TaxEstimateNotEstimableReason,
} from './portfolio-tax-estimates';
import {
  formatPortfolioTaxMissingInputRequirement,
  getPortfolioTaxMissingInputActions,
  getPortfolioTaxMissingInputHref,
  getPortfolioTaxMissingInputReason,
  getPortfolioTaxMissingInputReasonSummary,
  getPortfolioTaxNotEstimableReasonText,
} from './portfolio-tax-diagnostics';

describe('portfolio tax diagnostics', () => {
  it('keeps every missing input actionable and readable', () => {
    for (const missingInput of TAX_ESTIMATE_MISSING_INPUTS) {
      expect(getPortfolioTaxMissingInputReason(missingInput)).toMatch(/\.$/);
      expect(
        formatPortfolioTaxMissingInputRequirement(missingInput),
      ).not.toMatch(/^missing_/);
      expect(
        getPortfolioTaxMissingInputHref({
          accountId: 'account-1',
          missingInputs: [missingInput],
        }),
      ).toBeTruthy();
      expect(
        getPortfolioTaxMissingInputActions({
          accountId: 'account-1',
          missingInputs: [missingInput],
        }).length,
      ).toBeGreaterThan(0);
    }
  });

  it('keeps missing input routing grouped without omissions', () => {
    const routedInputs = new Set<TaxEstimateMissingInput>();

    for (const missingInput of TAX_ESTIMATE_MISSING_INPUTS) {
      for (const action of getPortfolioTaxMissingInputActions({
        accountId: 'account-1',
        missingInputs: [missingInput],
      })) {
        expect(action.href).toMatch(/^\/accounts\/account-1#|^\/settings$/);
        expect(action.label).toMatch(
          /^(Compte|Profil fiscal|Historique fiscal)$/,
        );
      }

      routedInputs.add(missingInput);
    }

    expect(routedInputs).toEqual(new Set(TAX_ESTIMATE_MISSING_INPUTS));
  });

  it('formats missing inputs for short dashboard reasons and method drawers', () => {
    expect(getPortfolioTaxMissingInputReason('missing_cost_basis')).toBe(
      'prix de revient incomplet.',
    );
    expect(
      getPortfolioTaxMissingInputReason('missing_fiscal_history_cost_basis'),
    ).toBe('historique fiscal avec prix de revient incomplet.');
    expect(
      formatPortfolioTaxMissingInputRequirement(
        'missing_fiscal_history_cost_basis',
      ),
    ).toBe('prix de revient complet dans l’historique fiscal');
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

  it('summarizes every missing input when several data points are missing', () => {
    expect(getPortfolioTaxMissingInputReasonSummary([])).toBeNull();
    expect(
      getPortfolioTaxMissingInputReasonSummary(['missing_exit_mode']),
    ).toBe('mode de sortie inconnu.');
    expect(
      getPortfolioTaxMissingInputReasonSummary([
        'missing_exit_mode',
        'missing_tax_profile',
        'missing_cost_basis',
      ]),
    ).toBe(
      'Données à compléter : mode de sortie, profil fiscal du foyer et prix de revient complet.',
    );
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
    const reasons = [
      [
        'insufficient_history',
        'Historique fiscal incomplet pour estimer la fiscalité.',
      ],
      [
        'requires_tax_profile',
        'Profil fiscal ou mode de sortie nécessaire pour estimer la fiscalité.',
      ],
      [
        'unsupported_tax_case',
        'Cas fiscal non couvert par l’estimation actuelle.',
      ],
    ] satisfies [TaxEstimateNotEstimableReason, string][];

    for (const [reason, label] of reasons) {
      expect(getPortfolioTaxNotEstimableReasonText(reason)).toBe(label);
    }
  });
});
