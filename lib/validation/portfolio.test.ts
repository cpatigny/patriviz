import { describe, expect, it } from '@jest/globals';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
} from '@/lib/constants/portfolio';
import {
  CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS,
  CREATE_PORTFOLIO_POSITION_FORM_ERRORS,
  parseCreatePortfolioAccountFormData,
  parseCreatePortfolioPositionFormData,
} from '@/lib/validation/portfolio';

describe('portfolio account form validation', () => {
  it('rejects a missing name', () => {
    const formData = new FormData();
    formData.set('kind', PORTFOLIO_ACCOUNT_KINDS.pea);
    formData.set('name', '   ');

    expect(parseCreatePortfolioAccountFormData(formData)).toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.missingName,
    });
  });

  it('rejects an invalid account kind', () => {
    const formData = new FormData();
    formData.set('name', 'PEA principal');
    formData.set('kind', 'PER');

    expect(parseCreatePortfolioAccountFormData(formData)).toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.invalidKind,
    });
  });

  it('rejects an excessively long institution', () => {
    const formData = new FormData();
    formData.set('name', 'PEA principal');
    formData.set('kind', PORTFOLIO_ACCOUNT_KINDS.pea);
    formData.set('institution', 'a'.repeat(121));

    expect(parseCreatePortfolioAccountFormData(formData)).toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.institutionTooLong,
    });
  });

  it('rejects an excessively long account name', () => {
    const formData = new FormData();
    formData.set('name', 'a'.repeat(121));
    formData.set('kind', PORTFOLIO_ACCOUNT_KINDS.pea);

    expect(parseCreatePortfolioAccountFormData(formData)).toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.nameTooLong,
    });
  });

  it('normalizes a valid account payload', () => {
    const formData = new FormData();
    formData.set('name', '  PEA principal  ');
    formData.set('kind', PORTFOLIO_ACCOUNT_KINDS.pea);
    formData.set('institution', '  Boursobank  ');

    expect(parseCreatePortfolioAccountFormData(formData)).toEqual({
      ok: true,
      data: {
        name: 'PEA principal',
        kind: PORTFOLIO_ACCOUNT_KINDS.pea,
        institution: 'Boursobank',
      },
    });
  });
});

describe('portfolio position form validation', () => {
  it('rejects a missing label', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('assetType', PORTFOLIO_POSITION_ASSET_TYPES.stock);
    formData.set('quantity', '10');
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
    formData.set('quantity', '10');
    formData.set('label', 'Air Liquide');

    expect(parseCreatePortfolioPositionFormData(formData)).toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidAssetType,
    });
  });

  it('rejects a non-positive quantity', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('assetType', PORTFOLIO_POSITION_ASSET_TYPES.stock);
    formData.set('quantity', '0');
    formData.set('label', 'Air Liquide');

    expect(parseCreatePortfolioPositionFormData(formData)).toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidQuantity,
    });
  });

  it('rejects an excessively long symbol', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('assetType', PORTFOLIO_POSITION_ASSET_TYPES.stock);
    formData.set('quantity', '10');
    formData.set('label', 'Air Liquide');
    formData.set('symbol', 'A'.repeat(33));

    expect(parseCreatePortfolioPositionFormData(formData)).toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_POSITION_FORM_ERRORS.symbolTooLong,
    });
  });

  it('rejects an invalid isin', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('assetType', PORTFOLIO_POSITION_ASSET_TYPES.stock);
    formData.set('quantity', '10');
    formData.set('label', 'Air Liquide');
    formData.set('isin', 'ABC');

    expect(parseCreatePortfolioPositionFormData(formData)).toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidIsin,
    });
  });

  it('normalizes a valid position payload', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('label', '  Air Liquide  ');
    formData.set('assetType', PORTFOLIO_POSITION_ASSET_TYPES.stock);
    formData.set('quantity', ' 12.5 ');
    formData.set('symbol', '  AI  ');
    formData.set('isin', ' fr0000120073 ');

    expect(parseCreatePortfolioPositionFormData(formData)).toEqual({
      ok: true,
      data: {
        accountId: 'account-1',
        label: 'Air Liquide',
        assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
        quantity: '12.5',
        symbol: 'AI',
        isin: 'FR0000120073',
      },
    });
  });
});
