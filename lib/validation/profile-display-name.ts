/**
 * @fileoverview Validation helpers for editable profile display names.
 */

export const MAX_PROFILE_DISPLAY_NAME_LENGTH = 80;

export type ParseProfileDisplayNameFormDataResult =
  | {
      data: {
        displayName: string | null;
      };
      ok: true;
    }
  | {
      code: 'INVALID_PROFILE_DISPLAY_NAME';
      ok: false;
    };

/**
 * Parses a profile display-name settings form submission.
 *
 * @param formData Raw browser form payload.
 * @returns Normalized display name or a stable validation error.
 */
export function parseProfileDisplayNameFormData(
  formData: FormData,
): ParseProfileDisplayNameFormDataResult {
  const rawDisplayName = formData.get('displayName');

  if (typeof rawDisplayName !== 'string') {
    return {
      code: 'INVALID_PROFILE_DISPLAY_NAME',
      ok: false,
    };
  }

  const displayName = rawDisplayName.trim().replace(/\s+/g, ' ');

  if (displayName.length > MAX_PROFILE_DISPLAY_NAME_LENGTH) {
    return {
      code: 'INVALID_PROFILE_DISPLAY_NAME',
      ok: false,
    };
  }

  return {
    data: {
      displayName: displayName || null,
    },
    ok: true,
  };
}
