import { describe, expect, it } from '@jest/globals';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import {
  CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS,
  parseCreatePortfolioAccountFormData,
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
