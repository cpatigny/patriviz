import { describe, expect, it } from '@jest/globals';

import {
  ADD_ALLOWLIST_ENTRY_FORM_ERRORS,
  REMOVE_ALLOWLIST_ENTRY_FORM_ERRORS,
  parseAddAllowlistEntryFormData,
  parseRemoveAllowlistEntryFormData,
} from '@/lib/validation/allowlist';

describe('allowlist form validation', () => {
  it('rejects an invalid email before the server action writes anything', () => {
    const formData = new FormData();
    formData.set('email', 'not-an-email');

    expect(parseAddAllowlistEntryFormData(formData)).toEqual({
      ok: false,
      code: ADD_ALLOWLIST_ENTRY_FORM_ERRORS.invalidEmail,
    });
  });

  it('rejects an excessively long note', () => {
    const formData = new FormData();
    formData.set('email', 'owner@example.com');
    formData.set('note', 'a'.repeat(501));

    expect(parseAddAllowlistEntryFormData(formData)).toEqual({
      ok: false,
      code: ADD_ALLOWLIST_ENTRY_FORM_ERRORS.noteTooLong,
    });
  });

  it('normalizes a valid allowlist payload', () => {
    const formData = new FormData();
    formData.set('email', ' owner@example.com ');
    formData.set('note', '  Famille  ');

    expect(parseAddAllowlistEntryFormData(formData)).toEqual({
      ok: true,
      data: {
        email: 'owner@example.com',
        note: 'Famille',
      },
    });
  });

  it('rejects a missing remove identifier', () => {
    const formData = new FormData();

    expect(parseRemoveAllowlistEntryFormData(formData)).toEqual({
      ok: false,
      code: REMOVE_ALLOWLIST_ENTRY_FORM_ERRORS.missingEntryId,
    });
  });
});
