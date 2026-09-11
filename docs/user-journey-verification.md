# Vérifications des corrections du parcours — 10 septembre 2026

Branche : `codex/fix-user-journey`, créée depuis `origin/staging`.

## Résultats automatisés

| Vérification                                                                                      | Résultat                                                                                                                             |
| ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `npm run test:run`                                                                                | 385 suites, 2 721 tests réussis                                                                                                      |
| `npm run test:integration`                                                                        | 11 suites, 62 tests réussis sur PostgreSQL/Redis de test                                                                             |
| Parcours Playwright : acquisition publique, accueil, auth shell, consentement, comptes et imports | 62 scénarios vérifiés : 61 réussis au premier passage, puis 12/12 réussis au contrôle ciblé après correction de l’assertion obsolète |
| TypeScript                                                                                        | Vérifié par les hooks de commits et la compilation Next.js                                                                           |
| ESLint                                                                                            | Aucune erreur ; deux avertissements préexistants de variables inutilisées                                                            |
| Archives légales et encodage                                                                      | `legal:verify` et `check:encoding` réussis                                                                                           |
| Prisma                                                                                            | Client généré ; migration additive appliquée aux bases locales dev et test                                                           |

Les régressions couvrent notamment les flux invalides omis du calcul, les dates affichées différentes des dates conservées, les scénarios enregistrés pendant une correction, les modèles CSV incompatibles avec une enveloppe, la duplication de conversion entre onglets, le renouvellement du consentement et le premier paiement après un essai. L’état Stripe `PAUSED` est également traité comme un essai terminé sans moyen de paiement, conformément au contrat de la bibliothèque Stripe installée.

Le premier passage Playwright a détecté une assertion attendant l’ancien message de la page d’erreur OAuth. Le test a été mis à jour pour vérifier le nouveau message et les destinations effectives de reprise et de support ; ce changement ne modifie pas l’application.

## Inspection dans le navigateur

- Page Excel : actions après l’introduction, distinction gratuit/imports payants, 375/640/1280 pixels et thèmes clair/sombre.
- Header : absence de chevauchement et de débordement à 640 et 1280 pixels ; contrôles de focus complétés par Playwright.
- Login mobile : création/reconnexion Google, absence de carte requise et étape légale décrites.
- Démo mobile : premiers chiffres avant l’explication de la prochaine étape.
- Calculateurs global et Modified Dietz : exemple valide, montant `abc`, date `31/02/2026`, remise à l’exemple et lien mobile vers les résultats. L’exemple global retrouve 17,43 % et 19,20 %.

Les captures et logs locaux sont dans `artifacts/user-journey-fixes-2026-09-10/` (dossier ignoré par Git).

## Vérifications externes restantes

La configuration distante de Google OAuth, la livraison réelle des événements PostHog, la conversion Google Ads et les paiements/webhooks Stripe doivent être vérifiés selon [le guide de recette](user-journey-qa.md). Les tests automatisés utilisent des sessions fictives, des réponses Stripe contrôlées et simulent les services de mesure ; aucun paiement réel ni changement de données production n’a été effectué.

La mesure reste limitée aux utilisateurs consentants et à la livraison effective des événements. Les claims durables préviennent les doublons mais ne garantissent pas la livraison en cas de coupure réseau. Aucune fusion ni mise en production n’est effectuée par cette tâche.
