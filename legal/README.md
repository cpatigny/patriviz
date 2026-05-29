# Documents légaux archivés

Ce dossier contient les versions figées des documents légaux affichés par Patriviz et référencés par les preuves d’acceptation.

## Règles

- Chaque fichier dans `legal/archive/**` est une archive immuable.
- Ne jamais modifier une archive existante, même pour corriger une faute.
- Toute correction ou évolution crée une nouvelle version datée.
- Les pages publiques `/terms` et `/confidentialite` rendent la version courante depuis ces archives.
- La page publique `/subscription-terms` rend les Conditions d’abonnement et de vente depuis ces archives.
- Les hashes enregistrés dans `LegalAcceptance` sont calculés sur les bytes UTF-8 exacts du fichier archivé, sans `trim`, sans normalisation et sans conversion implicite de fins de ligne.
- Les archives Markdown sont forcées en LF par `.gitattributes`.

## Changer un document légal

1. Créer une nouvelle archive Markdown dans le dossier correspondant : `terms`, `subscription-terms` ou `privacy`.
2. Mettre à jour la version courante dans `legal/current-documents.json`.
3. Recalculer les hashes depuis les bytes exacts des fichiers.
4. Lancer `npm run legal:verify`.
5. Si le changement touche le paiement, les données, les droits, les limitations, les prix ou les responsabilités, il doit déclencher une nouvelle acceptation avant une action sensible.
