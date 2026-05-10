import { describe, expect, it } from '@jest/globals';

import { TAX_HOUSEHOLD_STATUSES } from '@/lib/auth/profile-tax-settings';

import { parseProfileTaxSettingsFormData } from './profile-tax-settings';

describe('parseProfileTaxSettingsFormData', () => {
  it('accepts an empty household status as unknown', () => {
    const formData = new FormData();
    formData.set('taxHouseholdStatus', '');

    expect(parseProfileTaxSettingsFormData(formData)).toEqual({
      data: {
        taxHouseholdStatus: null,
      },
      ok: true,
    });
  });

  it('accepts supported household statuses', () => {
    const formData = new FormData();
    formData.set('taxHouseholdStatus', TAX_HOUSEHOLD_STATUSES.couple);

    expect(parseProfileTaxSettingsFormData(formData)).toEqual({
      data: {
        taxHouseholdStatus: TAX_HOUSEHOLD_STATUSES.couple,
      },
      ok: true,
    });
  });

  it('rejects unsupported household statuses', () => {
    const formData = new FormData();
    formData.set('taxHouseholdStatus', 'HOUSEHOLD');

    expect(parseProfileTaxSettingsFormData(formData)).toEqual({
      code: 'INVALID_TAX_HOUSEHOLD_STATUS',
      ok: false,
    });
  });
});
