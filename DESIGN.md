# Patriviz Design System

<!-- impeccable:design-schema 1 -->

## Visual World

Patriviz utilise le langage familier d’un SaaS financier contemporain, exécuté avec précision. Sa personnalité ne repose pas sur des artifices décoratifs, mais sur la qualité de la hiérarchie financière, les relations entre données et la transparence des calculs.

Le système doit paraître sérieux, calme et maîtrisé. Il ne doit ressembler ni à une banque grand public chaleureuse, ni à un terminal de trading agressif, ni à un catalogue de cartes SaaS interchangeables.

## Brand Invariants

- Le logo Patriviz existant est conservé strictement, sans nouvelle interprétation ou symbole généré.
- Le vert Patriviz reste l’accent principal.
- Les thèmes clair et sombre sont deux expressions complètes du même système.
- Les chiffres importants emploient une typographie tabulaire ou monospace adaptée.
- Les données synthétiques sont explicitement identifiées comme exemples fictifs.

## Color and Material

### Dark

- Fond bleu-pétrole presque noir (`#0a151b`), sans halo ni dégradé décoratif.
- Surfaces graphite bleu-pétrole (`#101e24`) partagées par les cartes, dialogues, drawers et popovers ; surfaces élevées et survols légèrement éclaircis, sans ombres abondantes.
- Vert Patriviz réservé aux actions, variations, états et relations significatives.
- Texte principal blanc cassé ; texte secondaire gris lisible.

### Light

- Fond blanc cassé et surfaces très légèrement différenciées.
- Texte graphite, jamais noir absolu dominant.
- Vert Patriviz plus contenu pour conserver le contraste et éviter l’effet promotionnel.
- Graphiques, séparateurs et états restent lisibles sans dépendre d’une inversion automatique du thème sombre.

## Typography

- Sans-serif actuelle pour la navigation, les titres et le texte fonctionnel.
- Monospace/tabulaire pour les valeurs, variations, dates et rapprochements financiers.
- Hiérarchie courte : un chiffre dominant, quelques indicateurs secondaires, détails à la demande.
- Les surtitres uppercase sont utilisés avec parcimonie et ne précèdent pas chaque section.

## Composition

- La première vue doit répondre à une question financière avant de présenter les modules.
- Les règles, alignements et rapprochements remplacent une partie des cartes encadrées.
- Les cartes sont réservées aux objets réellement indépendants ou interactifs.
- Les sections alternent synthèse, analyse et respiration ; elles ne répètent pas toutes titre, description et grille.
- Les états de fraîcheur, couverture et confiance sont visibles près des chiffres qu’ils qualifient.

## Data Visualization

- Chaque graphique répond à une question explicite.
- Les périodes et dates de référence sont visibles et cohérentes.
- Les séries temporelles disposent d’un résumé textuel ou tabulaire accessible.
- La couleur ne porte jamais seule le sens ; signes, labels et valeurs restent explicites.
- Les rapprochements indiquent honnêtement les parts non attribuables ou partielles.

## Motion

- Animation courte et fonctionnelle lors d’un changement de période, d’une actualisation ou d’un rapprochement.
- Aucun mouvement décoratif continu.
- Les transitions respectent `prefers-reduced-motion` et le contenu reste visible sans animation.
- Les courbes Recharts partagent un tracé d’entrée et une transition de données de 900 ms, sans délai, en `ease-out` ; le mode `auto` respecte la réduction des animations. Axes et indicateurs restent immédiatement disponibles.

## Responsive

- Desktop privilégie la comparaison et l’analyse côte à côte.
- Mobile montre d’abord valeur, variation, fraîcheur et alertes prioritaires.
- Les analyses détaillées utilisent onglets, accordéons ou navigation dédiée plutôt qu’un empilement intégral.
- Les thèmes clair et sombre sont contrôlés sur desktop et mobile.

## Accueil public et pages de présentation

- L’accueil juxtapose une présentation courte du produit et une synthèse fictive, puis montre quatre vues de la démo avec des aperçus natifs HTML/CSS : tableau de bord, registre des comptes, détail d’un PEA et allocation. Les chiffres proviennent des données fictives de la démo ; chaque aperçu mène à sa vue publique en lecture seule. La connexion Google reste réservée aux personnes invitées. L’accueil ne propose ni inscription publique ni tarif.
- Les pages de compte présentent des positions et des explications adjacentes ; consolidation, méthode manuelle, comparaison et documentation utilisent leurs propres compositions. La procédure CSV est numérotée, les listes informatives ne le sont pas.
- La comparaison Excel reprend les actions vertes de l’accueil et montre le même exemple fictif en tableur puis dans Patriviz, avant le comparatif. Elle conserve un tableau sémantique sur ordinateur et présente chaque critère avec deux valeurs nommées sur mobile. Le démarrage est expliqué en trois étapes ; une action finale suit la FAQ. Les sections FAQ et liens utiles portent directement leur titre, sans surtitre décoratif.
- Le suivi de patrimoine relie trois comptes à leur total et à une répartition légendée. Le guide tableau de bord réutilise l’aperçu fictif de l’accueil avec trois explications de lecture. Le suivi manuel montre une valorisation avant/après et son effet sur le total, sans confondre variation et performance. Ces pages partagent les actions vertes, les conditions de démarrage et un rappel final des actions.
- Le calculateur général met en avant son bouton d’exemple et propose le suivi facultatif juste après l’outil, avant le guide. Les calculateurs spécialisés conservent leur disposition.
- Les calculateurs séparent les régions « Vos données » et « Vos résultats », côte à côte sur grand écran et en lecture verticale sur téléphone. Ils conservent les fonctions de calcul, les états non calculables et l’enregistrement explicite des scénarios.
- Les pages de comptes partagent les actions vertes mais différencient la lecture : positions PEA, opérations CTO, poids des supports d’assurance-vie, répartition PEA/CTO du portefeuille boursier. Les valeurs illustratives restent cohérentes et explicitement fictives.
- Les guides CSV et plus-values montrent respectivement les étapes avant application et trois mesures non additionnables, avant leur article avec sommaire. Le guide sans connexion bancaire relie les données choisies au suivi et explique la mise à jour volontaire.
- Le répertoire d’outils organise le choix par question et données disponibles. Les calculateurs spécialisés mettent l’exemple avant la saisie et proposent des ancres de lecture. La documentation des méthodes sépare formule, exemple et limites.
- L’en-tête de l’accueil conserve le logo, le choix du thème et, sur desktop, le rappel de l’accès sur invitation. La navigation interne de la démo reste distincte de l’accueil.

Ces faits décrivent l’implémentation, pas une validation visuelle finale. La comparaison aux compositions approuvées et la vérification visuelle interactive après les dernières corrections restent à confirmer.
