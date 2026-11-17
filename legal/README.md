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

## Mesure d’utilisation

L’application privée ne charge pas PostHog et ne collecte pas de statistiques facultatives. Les anciens cookies de consentement ne peuvent pas réactiver la mesure. Toute réactivation exige une nouvelle revue de confidentialité, un texte archivé et un mécanisme de consentement adapté.

La page `/cookies-policy` redirige vers la politique de confidentialité publique courante.

## Acceptation globale

Les documents `terms` et `privacy` concernent tous les utilisateurs authentifiés, gratuits comme payants. Lorsqu’une nouvelle version obligatoire est publiée dans `legal/current-documents.json`, les utilisateurs doivent accepter les versions courantes avant d’accéder aux pages applicatives protégées.

Une nouvelle acceptation globale est attendue pour les changements qui touchent notamment les données, les droits utilisateur, la sécurité, les limitations de service, les responsabilités ou le périmètre d’utilisation de Patriviz.

Une correction mineure sans changement juridique réel, comme une faute ou une reformulation non substantielle, peut être publiée sans exiger de ré-acceptation. Dans ce cas, ne changez pas les versions/hashes obligatoires utilisés pour l’acceptation globale.

## Acceptation abonnement

Le document `subscriptionTerms` concerne le flux payant et l’abonnement. Il ne doit pas être demandé à un nouvel utilisateur gratuit au premier accès. Il est accepté dans le parcours de choix d’une offre payante ou de paiement, séparément de l’acceptation globale.
