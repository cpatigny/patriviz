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
  owner: 'OWNER',
} as const;

export const USER_STATUSES = {
  active: 'ACTIVE',
  banned: 'BANNED',
} as const;

export const USER_ROLE_LABELS = {
  [USER_ROLES.user]: 'Utilisateur',
  [USER_ROLES.admin]: 'Administrateur',
  [USER_ROLES.owner]: 'Propriétaire',
} as const;

export const USER_STATUS_LABELS = {
  [USER_STATUSES.active]: 'Actif',
  [USER_STATUSES.banned]: 'Banni',
} as const;

export const ADMIN_USER_MANAGEMENT_CONFIRMATION_TEXT = 'CONFIRMER';
