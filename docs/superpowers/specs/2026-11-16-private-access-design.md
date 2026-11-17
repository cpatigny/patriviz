# Patriviz privé sur invitation — conception

**Statut :** décisions produit confirmées le 16 novembre 2026. Ce document décrit le changement ; il ne lance aucune implémentation.

## Intention et périmètre

Patriviz devient une application gratuite pour un cercle personnel invité par l'owner. La page `/` est une entrée courte avec connexion Google. Les seules autres pages lisibles sans session sont les conditions d'utilisation et la politique de confidentialité. Les callbacks OAuth et les endpoints techniques nécessaires restent joignables par les services concernés, sans exposer l'application.

Une adresse Google doit figurer dans une whitelist distincte des utilisateurs et des rôles. L'owner est le seul à pouvoir consulter et modifier cette liste. Il est le seul inscrit initialement ; aucun utilisateur existant n'est automatiquement autorisé. Tous les comptes autorisés reçoivent les fonctionnalités et plafonds techniques actuels du plan Pro sans paiement. Retirer une adresse coupe immédiatement ses sessions et bloque tout accès ultérieur aux pages et API, sans effacer automatiquement ses données.

## Décisions de conception

- Utiliser une table dédiée d'adresses autorisées, normalisées et uniques, plutôt qu'un simple drapeau sur `User` : une invitation doit exister avant le premier compte Google.
- Conserver `ADMIN_EMAIL` comme accès initial de l'owner. La configuration et la whitelist doivent empêcher un déploiement qui exclurait l'owner.
- Vérifier la whitelist avant que le callback Google ne crée un compte ou une session, puis la revérifier pour les sessions existantes sur les surfaces protégées. L'autorisation ne doit pas dépendre de la seule navigation client.
- Supprimer les sessions liées à une entrée retirée dans la même opération que sa révocation. Une correction d'adresse doit être traitée comme révocation de l'ancienne et invitation de la nouvelle.
- Le retrait prend effet pour toute nouvelle requête dès la validation en base. Une requête déjà commencée avant cette validation peut se terminer ; les écritures sensibles doivent revérifier l'autorisation au plus près de leur transaction.
- Garder le rôle `OWNER` séparé de la whitelist. Les autres rôles admin existants ne peuvent pas gérer les invitations.
- Conserver les modules, migrations, données et archives Stripe. Désactiver les parcours et endpoints de paiement par un contrôle explicite, avec garde serveur ; ne pas se contenter de masquer les boutons. Vérifier les éventuelles rétractations ou remboursements encore ouverts avant d'arrêter webhook et cron, même sans abonnement actif.
- Calculer les droits du mode privé sans dépendre du statut d'abonnement historique. Les plafonds Pro restent des limites techniques, même si le service est gratuit.
- Conserver les textes anciens et les preuves d'acceptation ; publier de nouvelles versions des conditions et de la politique, et demander une nouvelle acceptation selon le mécanisme existant.

## Pages publiques et documents

`/` devient l'unique page d'accueil publique ; `/terms` et `/privacy-policy` restent accessibles sans connexion. `/login` redirige vers `/` pour éviter un second écran de connexion. Les erreurs de connexion Google doivent revenir sur `/` avec un message sûr : `/auth/error` ne peut pas devenir une page privée qui piège un utilisateur refusé. `/demo`, les calculateurs, les pages SEO, les pages du compte, les réglages et l'administration deviennent privés. Les anciennes URL peuvent rester utilisables après connexion ; la navigation publique et le sitemap ne doivent plus les annoncer. Les réponses privées ne doivent pas être partagées par un cache.

Les CGU doivent expliquer l'accès sur invitation, la gratuité, les limites techniques, la suspension et la révocation. La politique de confidentialité doit expliquer la whitelist (y compris les adresses invitées avant création d'un compte), l'accès aux données et l'exercice des droits après révocation, les données historiques de facturation et la liste réelle des prestataires actifs. Les passages sur l'achat, Google Ads, l'acquisition et le paiement doivent être revus dans les CGU, la politique de confidentialité et la politique des cookies. Les CGV ne doivent plus être présentées comme une offre active, mais leurs versions archivées et preuves restent conservées. Si des traceurs facultatifs subsistent, intégrer l'information sur les cookies et l'accès aux préférences dans `/privacy-policy` et `/` pour respecter la limite des trois pages publiques ; l'ancienne URL `/cookies-policy` peut rediriger vers cette information.

L'owner prévoit d'arrêter l'entreprise individuelle et de réserver l'application à un usage personnel. Pendant l'implémentation, préparer les textes et la présentation correspondant à cet état futur : retirer les mentions professionnelles devenues inexactes après cessation et la référence à l'adresse de domiciliation payante. Conserver les informations minimales éventuellement nécessaires pour une édition non professionnelle, notamment sur l'hébergeur, dans la page `/` ou `/privacy-policy`, après vérification de leur exactitude et de la qualification du service. L'ancienne URL `/legal-notice` peut alors rediriger vers cet emplacement. Ne pas déduire de la seule gratuité ou de la whitelist une dispense automatique de mentions ou de règles de protection des données. La version privée ainsi préparée ne sera mise en ligne qu'une fois la cessation effective ; d'ici là, la version publique actuelle doit conserver des informations exactes sur l'entreprise.

Références pour cette décision juridique : [LCEN, articles 1 et 1-1](https://www.legifrance.gouv.fr/codes/section_lc/JORFTEXT000000801164/LEGISCTA000006117684/), [domiciliation de l'entreprise individuelle](https://entreprendre.service-public.gouv.fr/vosdroits/F2160?quest0=0), [information des personnes selon la CNIL](https://www.cnil.fr/fr/conformite-rgpd-information-des-personnes-et-transparence), [limite de l'usage strictement personnel](https://www.cnil.fr/fr/cnil-direct/question/1817).

## Contraintes de transition

- La cessation de l'entreprise individuelle est une démarche externe ; elle ne retarde ni le développement, ni les tests, ni la préparation des nouveaux documents légaux. Elle conditionne la publication de la version privée, après vérification de la situation réelle.
- Ne pas fusionner vers `main` ni déclencher un déploiement accessible au public, y compris sur une préproduction ouverte, avant cette vérification. Une préproduction protégée peut servir aux essais en amont.
- Préparer une bascule coordonnée : vérifier que l'owner peut se connecter avant de fermer l'accès public, sauvegarder la base avant la migration et prévoir un retour arrière qui ne rouvre pas l'inscription ni Checkout par accident.
- Aucun abonnement Stripe actif selon l'owner ; faire un contrôle opérationnel des paiements, remboursements et rétractations en cours avant de désactiver les traitements programmés.
- Préserver l'accès aux demandes de suppression ou d'export des anciens utilisateurs non invités, par un canal de contact et le processus admin existant.
- Revoir la configuration Vercel et CI, les variables d'environnement requises, les liens du footer, le sitemap, `robots.txt`, la documentation et les tests portant sur les anciennes pages publiques et les offres. Désactiver Google Ads et, selon la décision prise ensuite, retirer aussi PostHog et son consentement facultatif dans la version privée.

## Hors périmètre

Supprimer le code Stripe ou les anciennes preuves contractuelles ; effacer automatiquement les comptes exclus ; ouvrir l'inscription au public ; retirer les limites de sécurité du plan Pro.
