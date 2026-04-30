/**
 * @fileoverview Zod-backed form parsers for admin allowlist actions.
 */

import { z } from 'zod';

import { getOptionalFormDataString } from '@/lib/validation/form-data';

export const MAX_ALLOWLIST_NOTE_LENGTH = 500;
export const MAX_ALLOWLIST_EMAIL_LENGTH = 320;

export const ADD_ALLOWLIST_ENTRY_FORM_ERRORS = {
  invalidEmail: 'INVALID_EMAIL',
  noteTooLong: 'NOTE_TOO_LONG',
} as const;

export const REMOVE_ALLOWLIST_ENTRY_FORM_ERRORS = {
  missingEntryId: 'MISSING_ENTRY_ID',
} as const;

type AddAllowlistEntryFormErrorCode =
  (typeof ADD_ALLOWLIST_ENTRY_FORM_ERRORS)[keyof typeof ADD_ALLOWLIST_ENTRY_FORM_ERRORS];

type RemoveAllowlistEntryFormErrorCode =
  (typeof REMOVE_ALLOWLIST_ENTRY_FORM_ERRORS)[keyof typeof REMOVE_ALLOWLIST_ENTRY_FORM_ERRORS];

type AddAllowlistEntryFormData = {
  email: string;
  note?: string | undefined;
};

type RemoveAllowlistEntryFormData = {
  entryId: string;
};

const addAllowlistEntrySchema = z.object({
  email: z.string().trim().email().max(MAX_ALLOWLIST_EMAIL_LENGTH),
  note: z
    .string()
    .trim()
    .max(MAX_ALLOWLIST_NOTE_LENGTH)
    .optional()
    .transform((value) => value || undefined),
});

const removeAllowlistEntrySchema = z.object({
  entryId: z.string().trim().min(1),
});

/**
 * Parses and validates the admin allowlist creation form payload.
 *
 * @param formData Raw form payload submitted by the admin allowlist dialog.
 * @returns A normalized allowlist payload or a stable parser error code.
 */
export function parseAddAllowlistEntryFormData(
  formData: FormData,
):
  | { ok: true; data: AddAllowlistEntryFormData }
  | { code: AddAllowlistEntryFormErrorCode; ok: false } {
  const result = addAllowlistEntrySchema.safeParse({
    email: getOptionalFormDataString(formData, 'email'),
    note: getOptionalFormDataString(formData, 'note'),
  });

  if (result.success) {
    return {
      ok: true,
      data: result.data,
    };
  }

  const issuePath = result.error.issues[0]?.path[0];

  if (issuePath === 'note') {
    return {
      ok: false,
      code: ADD_ALLOWLIST_ENTRY_FORM_ERRORS.noteTooLong,
    };
  }

  return {
    ok: false,
    code: ADD_ALLOWLIST_ENTRY_FORM_ERRORS.invalidEmail,
  };
}

/**
 * Parses and validates the admin allowlist removal form payload.
 *
 * @param formData Raw form payload submitted by the allowlist removal dialog.
 * @returns A normalized allowlist identifier or a stable parser error code.
 */
export function parseRemoveAllowlistEntryFormData(
  formData: FormData,
):
  | { ok: true; data: RemoveAllowlistEntryFormData }
  | { code: RemoveAllowlistEntryFormErrorCode; ok: false } {
  const result = removeAllowlistEntrySchema.safeParse({
    entryId: getOptionalFormDataString(formData, 'entryId'),
  });

  if (!result.success) {
    return {
      ok: false,
      code: REMOVE_ALLOWLIST_ENTRY_FORM_ERRORS.missingEntryId,
    };
  }

  return {
    ok: true,
    data: result.data,
  };
}
