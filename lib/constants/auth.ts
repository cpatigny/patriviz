/**
 * @fileoverview Shared auth-related identifiers used by the runtime config and
 * test helpers.
 */

export const AUTH_PROVIDER_IDS = {
  google: 'google',
} as const;

export const USER_ROLES = {
  user: 'USER',
  admin: 'ADMIN',
} as const;

export const USER_ROLE_LABELS = {
  [USER_ROLES.user]: 'Utilisateur',
  [USER_ROLES.admin]: 'Administrateur',
} as const;
