import { describe, expect, it } from '@jest/globals';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
} from '@/lib/constants/portfolio';
import { getTodayDateOnlyString } from '@/lib/validation/date-only';
import {
  ARCHIVE_PORTFOLIO_ACCOUNT_FORM_ERRORS,
  CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS,
  CREATE_PORTFOLIO_POSITION_FORM_ERRORS,
  DELETE_PORTFOLIO_ACCOUNT_FORM_ERRORS,
  DELETE_PORTFOLIO_POSITION_FORM_ERRORS,
  RESTORE_PORTFOLIO_ACCOUNT_FORM_ERRORS,
  UPDATE_PORTFOLIO_ACCOUNT_FORM_ERRORS,
  UPDATE_PORTFOLIO_POSITION_FORM_ERRORS,
  parseArchivePortfolioAccountFormData,
  parseCreatePortfolioAccountFormData,
  parseCreatePortfolioPositionFormData,
  parseDeletePortfolioAccountFormData,
  parseDeletePortfolioPositionFormData,
  parseRestorePortfolioAccountFormData,
  parseUpdatePortfolioAccountFormData,
  parseUpdatePortfolioPositionFormData,
} from '@/lib/validation/portfolio';

describe('portfolio account form validation', () => {
  it('rejects a missing name', () => {
    const formData = new FormData();
    formData.set('kind', PORTFOLIO_ACCOUNT_KINDS.pea);
    formData.set('name', '   ');
    formData.set('openedAt', '2021-04-12');

    expect(parseCreatePortfolioAccountFormData(formData)).toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.missingName,
    });
  });

  it('rejects an invalid account kind', () => {
    const formData = new FormData();
    formData.set('name', 'PEA principal');
    formData.set('kind', 'BANK_TERM_DEPOSIT');
    formData.set('openedAt', '2021-04-12');

    expect(parseCreatePortfolioAccountFormData(formData)).toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.invalidKind,
    });
  });

  it.each([
    ['PEA-PME', PORTFOLIO_ACCOUNT_KINDS.peaPme],
    ['PER retraite', PORTFOLIO_ACCOUNT_KINDS.per],
    ['PEE entreprise', PORTFOLIO_ACCOUNT_KINDS.pee],
    ['PERCO collectif', PORTFOLIO_ACCOUNT_KINDS.perco],
    ['Livret A', PORTFOLIO_ACCOUNT_KINDS.livretA],
    ['LDDS', PORTFOLIO_ACCOUNT_KINDS.ldds],
    ['LEP', PORTFOLIO_ACCOUNT_KINDS.lep],
    ['PEL', PORTFOLIO_ACCOUNT_KINDS.pel],
    ['CEL', PORTFOLIO_ACCOUNT_KINDS.cel],
    ['Autre épargne bancaire', PORTFOLIO_ACCOUNT_KINDS.bankSavingsOther],
  ])('accepts %s as an account kind', (name, kind) => {
    const formData = new FormData();
    formData.set('name', name);
    formData.set('kind', kind);
    formData.set('openedAt', '2021-04-12');

    expect(parseCreatePortfolioAccountFormData(formData)).toEqual({
      ok: true,
      data: {
        name,
        kind,
        institution: undefined,
        openedAt: '2021-04-12',
      },
    });
  });

  it('accepts a term deposit account with contract conditions', () => {
    const formData = new FormData();
    formData.set('name', 'Compte à terme');
    formData.set('kind', PORTFOLIO_ACCOUNT_KINDS.termDeposit);
    formData.set('openedAt', '2026-01-15');
    formData.set('termDepositPrincipalAmount', '10000,50');
    formData.set('termDepositAnnualGrossRate', '3,25');
    formData.set('termDepositMaturityDate', '2028-01-15');
    formData.set('termDepositInterestPaymentFrequency', 'AT_MATURITY');
    formData.set(
      'termDepositEarlyWithdrawalTerms',
      'Retrait soumis aux conditions de la banque.',
    );

    expect(parseCreatePortfolioAccountFormData(formData)).toEqual({
      ok: true,
      data: {
        name: 'Compte à terme',
        kind: PORTFOLIO_ACCOUNT_KINDS.termDeposit,
        institution: undefined,
        openedAt: '2026-01-15',
        termDepositContract: {
          annualGrossRateBps: 325,
          earlyWithdrawalTerms: 'Retrait soumis aux conditions de la banque.',
          interestPaymentDetails: undefined,
          interestPaymentFrequency: 'AT_MATURITY',
          maturityDate: '2028-01-15',
          principalAmount: '10000.50',
        },
      },
    });
  });

  it('rejects a term deposit account without contract conditions', () => {
    const formData = new FormData();
    formData.set('name', 'Compte à terme');
    formData.set('kind', PORTFOLIO_ACCOUNT_KINDS.termDeposit);
    formData.set('openedAt', '2026-01-15');

    expect(parseCreatePortfolioAccountFormData(formData)).toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.invalidTermDepositPrincipalAmount,
    });
  });

  it('rejects a term deposit maturity date before the opening date', () => {
    const formData = new FormData();
    formData.set('name', 'Compte à terme');
    formData.set('kind', PORTFOLIO_ACCOUNT_KINDS.termDeposit);
    formData.set('openedAt', '2026-01-15');
    formData.set('termDepositPrincipalAmount', '10000');
    formData.set('termDepositAnnualGrossRate', '3,25');
    formData.set('termDepositMaturityDate', '2026-01-14');
    formData.set('termDepositInterestPaymentFrequency', 'AT_MATURITY');

    expect(parseCreatePortfolioAccountFormData(formData)).toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.invalidTermDepositMaturityBeforeOpening,
    });
  });

  it('requires details when term deposit interest payment is set to other', () => {
    const formData = new FormData();
    formData.set('name', 'Compte à terme');
    formData.set('kind', PORTFOLIO_ACCOUNT_KINDS.termDeposit);
    formData.set('openedAt', '2026-01-15');
    formData.set('termDepositPrincipalAmount', '10000');
    formData.set('termDepositAnnualGrossRate', '3,25');
    formData.set('termDepositMaturityDate', '2028-01-15');
    formData.set('termDepositInterestPaymentFrequency', 'OTHER');

    expect(parseCreatePortfolioAccountFormData(formData)).toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.invalidTermDepositInterestPaymentDetails,
    });
  });

  it('ignores term deposit fields for other account kinds', () => {
    const formData = new FormData();
    formData.set('name', 'Livret A');
    formData.set('kind', PORTFOLIO_ACCOUNT_KINDS.livretA);
    formData.set('openedAt', '2021-04-12');
    formData.set('termDepositPrincipalAmount', '10000');

    expect(parseCreatePortfolioAccountFormData(formData)).toEqual({
      ok: true,
      data: {
        name: 'Livret A',
        kind: PORTFOLIO_ACCOUNT_KINDS.livretA,
        institution: undefined,
        openedAt: '2021-04-12',
      },
    });
  });

  it('rejects an excessively long institution', () => {
    const formData = new FormData();
    formData.set('name', 'PEA principal');
    formData.set('kind', PORTFOLIO_ACCOUNT_KINDS.pea);
    formData.set('institution', 'a'.repeat(121));
    formData.set('openedAt', '2021-04-12');

    expect(parseCreatePortfolioAccountFormData(formData)).toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.institutionTooLong,
    });
  });

  it('rejects an invalid account opening date', () => {
    const formData = new FormData();
    formData.set('name', 'PEA principal');
    formData.set('kind', PORTFOLIO_ACCOUNT_KINDS.pea);
    formData.set('openedAt', '2026-99-01');

    expect(parseCreatePortfolioAccountFormData(formData)).toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.invalidOpenedAt,
    });
  });

  it('rejects an impossible account opening date', () => {
    const formData = new FormData();
    formData.set('name', 'PEA principal');
    formData.set('kind', PORTFOLIO_ACCOUNT_KINDS.pea);
    formData.set('openedAt', '2026-02-31');

    expect(parseCreatePortfolioAccountFormData(formData)).toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.invalidOpenedAt,
    });
  });

  it('rejects a missing account opening date', () => {
    const formData = new FormData();
    formData.set('name', 'PEA principal');
    formData.set('kind', PORTFOLIO_ACCOUNT_KINDS.pea);

    expect(parseCreatePortfolioAccountFormData(formData)).toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.invalidOpenedAt,
    });
  });

  it('rejects a future account opening date on creation', () => {
    const formData = new FormData();
    formData.set('name', 'PEA principal');
    formData.set('kind', PORTFOLIO_ACCOUNT_KINDS.pea);
    formData.set('openedAt', getFutureDateOnlyString());

    expect(parseCreatePortfolioAccountFormData(formData)).toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.futureOpenedAt,
    });
  });

  it('normalizes a valid account update payload', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('name', '  PEA principal  ');
    formData.set('kind', PORTFOLIO_ACCOUNT_KINDS.pea);
    formData.set('institution', '  Boursobank  ');
    formData.set('openedAt', '2021-04-12');

    expect(parseUpdatePortfolioAccountFormData(formData)).toEqual({
      ok: true,
      data: {
        accountId: 'account-1',
        name: 'PEA principal',
        kind: PORTFOLIO_ACCOUNT_KINDS.pea,
        institution: 'Boursobank',
        openedAt: '2021-04-12',
      },
    });
  });

  it('rejects a missing account id on update', () => {
    const formData = new FormData();
    formData.set('name', 'PEA principal');
    formData.set('kind', PORTFOLIO_ACCOUNT_KINDS.pea);

    expect(parseUpdatePortfolioAccountFormData(formData)).toEqual({
      ok: false,
      code: UPDATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.invalidAccountId,
    });
  });

  it('rejects a missing account opening date on update', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('name', 'PEA principal');
    formData.set('kind', PORTFOLIO_ACCOUNT_KINDS.pea);

    expect(parseUpdatePortfolioAccountFormData(formData)).toEqual({
      ok: false,
      code: UPDATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.invalidOpenedAt,
    });
  });

  it('rejects a future account opening date on update', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('name', 'PEA principal');
    formData.set('kind', PORTFOLIO_ACCOUNT_KINDS.pea);
    formData.set('openedAt', getFutureDateOnlyString());

    expect(parseUpdatePortfolioAccountFormData(formData)).toEqual({
      ok: false,
      code: UPDATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.futureOpenedAt,
    });
  });

  it('rejects a missing account id on archive', () => {
    const formData = new FormData();

    expect(parseArchivePortfolioAccountFormData(formData)).toEqual({
      ok: false,
      code: ARCHIVE_PORTFOLIO_ACCOUNT_FORM_ERRORS.invalidAccountId,
    });
  });

  it('rejects a missing account id on restore', () => {
    const formData = new FormData();

    expect(parseRestorePortfolioAccountFormData(formData)).toEqual({
      ok: false,
      code: RESTORE_PORTFOLIO_ACCOUNT_FORM_ERRORS.invalidAccountId,
    });
  });

  it('rejects a missing account id on delete', () => {
    const formData = new FormData();

    expect(parseDeletePortfolioAccountFormData(formData)).toEqual({
      ok: false,
      code: DELETE_PORTFOLIO_ACCOUNT_FORM_ERRORS.invalidAccountId,
    });
  });

  it('normalizes a valid account delete payload', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('confirmationName', '  Compte erreur  ');

    expect(parseDeletePortfolioAccountFormData(formData)).toEqual({
      ok: true,
      data: {
        accountId: 'account-1',
        confirmationName: 'Compte erreur',
      },
    });
  });
});

function getFutureDateOnlyString() {
  const futureDate = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);

  return getTodayDateOnlyString({ now: futureDate });
}

describe('portfolio position form validation', () => {
  it('rejects a missing label', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('assetType', PORTFOLIO_POSITION_ASSET_TYPES.stock);
    formData.set('label', '   ');

    expect(parseCreatePortfolioPositionFormData(formData)).toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_POSITION_FORM_ERRORS.missingLabel,
    });
  });

  it('rejects an invalid asset type', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('assetType', 'REAL_ESTATE');
    formData.set('label', 'Air Liquide');

    expect(parseCreatePortfolioPositionFormData(formData)).toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidAssetType,
    });
  });

  it('rejects an invalid isin', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('assetType', PORTFOLIO_POSITION_ASSET_TYPES.stock);
    formData.set('label', 'Air Liquide');
    formData.set('isin', 'ABC');

    expect(parseCreatePortfolioPositionFormData(formData)).toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidIsin,
    });
  });

  it('accepts explicit French fund asset types', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('assetType', PORTFOLIO_POSITION_ASSET_TYPES.euroFund);
    formData.set('label', 'Fonds euros Suravenir');
    formData.set('fundProvider', 'Suravenir');

    expect(parseCreatePortfolioPositionFormData(formData)).toEqual({
      ok: true,
      data: {
        accountId: 'account-1',
        assetType: PORTFOLIO_POSITION_ASSET_TYPES.euroFund,
        fundProvider: 'Suravenir',
        isin: undefined,
        label: 'Fonds euros Suravenir',
        symbol: undefined,
      },
    });
  });

  it('accepts fund asset types without management company metadata', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('assetType', PORTFOLIO_POSITION_ASSET_TYPES.opcvm);
    formData.set('label', 'OPCVM flexible');

    expect(parseCreatePortfolioPositionFormData(formData)).toEqual({
      ok: true,
      data: {
        accountId: 'account-1',
        assetType: PORTFOLIO_POSITION_ASSET_TYPES.opcvm,
        isin: undefined,
        label: 'OPCVM flexible',
        symbol: undefined,
      },
    });
  });

  it('accepts SCPI metadata as optional at form-parser level', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('assetType', PORTFOLIO_POSITION_ASSET_TYPES.scpi);
    formData.set('label', 'SCPI Corum Origin');
    formData.set('scpiSharePrice', '1135');

    expect(parseCreatePortfolioPositionFormData(formData)).toEqual({
      ok: true,
      data: {
        accountId: 'account-1',
        assetType: PORTFOLIO_POSITION_ASSET_TYPES.scpi,
        isin: undefined,
        label: 'SCPI Corum Origin',
        scpiSharePrice: '1135',
        symbol: undefined,
      },
    });
  });

  it('rejects missing required bond metadata on update', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('positionId', 'position-1');
    formData.set('assetType', PORTFOLIO_POSITION_ASSET_TYPES.bond);
    formData.set('label', 'OAT 2034');
    formData.set('bondIssuer', 'État français');
    formData.set('bondNominalValue', '1000');
    formData.set('bondCouponRate', '3.25');

    expect(parseUpdatePortfolioPositionFormData(formData)).toEqual({
      ok: false,
      code: UPDATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidMetadata,
    });
  });

  it('accepts crypto metadata as optional', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('assetType', PORTFOLIO_POSITION_ASSET_TYPES.crypto);
    formData.set('label', 'Bitcoin');

    expect(parseCreatePortfolioPositionFormData(formData)).toEqual({
      ok: true,
      data: {
        accountId: 'account-1',
        assetType: PORTFOLIO_POSITION_ASSET_TYPES.crypto,
        isin: undefined,
        label: 'Bitcoin',
        symbol: undefined,
      },
    });
  });

  it('normalizes type-specific position metadata', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('assetType', PORTFOLIO_POSITION_ASSET_TYPES.bond);
    formData.set('label', 'Obligation État français');
    formData.set('bondIssuer', '  État français  ');
    formData.set('bondNominalValue', '1000,50');
    formData.set('bondCouponRate', '3,125');
    formData.set('bondMaturityDate', '2032-05-07');

    expect(parseCreatePortfolioPositionFormData(formData)).toEqual({
      ok: true,
      data: {
        accountId: 'account-1',
        assetType: PORTFOLIO_POSITION_ASSET_TYPES.bond,
        bondCouponRate: '3.125',
        bondIssuer: 'État français',
        bondMaturityDate: '2032-05-07',
        bondNominalValue: '1000.50',
        isin: undefined,
        label: 'Obligation État français',
        symbol: undefined,
      },
    });
  });

  it('rejects invalid type-specific metadata', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('assetType', PORTFOLIO_POSITION_ASSET_TYPES.bond);
    formData.set('label', 'Obligation');
    formData.set('bondCouponRate', '120');

    expect(parseCreatePortfolioPositionFormData(formData)).toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidMetadata,
    });
  });

  it('normalizes a valid position update payload', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('positionId', 'position-1');
    formData.set('label', '  Air Liquide  ');
    formData.set('assetType', PORTFOLIO_POSITION_ASSET_TYPES.stock);
    formData.set('symbol', '  AI  ');
    formData.set('isin', ' fr0000120073 ');

    expect(parseUpdatePortfolioPositionFormData(formData)).toEqual({
      ok: true,
      data: {
        accountId: 'account-1',
        positionId: 'position-1',
        label: 'Air Liquide',
        assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
        symbol: 'AI',
        isin: 'FR0000120073',
      },
    });
  });

  it('rejects a missing position id on update', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('label', 'Air Liquide');
    formData.set('assetType', PORTFOLIO_POSITION_ASSET_TYPES.stock);

    expect(parseUpdatePortfolioPositionFormData(formData)).toEqual({
      ok: false,
      code: UPDATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidPositionId,
    });
  });

  it('rejects a missing position id on delete', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');

    expect(parseDeletePortfolioPositionFormData(formData)).toEqual({
      ok: false,
      code: DELETE_PORTFOLIO_POSITION_FORM_ERRORS.invalidPositionId,
    });
  });
});
