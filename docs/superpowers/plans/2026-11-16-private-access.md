# Patriviz Private Access Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rendre Patriviz privé, gratuit et accessible uniquement aux adresses Google invitées par l'owner, avec une entrée publique simple et des documents légaux adaptés.

**Architecture:** Une whitelist persistée contrôle la connexion Google et l'accès des sessions existantes. Le proxy protège les documents et les endpoints ; les gardes serveur protègent les mutations et données. Un mode gratuit privé attribue les droits Pro sans consulter l'abonnement, tandis que Stripe reste conservé mais inactif.

**Tech Stack:** Next.js 16, Auth.js 5, Prisma 7, PostgreSQL, Jest, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-16-private-access-design.md`

## Global Constraints

- L'implémentation locale a été autorisée après la rédaction de ce plan. Aucun commit ni aucune PR avant que l'owner ait testé lui-même et demandé explicitement la suite.
- Owner seul au lancement ; aucun compte existant automatiquement invité.
- Révocation immédiate des sessions, sans suppression automatique des données.
- Accès gratuit équivalent au plan Pro ; conserver les plafonds techniques Pro.
- Conserver le code Stripe, les archives légales et les données historiques.
- Seuls `/`, `/terms` et `/privacy-policy` sont des pages accessibles sans session.
- Préparer pendant l'implémentation les nouveaux textes et mentions correspondant à l'usage personnel ; la cessation effective de l'entreprise et la vérification du statut non professionnel conditionnent leur mise en ligne, pas leur rédaction ni leurs tests.
- Ne pas déployer sur `main` ni sur une préproduction accessible au public avant la cessation vérifiée ; les tests anticipés peuvent utiliser une préproduction protégée.
- Respecter `AGENTS.md` : migration Prisma, tests de comportement, sécurité backend, CSRF, rate limiting et vérifications statiques. La PR vers `staging` attend la validation de l'owner.
- Ajouter des tests pour les nouveaux comportements et mettre à jour les tests existants dont les attentes changent (auth, routes publiques, facturation, textes légaux, UI). Ne pas les supprimer ni les ignorer pour obtenir une suite verte.
- Après l'implémentation complète, exécuter une fois l'intégralité des suites unitaires, intégration et Playwright, en plus des vérifications statiques et légales. Une tranche ciblée pendant un lot ne remplace pas cette validation finale.

## Review Focus

- Un ancien compte non invité conserve une session valide : il doit être refusé sur page, API et action serveur.
- L'owner se retire ou modifie sa propre adresse : l'opération doit être rejetée sans perte d'accès.
- Une adresse est révoquée pendant une requête sensible : les nouvelles requêtes sont refusées ; les écritures sensibles revérifient l'accès au plus près de leur transaction.
- Une URL anciennement publique sert du HTML mis en cache : elle ne doit jamais exposer le contenu à un visiteur anonyme.
- Le mode privé est déployé sans variables Stripe : le démarrage et les fonctions gratuites restent opérationnels, et aucun endpoint ne peut créer un paiement.

---

### Task 1: Whitelist persistée et accès initial

**Files:** `prisma/schema.prisma`, `prisma/migrations/<timestamp>_allowed_google_email/migration.sql`, `lib/auth/email.ts`, nouveau dépôt et politique dans `lib/auth/`, tests unitaires et d'intégration associés.

**Interfaces:** définir une lecture `isAllowedGoogleEmail(email): Promise<boolean>` et les opérations owner de liste, ajout, correction et retrait. L'adresse configurée dans `ADMIN_EMAIL` doit être traitée comme accès initial protégé ; la migration ne doit inviter aucun utilisateur existant.

- [ ] Écrire les tests pour normalisation, doublons, adresses invalides, owner initial et ancien utilisateur non invité ; constater leur échec.
- [ ] Créer la table avec contrainte d'unicité sur l'adresse normalisée, horodatages et identité de l'owner ayant effectué la modification ; générer la migration.
- [ ] Implémenter le dépôt et la politique d'accès ; rendre l'owner impossible à retirer ou à renommer via l'interface.
- [ ] Appliquer la migration sur les bases de test et vérifier les tests ciblés.
- [ ] Commit dédié après revue de la migration et des données initiales.

### Task 2: Connexion Google et sessions révoquées

**Files:** `auth.ts`, `lib/auth/config.ts`, `lib/auth/sign-in-policy.ts`, `lib/auth/app-shell-runtime.ts`, `lib/auth/profile-runtime.ts`, `lib/auth/adapter.ts` si nécessaire, tests de ces modules et `tests/integration/public-auth.integration.test.ts`.

**Interfaces:** le callback `signIn` doit refuser un email absent de la whitelist avant création du compte. La vérification des sessions doit dépendre de l'email persisté et de la whitelist courante, pas seulement d'un claim ou d'une ancienne session.

- [ ] Écrire les tests pour première connexion autorisée/refusée, compte existant non invité, compte banni, owner, session révoquée, erreur de base et retour d'erreur OAuth vers `/` ; constater leur échec.
- [ ] Brancher la politique de whitelist dans Auth.js ; traiter l'indisponibilité de la base comme refus d'accès.
- [ ] Vérifier les gardes utilisés par les pages, API, server actions et exports afin qu'une session existante ne contourne pas la révocation.
- [ ] Vérifier les tests de connexion et d'intégration ciblés ; faire la revue sécurité des données interprofils.
- [ ] Commit dédié.

### Task 3: Administration des invitations et révocation immédiate

**Files:** `app/admin/page.tsx`, `lib/constants/routes.ts`, nouveau dossier `app/admin/allowed-emails/`, dépôt de whitelist, politique de rate limiting, tests UI, server action et intégration.

**Interfaces:** seules les requêtes du rôle `OWNER` peuvent lister, ajouter, corriger ou retirer une adresse. Le retrait et la correction invalident les sessions de l'ancien compte dans la même opération transactionnelle que la modification de whitelist ; aucune donnée patrimoniale n'est effacée.

- [ ] Écrire les tests pour rôle owner, rôle admin ordinaire, utilisateur, validation, doublons, auto-révocation, correction d'adresse et sessions ouvertes ; constater leur échec.
- [ ] Construire la page owner avec liste, ajout, correction et suppression accessibles au clavier ; appliquer les gardes côté serveur, CSRF et rate limiting.
- [ ] Révoquer les sessions en transaction avec la mise à jour de whitelist et vérifier que toute nouvelle requête est refusée ; documenter la limite des requêtes déjà en cours.
- [ ] Vérifier la tranche admin et les cas d'intégration ; faire la revue sécurité.
- [ ] Commit dédié.

### Task 4: Frontière publique réduite et entrée unique

**Files:** `proxy.ts`, `app/page.tsx`, `app/login/page.tsx`, `app/auth/error/page.tsx`, `app/sitemap.ts`, `app/robots.ts`, `components/app/site-footer.tsx`, composants marketing associés, `proxy.test.ts`, `tests/e2e/public-auth-boundary.spec.ts` et tests de navigation.

**Interfaces:** `/` est la page de présentation et de connexion ; `/terms` et `/privacy-policy` restent publics ; `/login` redirige vers `/`. Les autres documents demandent une session autorisée. Les callbacks OAuth, ressources statiques et endpoints techniques sont classés explicitement sans exposer de données privées.

- [ ] Écrire les tests anonymes et connectés pour toutes les anciennes familles de routes, URL inconnues, redirections et en-têtes de cache ; constater leur échec.
- [ ] Simplifier `/`, supprimer les liens vers démo, tarifs et inscription ouverte ; intégrer le message d'accès réservé et les liens légaux.
- [ ] Réduire l'allowlist publique du proxy et vérifier les exceptions techniques nécessaires ; ramener `/auth/error` vers `/` avec un message sûr ; protéger les endpoints sans dépendre uniquement du proxy.
- [ ] Mettre à jour sitemap, robots, métadonnées et footer ; vérifier qu'aucune ancienne page privée n'est annoncée aux moteurs.
- [ ] Vérifier les tests proxy, navigation et E2E ciblés ; commit dédié.

### Task 5: Droits gratuits et Stripe inactif

**Files:** `lib/billing/billing-entitlements.ts`, `lib/billing/billing-usage.ts`, `lib/config/server-env.ts`, `app/api/billing/checkout/route.ts`, `app/api/billing/portal/route.ts`, `app/api/billing/webhook/route.ts`, `app/settings/billing/`, `app/checkout/plan/`, `components/app/`, `vercel.json`, `.env.example`, `README.md` et tests correspondants.

**Interfaces:** le mode privé donne à toute identité autorisée les fonctionnalités et plafonds Pro actuels sans plan payant. Les endpoints Checkout et Portal refusent toute nouvelle opération ; les modules Stripe restent en place. Le webhook et le cron de facturation ne sont arrêtés qu'après contrôle des travaux historiques ouverts.

- [ ] Écrire les tests pour quotas, imports, compte anciennement gratuit, compte anciennement payant et refus des opérations Checkout/Portal ; constater leur échec.
- [ ] Introduire le mode de droits privés au point central de calcul des entitlements, en gardant les plafonds de sécurité et le code des anciens plans.
- [ ] Masquer les écrans et messages d'upgrade dans la navigation active sans supprimer les composants Stripe ; désactiver les opérations Stripe côté serveur.
- [ ] Vérifier les remboursements et rétractations ouverts ; seulement ensuite retirer le cron de facturation et rendre les variables Stripe facultatives en production.
- [ ] Vérifier les tests billing et les parcours de portefeuille concernés ; commit dédié.

### Task 6: Documents légaux, confidentialité et ancienne activité

**Files:** `legal/archive/terms/`, `legal/archive/privacy/`, `legal/current-documents.json`, `app/legal-notice/page.tsx`, `app/cookies-policy/page.tsx`, `app/subscription-terms/page.tsx`, `lib/legal/`, `docs/privacy-notice.md`, `docs/privacy-operations.md`, `docs/gdpr-vendor-register.md`, tests légaux et `README.md`.

**Interfaces:** les CGU et la politique de confidentialité publiques décrivent le service réellement livré. Les archives et preuves anciennes restent consultables selon leur mécanisme actuel. L'accès aux droits d'un utilisateur exclu reste possible via le contact publié et l'export admin.

- [ ] Inventorier les mentions actuelles de paiement, publicité, acquisition, inscription ouverte, prestataires et identité de l'éditeur ; vérifier ce qui reste réellement actif.
- [ ] Préparer de nouvelles versions archivées des CGU et de la politique, avec hash et date ; conserver les versions passées et exiger une nouvelle acceptation si les changements le justifient.
- [ ] Retirer PostHog, sa bannière et son lien de préférences selon la décision ultérieure de l'owner ; mettre à jour la politique de confidentialité et empêcher les anciens cookies de réactiver la collecte ; traiter les CGV comme archive historique.
- [ ] Pendant l'implémentation, préparer sur `/` ou `/privacy-policy` les informations adaptées à l'édition personnelle, après vérification de la qualification et des coordonnées de l'hébergeur ; retirer les anciennes mentions professionnelles du futur rendu privé et rediriger l'ancienne URL. La publication attend la cessation effective.
- [ ] Exécuter `npm run legal:verify`, les tests légaux et `npm run check:encoding` ; commit dédié.

### Task 7: Validation de bout en bout et mise en production

**Files:** tests de parcours `tests/e2e/`, documentation de déploiement, configuration de staging/production concernée.

- [ ] Sur une base de staging migrée, contrôler l'accès owner, l'invitation d'une nouvelle adresse et le refus d'un ancien compte non invité.
- [ ] Vérifier la révocation en session ouverte, sur page et API, ainsi que les accès directs aux anciennes URL publiques.
- [ ] Vérifier qu'un utilisateur autorisé dispose des fonctionnalités Pro sans aucune requête de paiement ; vérifier l'absence de régression dans les limites techniques.
- [ ] Revoir et adapter tous les tests existants concernés par les changements de comportement ; conserver leurs assertions de sécurité et remplacer les attentes devenues obsolètes par les nouveaux contrats.
- [ ] Une fois tous les lots terminés, exécuter l'intégralité des tests avec `npm run test:run`, `npm run test:integration`, `npm run test:e2e` et `npm run check:fiscal`, puis `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run legal:verify`, `npm run check:encoding` et `npm run build`.
- [ ] Pour chaque échec, examiner la trace et le contexte, relancer d'abord le test isolé si un comportement intermittent est plausible, puis comparer au comportement de référence si nécessaire. Ne corriger l'application qu'après avoir établi une régression réelle ; corriger un test flaky à sa source et relancer ensuite la suite concernée.
- [ ] Mettre à jour les variables de test `ADMIN_EMAIL` dans la CI et les fixtures E2E ; vérifier le scénario initial owner et l'absence de liste préremplie avec les anciens utilisateurs.
- [ ] Préparer la sauvegarde, l'ordre migration/configuration/déploiement, une vérification owner après bascule et un retour arrière qui conserve l'inscription publique et Checkout fermés.
- [ ] Revoir sécurité, cache, confidentialité et migration ; ouvrir une PR vers `staging` sans fusionner ni déployer publiquement avant la cessation. Utiliser une préproduction protégée si des essais en ligne sont nécessaires.
- [ ] Après confirmation de la cessation et vérification finale des mentions et des traitements Stripe historiques, valider la version privée sur staging, puis préparer séparément la promotion vers `main`.
