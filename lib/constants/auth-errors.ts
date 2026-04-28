/**
 * @fileoverview Shared Auth.js error identifiers and user-facing copy.
 */

export const AUTH_ERROR_CODES = {
  accessDenied: 'AccessDenied',
  configuration: 'Configuration',
  default: 'Default',
} as const;

export type AuthErrorCode =
  (typeof AUTH_ERROR_CODES)[keyof typeof AUTH_ERROR_CODES];

export const AUTH_ERROR_CONTENT = {
  [AUTH_ERROR_CODES.configuration]: {
    description:
      'La connexion Google n’a pas pu être finalisée. Vous pouvez revenir à l’accueil puis relancer la tentative.',
    title: 'Connexion indisponible',
  },
  [AUTH_ERROR_CODES.default]: {
    description:
      'La connexion n’a pas pu aboutir. Revenez à l’accueil pour réessayer ou contactez l’administrateur si le problème persiste.',
    title: 'Connexion interrompue',
  },
} as const;
