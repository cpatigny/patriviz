# Documents légaux archivés

Ce dossier contient les versions figées des documents légaux affichés par Patriviz et référencés par les preuves d’acceptation.

## Règles

- Chaque fichier dans `legal/archive/**` est une archive immuable.
- Ne jamais modifier une archive existante, même pour corriger une faute.
- Toute correction ou évolution crée une nouvelle version datée.
- `legal/current-documents.json` est la source de vérité des versions publiées. Le fichier Markdown le plus récent dans une archive n’est jamais sélectionné automatiquement.
- Les pages publiques `/terms`, `/privacy-policy` et `/subscription-terms` rendent les versions courantes depuis ces archives.
- Les hashes enregistrés dans `LegalAcceptance` sont calculés sur les bytes UTF-8 exacts du fichier archivé, sans `trim`, sans normalisation et sans conversion implicite de fins de ligne.
- Les archives Markdown sont forcées en LF par `.gitattributes`.

## Changer un document légal

1. Créer une nouvelle archive Markdown dans le dossier correspondant : `terms`, `subscription-terms` ou `privacy`.
2. Mettre à jour la version courante dans `legal/current-documents.json`.
3. Recalculer les hashes depuis les bytes exacts des fichiers.
4. Lancer `npm run legal:verify`.
5. Décider si le changement est une version obligatoire à accepter.

## Consentement analytics

Le consentement analytics est versionné séparément des archives légales avec `ANALYTICS_CONSENT_VERSION` dans `lib/analytics/client.ts`.

Bumper cette version dès qu’un changement modifie substantiellement le consentement analytics ou cookies : nouvelle finalité de mesure, nouvel outil, nouveau fournisseur, changement d’hôte ou de région, nouvelle catégorie d’événements ou de propriétés collectées, activation d’une fonctionnalité de tracking auparavant désactivée, ou modification substantielle de la politique de confidentialité ou cookies liée aux statistiques facultatives.

Ne pas bumper cette version pour une correction typographique, une reformulation sans changement juridique réel, un changement UI de la bannière, un test, un refactor ou une modification interne qui ne change pas la collecte analytics facultative ni le sens du consentement.

Quand cette version est bumpée, les anciens cookies deviennent `pending`, la bannière réapparaît, et les services de mesure facultative ne doivent pas être initialisés avant une nouvelle acceptation explicite. Conserver un test de régression couvrant les versions de consentement obsolètes.

La page publique `/cookies-policy` n’est pas archivée dans `legal/current-documents.json`. Elle affiche une date manuelle dans `app/cookies-policy/page.tsx`; mettre cette date à jour à chaque changement du texte de la politique cookies, en particulier lorsqu’il touche les statistiques facultatives ou le consentement.

## Acceptation globale

Les documents `terms` et `privacy` concernent tous les utilisateurs authentifiés, gratuits comme payants. Lorsqu’une nouvelle version obligatoire est publiée dans `legal/current-documents.json`, les utilisateurs doivent accepter les versions courantes avant d’accéder aux pages applicatives protégées.

Une nouvelle acceptation globale est attendue pour les changements qui touchent notamment les données, les droits utilisateur, la sécurité, les limitations de service, les responsabilités ou le périmètre d’utilisation de Patriviz.

Une correction mineure sans changement juridique réel, comme une faute ou une reformulation non substantielle, peut être publiée sans exiger de ré-acceptation. Dans ce cas, ne changez pas les versions/hashes obligatoires utilisés pour l’acceptation globale.

## Acceptation abonnement

Le document `subscriptionTerms` concerne le flux payant et l’abonnement. Il ne doit pas être demandé à un nouvel utilisateur gratuit au premier accès. Il est accepté dans le parcours de choix d’une offre payante ou de paiement, séparément de l’acceptation globale.
