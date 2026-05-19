import { describe, expect, it } from '@jest/globals';

import {
  MAX_PROFILE_DISPLAY_NAME_LENGTH,
  parseProfileDisplayNameFormData,
} from './profile-display-name';

describe('parseProfileDisplayNameFormData', () => {
  it('normalizes a display name', () => {
    const formData = new FormData();
    formData.set('displayName', '  Alice   Martin  ');

    expect(parseProfileDisplayNameFormData(formData)).toEqual({
      data: { displayName: 'Alice Martin' },
      ok: true,
    });
  });

  it('allows clearing the custom display name', () => {
    const formData = new FormData();
    formData.set('displayName', '   ');

    expect(parseProfileDisplayNameFormData(formData)).toEqual({
      data: { displayName: null },
      ok: true,
    });
  });

  it('rejects overly long display names', () => {
    const formData = new FormData();
    formData.set(
      'displayName',
      'a'.repeat(MAX_PROFILE_DISPLAY_NAME_LENGTH + 1),
    );

    expect(parseProfileDisplayNameFormData(formData)).toEqual({
      code: 'INVALID_PROFILE_DISPLAY_NAME',
      ok: false,
    });
  });
});
