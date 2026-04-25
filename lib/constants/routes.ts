/**
 * @fileoverview Shared route and auth query constants used across the app and
 * test suite.
 */

export const APP_ROUTES = {
  home: '/',
  login: '/login',
  dashboard: '/dashboard',
} as const;

export const AUTH_QUERY_PARAMS = {
  error: 'error',
} as const;

export const AUTH_ERROR_CODES = {
  accessDenied: 'AccessDenied',
} as const;

export const ACCESS_DENIED_REDIRECT = `${APP_ROUTES.login}?${AUTH_QUERY_PARAMS.error}=${AUTH_ERROR_CODES.accessDenied}`;
