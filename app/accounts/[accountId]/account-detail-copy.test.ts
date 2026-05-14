import { describe, expect, it } from '@jest/globals';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';

import {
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

  it('uses position wording for security and crypto accounts', () => {
    expect(
      getAccountDetailSubjectCopy(PORTFOLIO_ACCOUNT_KINDS.brokerage),
    ).toMatchObject({
      capitalizedPlural: 'Positions',
      fieldLabel: 'Position concernée',
      plural: 'positions',
      positionColumnLabel: 'Position',
    });
    expect(
      getPortfolioPositionFormCopy(PORTFOLIO_ACCOUNT_KINDS.crypto),
    ).toMatchObject({
      labelField: 'Nom de la position',
      labelPlaceholder: 'Bitcoin',
      typeField: 'Type de position',
    });
  });
});
