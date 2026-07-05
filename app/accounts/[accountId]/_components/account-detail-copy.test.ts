import { describe, expect, it } from '@jest/globals';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';

import {
  getAccountCalculationEducationCopy,
  getAccountDetailSubjectCopy,
  getAddPortfolioPositionDialogCopy,
  getPortfolioPositionFormCopy,
  getPortfolioValuationFormCopy,
} from './account-detail-copy';

describe('account detail copy policy', () => {
  it('uses balance wording for bank-savings accounts', () => {
    expect(
      getAccountDetailSubjectCopy(PORTFOLIO_ACCOUNT_KINDS.livretA),
    ).toMatchObject({
      capitalizedPlural: 'Soldes',
      fieldLabel: 'Solde concerné',
      plural: 'soldes',
      positionColumnLabel: 'Solde',
    });
    expect(
      getPortfolioValuationFormCopy(PORTFOLIO_ACCOUNT_KINDS.livretA),
    ).toMatchObject({
      rowHeaderLabel: 'Solde',
      selectionDescription: 'Renseignez le solde du compte à la date choisie.',
    });
  });

  it('uses support wording for employee-savings and amount-based wrappers', () => {
    expect(
      getAccountDetailSubjectCopy(PORTFOLIO_ACCOUNT_KINDS.pee),
    ).toMatchObject({
      capitalizedPlural: 'Supports',
      fieldLabel: 'Support concerné',
      plural: 'supports',
      positionColumnLabel: 'Support',
    });
    expect(
      getPortfolioPositionFormCopy(PORTFOLIO_ACCOUNT_KINDS.lifeInsurance),
    ).toMatchObject({
      labelField: 'Nom du support',
      labelPlaceholder: 'Fonds euros Suravenir',
      typeField: 'Type de support',
    });
    expect(
      getAddPortfolioPositionDialogCopy(PORTFOLIO_ACCOUNT_KINDS.per),
    ).toMatchObject({
      title: 'Ajouter un support',
      triggerLabel: 'Ajouter un support',
    });
  });

  it('uses support wording for security accounts', () => {
    expect(
      getAccountDetailSubjectCopy(PORTFOLIO_ACCOUNT_KINDS.brokerage),
    ).toMatchObject({
      capitalizedPlural: 'Supports',
      fieldLabel: 'Support concerné',
      plural: 'supports',
      positionColumnLabel: 'Support',
    });
  });

  it('uses asset wording for crypto accounts', () => {
    expect(
      getAccountDetailSubjectCopy(PORTFOLIO_ACCOUNT_KINDS.crypto),
    ).toMatchObject({
      capitalizedPlural: 'Actifs',
      fieldLabel: 'Actif concerné',
      plural: 'actifs',
      positionColumnLabel: 'Actif',
    });
    expect(
      getPortfolioPositionFormCopy(PORTFOLIO_ACCOUNT_KINDS.crypto),
    ).toMatchObject({
      labelField: 'Nom de l’actif',
      labelPlaceholder: 'Bitcoin',
      typeField: 'Type d’actif',
    });
    expect(
      getAddPortfolioPositionDialogCopy(PORTFOLIO_ACCOUNT_KINDS.crypto),
    ).toMatchObject({
      title: 'Ajouter un actif',
      triggerLabel: 'Ajouter un actif',
    });
    expect(
      getPortfolioValuationFormCopy(PORTFOLIO_ACCOUNT_KINDS.crypto),
    ).toMatchObject({
      rowHeaderLabel: 'Actif',
    });
  });

  it('explains calculations with balance wording for bank savings', () => {
    const copy = getAccountCalculationEducationCopy(
      PORTFOLIO_ACCOUNT_KINDS.livretA,
    );

    expect(copy.operationsTabDescription).toContain('solde relevé');
    expect(copy.operationsTabDescription).toContain('expliquent');
    expect(copy.valuationsTabDescription).toContain('référence du compte');
  });

  it('explains calculations with support-account wording for assurance-vie', () => {
    const copy = getAccountCalculationEducationCopy(
      PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
    );

    expect(copy.operationsTabDescription).toContain('arbitrages');
    expect(copy.operationsTabDescription).toContain('mouvements du compte');
    expect(copy.operationsTabDescription).not.toContain('plan');
    expect(copy.valuationsTabDescription).toContain('valeur des supports');
  });

  it('explains calculations with crypto quantity wording', () => {
    const copy = getAccountCalculationEducationCopy(
      PORTFOLIO_ACCOUNT_KINDS.crypto,
    );

    expect(copy.operationsTabDescription).toContain('quantités crypto');
  });
});
