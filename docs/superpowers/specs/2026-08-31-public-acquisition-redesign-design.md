# Refonte des pages publiques Patriviz

## Décision validée

Les trois compositions présentées le 31 août 2026 sont retenues ensemble : landing de démonstration, page SEO PEA centrée sur un exemple et calculateur centré sur la saisie et le résultat. Ce ne sont pas trois alternatives.

L'objectif est de rendre les pages plus distinctives et compréhensibles, puis de faciliter la découverte et l'inscription. Aucune amélioration chiffrée de conversion n'est promise.

Les maquettes locales sont conservées dans `.impeccable/public-pages-preview/.impeccable/mocks/` : `landing.png`, `pea.png`, `calculator.png`. Elles fixent la composition de départ ; le présent document conserve les décisions indépendamment de ces fichiers ignorés par Git. Elles ne représentent pas encore toutes les sections ni les versions mobiles.

## Invariants

- Réutiliser strictement le logo existant, Manrope et les styles numériques actuels.
- Conserver le vert Patriviz, les surfaces pétrole du thème sombre et le thème clair complet. Chaque route existe dans les deux thèmes.
- Conserver le contrôle de thème, les parcours de connexion, les offres et tarifs issus des constantes existantes.
- Ne modifier ni calcul financier, ni règle fiscale, ni validation, ni synchronisation, ni persistance.
- Préserver consentement et mesure d'audience existants : ne pas masquer le consentement pour embellir la première vue.
- Aucun témoignage, volume de clients, gain promis ou automatisation inventés. Les aperçus financiers sont explicitement fictifs.
- Les champs, textes et graphiques de production sont du HTML et des composants accessibles, jamais des captures générées utilisées comme interface.

## Périmètre

### Landing `/`

Conserver l'esprit de la hero : titre « Votre patrimoine, enfin lisible. », texte à gauche, preuve produit à droite. Le sous-titre explique les enveloppes et l'absence de connexion bancaire sans présenter le suivi manuel comme automatique.

Sur desktop, l'aperçu occupe un peu plus de la moitié de la largeur. Il montre une synthèse patrimoniale, une courbe et une répartition, avec moins de détails qu'un dashboard complet. Sur mobile, texte et actions précèdent un aperçu simplifié et lisible, et non une capture desktop réduite.

Actions : « Commencer gratuitement » en principal ; « Essayer la démo » en secondaire. Réassurance courte sur l'absence de carte bancaire et la saisie/import. Réutiliser les destinations, paramètres et événements analytiques existants.

Déroulé après la hero :

1. Démonstration « Votre patrimoine augmente. Mais grâce à quoi ? » : séparer apports et gains à partir d'un exemple cohérent.
2. Exemple concret de compte : relier supports, opérations et valorisations sans répéter une grille de fonctionnalités.
3. Démarrage progressif : premier compte, situation actuelle, enrichissement facultatif de l'historique. Montrer les étapes sans imposer une fréquence de mise à jour.
4. Tarifs : préserver l'organisation appréciée et les comportements mensuel/annuel, avec seulement les ajustements nécessaires aux deux thèmes.
5. Questions courtes sur les véritables hésitations, puis dernière invitation à essayer.

Les liens vers les ressources restent accessibles, mais ne forment plus une longue section de cartes promotionnelles concurrentes. Préserver le maillage sans reproduire le catalogue actuel.

### Pages SEO

Réutiliser les éléments de marque et les composants, pas un déroulé universel. Organiser les compositions par intention :

| Famille                | Routes                                                                           | Preuve et structure                                                                                    |
| ---------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Compte et portefeuille | `/suivi-pea`, `/suivi-cto`, `/suivi-assurance-vie`, `/suivi-portefeuille-bourse` | Exemple adapté, explications liées aux informations visibles, démarrage et particularités du compte    |
| Vue consolidée         | `/suivi-patrimoine`, `/tableau-de-bord-patrimoine`                               | Synthèse multi-comptes, relation entre indicateurs, démonstration du bénéfice de consolidation         |
| Méthode de suivi       | `/suivi-patrimoine-manuel`, `/suivi-patrimoine-sans-connexion-bancaire`          | Parcours, contrôle des données, effort et limites explicités                                           |
| Comparaison            | `/alternative-excel-suivi-patrimoine`                                            | Comparaison concrète des usages et compromis, pas une liste caricaturale de défauts d'Excel            |
| Documentation          | `/import-csv-portefeuille`, `/suivi-plus-values`, `/methode-calculs`             | Lecture structurée, sommaire si utile, exemple, explications et limites proches des notions concernées |

La maquette PEA fixe la composition de sa famille : titre large, introduction courte et CTA ; tableau de positions occupant environ deux tiers de la zone de preuve ; explications non encadrées à droite ; bandeau de démarrage depuis un compte existant. Sur mobile, le tableau devient une lecture compacte par support et les explications suivent la preuve.

Préserver les contenus utiles et leur intention de recherche. Les réécritures raccourcissent, clarifient et redistribuent ; elles ne suppriment pas les limites métier pour alléger la page. Chaque page garde des exemples et questions propres à son sujet.

### Calculateurs et index des outils

Routes : `/outils`, `/calculateur-performance-portefeuille`, `/calculateur-modified-dietz`, `/calculateur-tri-portefeuille`, `/calculateur-twr`.

Remplacer la grande introduction commerciale par un titre court et l'accès direct à l'outil. Sur desktop, saisie à gauche et résultat à droite. Sur mobile, lecture verticale : champs, action, résultat ; aucun bloc marketing intercalé.

Garder les modes, exemples, données nécessaires et calculs actuels. Le rendu met en évidence le résultat principal, sa période, sa méthode et ses limites ; il ne confond pas performance de période et rendement annualisé. Un exemple n'est affiché comme résultat que lorsque ses données sont effectivement chargées. Les états vides, erreurs et résultats non calculables restent explicites.

La comparaison visuelle valeur initiale/finale n'est pertinente que pour les cas où elle ne fait pas passer les apports pour du rendement. Avec des mouvements, présenter séparément les flux et le gain calculé. Toute barre quantitative emploie une échelle cohérente.

Après l'outil : explication de la méthode, exemple pédagogique, FAQ et liens utiles. L'inscription reste secondaire, présentée comme une possibilité de suivre ces informations dans le temps. Aucun enregistrement automatique du calcul ponctuel n'est promis.

## Corrections à appliquer aux images approuvées

- PEA : remplacer le texte généré « Connectez ou créez votre PEA » par l'ajout d'un compte existant dans Patriviz. Patriviz n'ouvre ni ne connecte de PEA.
- Landing : le montant de variation et la courbe doivent couvrir la même période. Le pourcentage de variation patrimoniale ne doit pas être présenté comme une performance hors apports.
- Décomposition : un transfert interne n'est pas un apport net au patrimoine consolidé. Employer les contrats métier existants.
- Calculateur : les proportions des barres doivent correspondre aux valeurs, sans axe tronqué trompeur.
- Harmoniser le header entre les trois familles : même logo, navigation, thème et accès au compte. Les différences générées dans les images ne sont pas des décisions de navigation.
- Ne pas reproduire les textures, légers dégradés, imprécisions typographiques ou icônes approximatives générés. Utiliser les tokens, fontes et composants réels.

## Architecture de présentation

- Décomposer `app/page.tsx` en sections dédiées plutôt que prolonger son monolithe.
- Conserver les configurations de contenu SEO, mais donner aux familles des compositions explicites, indépendantes du libellé des titres.
- Réutiliser les primitives communes : header, boutons, accordéons, champs, graphiques et tokens. Un aperçu marketing utilise un jeu de données fictif léger ; il ne charge aucun serveur de données authentifié.
- Séparer présentation du calculateur et fonctions de calcul existantes. Garder rendu serveur et hydratation limitée aux interactions.
- Les changements sont locaux aux pages publiques. Ne pas refondre les composants globaux au détriment du dashboard ou des comptes.

## SEO, accessibilité et performance

- Conserver URLs, canoniques, métadonnées, liens internes et données structurées ; aligner les FAQ structurées sur les questions réellement visibles.
- Garder un H1 pertinent par page et des sections sémantiques. Les textes importants restent dans le HTML serveur.
- Actions utilisables au clavier avec focus visible, contrôles nommés, messages associés aux champs et graphiques accompagnés d'une lecture textuelle.
- Préserver contrastes et lisibilité dans les deux thèmes. Pas d'information portée uniquement par la couleur.
- Éviter les animations décoratives continues, respecter la réduction des mouvements et éviter les décalages de mise en page.
- Vérifier les largeurs téléphone, tablette et desktop, les titres longs et les montants importants.

## Validation et ordre de réalisation

1. Implémenter la landing et ses sections complètes, puis vérifier les deux thèmes et le mobile.
2. Implémenter la page PEA représentative, puis décliner les familles SEO en conservant leur contenu spécifique.
3. Recomposer le calculateur représentatif, puis les trois méthodes spécialisées et `/outils`.
4. Vérifier les routes publiques ensemble : cohérence, maillage, consentement, parcours d'inscription et absence de régression sur la démo.

Tests : mettre à jour les assertions de présentation ; conserver les tests de calcul et ajouter la couverture des états de résultat, de la navigation et des CTA. Exécuter les suites pertinentes, lint, TypeScript, encodage, build et parcours E2E publics. Avant livraison, contrôler visuellement les trois représentants sur mobile et desktop, dans les deux thèmes, ainsi que toute famille dont la composition diffère.

## Hors périmètre

Pas de nouveau calcul, de nouvelle offre, de banque connectée, de changement des pages authentifiées, de refonte des documents légaux ou de nouvelle collecte analytique. Aucun déploiement ni fusion sans demande de l'utilisateur.
