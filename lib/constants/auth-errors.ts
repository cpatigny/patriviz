/**
 * @fileoverview Shared Auth.js error identifiers and user-facing copy.
 */

export const AUTH_ERROR_CODES = {
  accessDenied: 'AccessDenied',
  accountBanned: 'AccountBanned',
  configuration: 'Configuration',
  default: 'Default',
} as const;

export type AuthErrorCode =
  (typeof AUTH_ERROR_CODES)[keyof typeof AUTH_ERROR_CODES];
