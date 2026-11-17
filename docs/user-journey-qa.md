# Vérification du parcours avant publicité

Version du 10 septembre 2026. Effectuer les essais sur staging avec des données fictives. Les changements ne sont pas déployés en production par cette tâche.

## Parcours public — 5 minutes

- Ouvrir `/alternative-excel-suivi-patrimoine` à 375, 640 et 1280 pixels, en thèmes clair et sombre. Les deux boutons suivent directement l’introduction ; l’action principale mène à `/login`, la démo à `/demo`. Aucun débordement horizontal global. À 640 et 1280 pixels, « Commencer gratuitement » reste visible dans le header.
- Refonte Excel du 11 septembre : vérifier le bouton principal vert et la démo bordée de vert, y compris au survol et au clavier. Le hero garde sa composition ; l’exemple fictif suit immédiatement, avant le comparatif.
- Dans l’exemple, retrouver les mêmes soldes dans le tableur et Patriviz : PEA **79 600 €**, assurance-vie **35 800 €**, livret **13 000 €**, total **128 400 €** au 15 mai 2025. L’historique du total correspond au graphique ; la variation de **12 400 €** comprend **10 000 €** d’apports et **2 400 €** de gains.
- Sous 768 pixels, le comparatif présente un critère puis les valeurs nommées Excel / Sheets et Patriviz. Sur ordinateur, il reste un tableau. Vérifier la mention Essentiel / Pro au critère Import CSV dans les deux présentations.
- Vérifier les trois étapes de démarrage puis, après la FAQ, les deux liens finaux vers `/login` et `/demo`. Les guides complémentaires restent accessibles. L’aperçu ne promet pas l’import automatique d’un fichier Excel.
- Sur `/tableau-de-bord-patrimoine`, vérifier que les actions démo et création de compte ont des destinations différentes.
- Sur `/import-csv-portefeuille` et l’accueil, vérifier la distinction : un compte gratuit en saisie manuelle, imports avec Essentiel ou Pro. Le lien de démo décrit un tableau de bord et ne promet pas un import interactif.
- Sur `/demo` en mobile, les premiers chiffres fictifs précèdent les explications « Commencer avec vos données ». Tester les périodes et analyses existantes.

## Pages SEO visuelles — 11 septembre 2026

À tester sur `http://localhost:3010`, puis sur staging, à 390 et 1280 pixels dans les thèmes clair et sombre.

- `/suivi-patrimoine` : après le hero, les trois comptes (79 600 €, 35 800 €, 13 000 €) donnent **128 400 €**. La répartition est légendée (62 %, 27,9 %, 10,1 %). Les boutons du début et de fin mènent à `/login` et `/demo`.
- `/tableau-de-bord-patrimoine` : l’aperçu fictif montre le total, l’évolution et la répartition avec leurs explications. Sur mobile, il précède les explications. « Explorer le tableau de bord » mène à `/demo` et « Créer mon tableau de bord » à `/login`, en haut comme en bas.
- `/suivi-patrimoine-manuel` : les quatre étapes restent visibles. L’exemple explique le passage du livret de **12 500 €** à **13 000 €**, et du total de **127 900 €** à **128 400 €**. La variation de 500 € n’est pas présentée comme une performance. Le lien CSV mène à `/import-csv-portefeuille`.
- Sur ces trois pages, vérifier les boutons verts au survol et au clavier, l’absence de débordement et les mentions « 1 compte gratuit, sans carte bancaire » / « Imports CSV avec Essentiel ou Pro ».
- `/calculateur-performance-portefeuille` : « Utiliser un exemple » est vert et lisible au survol. Il remplit le formulaire ; « Réinitialiser » l’efface. L’action « Commencer mon suivi dans Patriviz » apparaît après l’outil, avant le guide ; elle mène à `/login` et précise que le calcul n’est pas transféré automatiquement.
- Refaire un enregistrement explicite de scénario, recharger la page puis le charger. Vérifier également que les calculateurs Modified Dietz, TRI et TWR conservent leur parcours.

## Autres pages SEO — seconde passe du 11 septembre 2026

Ouvrir les douze pages ci-dessous sur `http://localhost:3010`, puis sur staging, à 390 et 1280 pixels en clair et sombre. Les boutons verts doivent rester lisibles au survol et au clavier ; aucun débordement horizontal global.

| Page                                        | À vérifier                                                                                                                                                                                     |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/import-csv-portefeuille`                  | Quatre étapes et prévisualisation fictive de 27 lignes : 24 prêtes, 2 à résoudre, 1 en erreur. Mention Essentiel / Pro avant l’exemple. Les liens « Dans ce guide » atteignent leurs sections. |
| `/suivi-plus-values`                        | 68 000 € − 55 600 € = 12 400 € de latent. Le réalisé de 1 850 € et le rendement de 5,8 % restent distincts. Navigation du guide fonctionnelle.                                                 |
| `/suivi-pea`                                | Hero conservé, positions et total 32 400 €, coût 28 000 €, latent 4 400 €. Boutons et conditions de démarrage lisibles.                                                                        |
| `/suivi-cto`                                | Même exemple cohérent et distinction achats / ventes / dividendes, sans faux contrôle interactif.                                                                                              |
| `/suivi-assurance-vie`                      | Parts des supports 55,6 %, 25,9 %, 18,5 %, lisibles même sans les barres colorées.                                                                                                             |
| `/suivi-portefeuille-bourse`                | Répartition PEA 24 000 € / CTO 8 400 €, cohérente avec les lignes du tableau.                                                                                                                  |
| `/suivi-patrimoine-sans-connexion-bancaire` | Données saisies → suivi consolidé, responsabilité de mise à jour expliquée, actions initiales et finales accessibles.                                                                          |
| `/outils`                                   | Choix par question et données disponibles. Chaque bouton ouvre le calculateur correspondant.                                                                                                   |
| `/calculateur-modified-dietz`               | Exemple → résultat → réinitialisation ; liens vers méthode, exemple et interprétation.                                                                                                         |
| `/calculateur-tri-portefeuille`             | Même parcours ; les flux et la valeur finale restent modifiables, les scénarios conservés.                                                                                                     |
| `/calculateur-twr`                          | Même parcours ; les étapes et valorisations restent modifiables, les scénarios conservés.                                                                                                      |
| `/methode-calculs`                          | Sommaire utilisable sur téléphone et ordinateur ; formules, exemples et limites lisibles ; liens finaux fonctionnels.                                                                          |

Contrôle de non-régression : refaire le scénario enregistré/rechargé du calculateur général et parcourir l’accueil et la page Excel.

## Calculateurs — 5 minutes

- Sur `/calculateur-performance-portefeuille`, utiliser l’exemple : **17,43 %** sur la période et **19,20 %** annualisés, du 15/01/2026 au 15/12/2026.
- Remplacer le premier apport par `abc`, puis par un montant négatif : le résultat disparaît et une erreur identifie le champ. Refaire avec une date invalide (`31/02/2026`) et une date hors période.
- Vérifier aussi une valeur initiale/finale invalide et une fin antérieure au début. Une ligne entièrement vide est facultative ; une ligne commencée doit être complétée ou supprimée.
- Réappliquer l’exemple après une date invalide : les dates affichées et les résultats reviennent ensemble. Une date en cours de correction ne peut pas être enregistrée ou partagée comme un scénario valide.
- Sur mobile, « Voir les résultats » mène aux résultats. Refaire un calcul valide dans Modified Dietz, TRI et TWR ; enregistrer, recharger et supprimer un scénario local de test.

## Inscription et premier compte — 10 minutes

- Avec un nouveau compte Google de test, suivre inscription → confirmation des documents → dashboard vide. Aucune carte bancaire n’est demandée pour commencer gratuitement. Reconnexion : retrouver les mêmes données.
- Annuler une connexion Google puis reprendre depuis la page d’erreur. Vérifier le lien support. Les restrictions des comptes bannis restent appliquées.
- Créer un compte avec sa date d’ouverture réelle. La date reste obligatoire et son aide explique où la retrouver.
- Pour un PEA/CTO/crypto, saisir une détention initiale puis confirmer explicitement la valorisation proposée. Vérifier que la valorisation n’est pas enregistrée avant confirmation et que l’opération initiale n’est pas dupliquée.
- Pour un livret, renseigner le solde et sa valorisation. Le dashboard doit afficher cette valeur après actualisation.
- Quitter au milieu de l’onboarding, revenir au dashboard puis choisir le compte à compléter. Les étapes déjà réalisées restent acquises.
- Modifier une valorisation existante et vérifier compte, dashboard et graphique. Ajouter un deuxième compte autorisé par l’offre ne doit pas créer une nouvelle conversion d’inscription/activation.

## Imports — 5 minutes

- Avec Gratuit, vérifier la mention de l’offre nécessaire et le blocage effectif de l’import.
- Avec Essentiel/Pro, copier ou télécharger le modèle de supports dans un PEA puis un compte crypto. L’exemple correspond au compte (`ETF` / `CRYPTO`). Les livrets utilisent `CASH`.
- Remplacer ou supprimer les données fictives avant un véritable import. Prévisualiser les modèles : une ligne valide, en-têtes inchangés. Importer un petit fichier de test et vérifier supports/opérations/valorisations.
- Rejouer un import déjà appliqué : la protection contre les doublons reste active. Un fichier invalide doit donner les erreurs habituelles sans écriture partielle.

## Mesure et services externes — contrôle avant lancement

**Archive historique :** les contrôles PostHog, Google Ads et Stripe ci-dessous décrivent l'ancienne application publique. Ils ne s'appliquent pas à l'application privée, qui ne collecte plus d'analyse produit et ne propose plus de paiement. Le parcours actuel est couvert par les tests d'accès privé et de whitelist.

Ces contrôles nécessitaient le projet PostHog de staging, Google OAuth et Stripe en mode test. La balise Google Ads restait désactivée hors production ; sa vérification distante s’effectuait avec Tag Assistant après le déploiement, campagne en pause. Les tests locaux simulés ne prouvaient pas la configuration distante.

1. Dans une session neuve, ouvrir `/alternative-excel-suivi-patrimoine?utm_source=google&utm_medium=cpc&utm_campaign=excel`. Avant consentement puis après refus : aucun événement PostHog, aucune requête Google Ads et aucun cookie d’acquisition.
2. Autoriser l’analyse : vérifier les événements publics dans PostHog EU avec `campaign_source=google`, `campaign_medium=cpc`, `campaign_name=excel`. En production, vérifier aussi que la balise `AW-18444490956` charge après l’accord. Les montants réels, emails, identifiants Patriviz, URLs brutes et paramètres arbitraires ne doivent pas être présents.
3. Créer réellement un nouvel utilisateur Google après consentement : `signup_completed` apparaît une seule fois dans PostHog et la conversion `Inscription` une seule fois dans Tag Assistant. Une reconnexion ne produit pas ces événements. `signup_started` reste une intention au clic, pas une inscription confirmée.
4. Ajouter puis confirmer une première valorisation : `portfolio_activated` une seule fois pour le profil, même après rechargement ou dans deux onglets. `onboarding_completed` reste un indicateur local au compte et ne doit pas servir de conversion globale.
5. Réaliser un paiement Stripe de test : après la facture positive confirmée par webhook et le retour/rechargement de la page facturation, `subscription_paid` apparaît une fois. Un essai gratuit, une simple ouverture du checkout, un échec de paiement ou une offre attribuée manuellement ne suffisent pas. Un renouvellement ne crée pas une nouvelle acquisition.
6. Retirer le consentement via le footer : arrêt de la collecte et suppression de `patriviz_acquisition`. Un ancien cookie `analytics-consent-v4` doit demander un nouvel accord et ne pas initialiser PostHog ou Google Ads.

Attribution : première campagne reconnue après consentement, conservée au maximum 30 jours ; aucune attribution entre appareils. Sources autorisées : `google`, `meta`, `reddit`, `youtube`, `newsletter`. Canaux : `cpc`, `paid_social`, `sponsor`, `email`, `organic`. Campagnes : `excel`, `patrimoine`, `tableau-de-bord`, `calculateur`, `manuel`, `pea`, `cto`. Les autres libellés sont volontairement ignorés.

Les jalons sont dédupliqués en base avant envoi : une réponse réseau perdue ou un bloqueur peut entraîner un événement manquant. Ce sont des conversions observées parmi les utilisateurs consentants, pas un décompte comptable exhaustif. Les situations antérieures au début de l’observation sont utilisées comme référence et ne sont pas reconstruites en nouvelles conversions.

## Livraison et retour arrière

- Appliquer la migration Prisma `20260910170000_analytics_journey` avant de servir la nouvelle version sur staging, puis relancer les vérifications ci-dessus.
- La nouvelle politique de confidentialité datée du 11/09/2026 entraîne la confirmation de sa version courante. Le consentement analytics v5 est séparé et reste facultatif.
- Les changements de schéma sont additifs. Pour revenir au code précédent, conserver la migration et ses colonnes ; ne pas supprimer les données pour annuler une modification d’interface.
- Les corrections sont réparties en commits calculateurs, parcours public, onboarding/imports, mesure consentie et documentation de vérification.
