/**
 * @fileoverview Shared copy for the login experience and the tests that
 * validate the public authentication flow.
 */

export const LOGIN_COPY = {
  accessDenied:
    'Ce compte Google n’est pas encore autorisé à accéder à Patriviz.',
  accessModel:
    'Connexion Google réservée aux comptes approuvés et aux rôles internes.',
  accounts:
    'PEA, assurance-vie, CTO et crypto réunis dans une lecture patrimoniale unique.',
  consent: 'Aucune carte bancaire n’est demandée pour essayer Patriviz.',
  currentSession: 'Connecté en tant que',
  heading: 'Essayer Patriviz',
  helper:
    'Créez votre espace pour suivre vos comptes, votre allocation et vos arbitrages.',
  intro:
    'Pilotage patrimonial pour agréger et suivre plusieurs enveloppes d’investissement.',
  signedInFallback: 'utilisateur inconnu',
  signInButton: 'Continuer avec Google',
  supportedUniverse: 'Patrimoine consolidé',
} as const;
