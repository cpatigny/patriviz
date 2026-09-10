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

export const AUTH_ERROR_CONTENT = {
  [AUTH_ERROR_CODES.accountBanned]: {
    description:
      'Ce compte ne peut plus se connecter à Patriviz. Contactez le support si vous pensez qu’il s’agit d’une erreur.',
    title: 'Compte suspendu',
  },
  [AUTH_ERROR_CODES.configuration]: {
    description:
      'La connexion Google n’a pas pu être finalisée. Réessayez ou contactez le support si le problème persiste.',
    title: 'Connexion indisponible',
  },
  [AUTH_ERROR_CODES.default]: {
    description:
      'La connexion n’a pas pu aboutir. Réessayez avec Google ou contactez le support si le problème persiste.',
    title: 'Connexion interrompue',
  },
} as const;
