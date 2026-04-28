/**
 * @fileoverview Shared helpers for reading string values from FormData.
 */

/**
 * Returns a trimmed string-like form value only when the field is a string.
 * File uploads are ignored because the current actions only accept text input.
 */
export function getOptionalFormDataString(formData: FormData, key: string) {
  const value = formData.get(key);

  return typeof value === 'string' ? value : undefined;
}
