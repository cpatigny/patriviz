# Fiscalité Patriviz

Patriviz affiche des estimations fiscales informatives. Le moteur ne persiste
pas de montants calculés comme `estimatedTax`, `afterTaxValue` ou une valeur
fiscale nette. Il persiste seulement des faits exploitables : comptes,
opérations, valorisations, paramètres fiscaux utilisateur et données fiscales
ajoutées à l’historique d’un compte.

## Modifier une règle fiscale

Les règles versionnées sont définies dans
`lib/portfolio/tax/rules/portfolio-tax-rules.ts`.

Avant de modifier le moteur, identifier le niveau de changement :

- Si la loi change seulement un taux, un seuil, un abattement, une date pivot,
  une période de validité ou une source officielle, modifier la règle concernée
  dans `PORTFOLIO_TAX_RULES`. Le calculateur doit continuer à lire la valeur
  depuis la règle, sans nouveau littéral fiscal dans le code applicatif.
- Si la loi change la méthode de calcul, les conditions d’éligibilité, les
  données nécessaires ou le scénario utilisateur expliqué dans l’UI, modifier
  aussi le calculateur dans `lib/portfolio/tax/estimates/`, les imports CSV si
  les faits fiscaux attendus changent, les textes d’explication et les tests.
- Si le nouveau régime doit coexister avec l’ancien, ajouter une nouvelle règle
  versionnée avec ses propres bornes `effectiveFrom` / `effectiveTo` au lieu de
  remplacer silencieusement l’ancienne règle.

Pour modifier une règle :

1. Créer une nouvelle règle ou mettre à jour la règle active avec un `id`
   explicite, une période `effectiveFrom` / `effectiveTo` et un libellé
   utilisateur.
2. Attacher au moins une source officielle dans `sourceNotes`, avec son URL et
   la date d’accès.
3. Éviter les libellés techniques dans l’UI : `rule.id` sert au debug et aux
   tests, `rule.label` sert à l’affichage.
4. Mettre à jour `PORTFOLIO_TAX_RULES_REVIEWED_AT` après vérification des
   sources officielles. Les tests utilisent
   `PORTFOLIO_TAX_RULE_SOURCE_MAX_AGE_DAYS` pour signaler les sources trop
   anciennes.
5. Vérifier les bornes de validité avec `isPortfolioTaxRuleEffectiveOn` :
   `effectiveFrom` est inclusif, `effectiveTo` est inclusif, et la comparaison
   se fait sur la date UTC `YYYY-MM-DD`.
6. Vérifier les alertes de gouvernance avec
   `getPortfolioTaxRuleFreshnessDiagnostics` : sources trop anciennes, sources
   datées dans le futur, règles expirées et règles proches de leur
   `effectiveTo`.
   En local ou en CI, le même contrôle peut être lancé avec
   `npm run check:tax-freshness`.
7. Ajouter ou mettre à jour les tests de calcul dans
   `lib/portfolio/tax/estimates/portfolio-tax-estimates.test.ts`.
8. Ajouter ou mettre à jour les tests de gouvernance dans
   `lib/portfolio/tax/rules/portfolio-tax-rules.test.ts`.

## Hypothèses produit

La v1 suppose un résident fiscal français et applique les règles configurées au
scénario `FULL_LIQUIDATION_TODAY`. Ce n’est pas un simulateur officiel, ni une
aide à la déclaration.

Quand l’historique réel manque, l’estimation doit rester `partial` ou
`not_estimable`, avec une raison précise et une action possible dans l’UI.

## Critères production

Une évolution fiscale est prête à partir en production seulement si ces points
sont vrais :

1. Les montants calculés restent non persistés : pas de table ni de champ
   `estimatedTax`, `afterTaxValue`, `taxableGain` ou équivalent dans Prisma.
2. Les règles fiscales actives ont un libellé public, une période de validité,
   des sources officielles et une date d’accès récente.
3. Les calculateurs utilisent une date d’estimation explicite et les tests
   couvrent les seuils exacts : PEA 5 ans, assurance-vie 8 ans, PEL 12 ans et
   règles avant/après 2018 quand elles s’appliquent.
4. Les comptes partiels ou non estimables exposent une raison structurée, les
   données manquantes et un lien vers la bonne section quand l’utilisateur peut
   corriger l’information.
5. Les imports fiscaux ne créent que des faits fiscaux audités, jamais de
   snapshots d’estimation, et la revue affiche les données utilisées avant
   application.
6. Les comptes demo listés dans `docs/tax-manual-qa-guide.md` couvrent les
   scénarios estimable, partiel, non estimable et exempt.
7. `npm run check:fiscal`, `npm run test:run`, `npm run test:e2e:fiscal`,
   `npm run typecheck` et `npm run lint` passent.

## Validation avant commit

Pour un changement fiscal, lancer au minimum :

```bash
npm run check:fiscal
npm run check:tax-rules
npm run check:tax-freshness
npm run test:run -- lib/portfolio/tax/estimates/portfolio-tax-estimates.test.ts lib/portfolio/tax/rules/portfolio-tax-rules.test.ts
npm run test:e2e:fiscal
npm run typecheck
npm run lint -- lib/portfolio/tax/estimates/portfolio-tax-estimates.ts lib/portfolio/tax/rules/portfolio-tax-rules.ts
```

Si le changement touche le dashboard ou la page compte, ajouter le test de
composant concerné et vérifier manuellement les drawers de méthode de calcul.
Les drawers qui expliquent un calcul partiel doivent afficher une raison courte,
la section `Données à compléter` quand un `missingInput` structuré existe, puis
les liens de correction vers le compte, le profil fiscal ou l’historique fiscal.

## Imports fiscaux

Les imports CSV ne doivent pas créer directement des estimations fiscales. Ils
créent seulement des faits fiscaux revus par l’utilisateur :

1. parser le fichier via le parseur dédié dans `lib/portfolio/*-tax-import-csv.ts`
   et l’exporter depuis `lib/portfolio/tax/imports/portfolio-tax-import-csv.ts` ;
2. stocker un batch et des lignes dans `PortfolioTaxImportBatch` /
   `PortfolioTaxImportRow` ;
3. afficher les lignes normalisées sur la page du compte ;
4. appliquer les lignes validées vers l’historique fiscal du compte ;
5. recalculer les estimations à la lecture depuis cet historique.

Les contrôles de cohérence réutilisables, par exemple pour les cessions crypto,
doivent rester dans des modules purs partagés par l’import et le calculateur
afin d’éviter deux définitions divergentes d’une même règle d’entrée.

Quand un format d’import change, couvrir au minimum le parser, le service
d’application, la carte de revue et un scénario E2E ciblé :

```bash
npm run test:run -- --runTestsByPath lib/portfolio/tax/imports/portfolio-tax-import-csv.test.ts lib/portfolio/tax/imports/portfolio-tax-imports.test.ts app/accounts/[accountId]/_tax/account-tax-import-card.test.tsx
npx playwright test tests/e2e/portfolio-tax-imports.spec.ts -g "crypto fiscal import can be staged"
```

`npm run check:fiscal` lance déjà les tests unitaires et composants des imports
fiscaux : parseurs CSV, service d’application, repository de staging et carte de
revue sur la page compte. Ajouter quand même un E2E ciblé dès que le changement
affecte ce que l’utilisateur voit dans la revue ou la possibilité d’appliquer un
batch.

La revue d’import doit afficher les données fiscales déterminantes avant
application : régime du produit, type de support, prix de revient, frais,
valeur de portefeuille crypto, ou autre donnée utilisée ensuite par le moteur.
Un import qui ajoute un nouveau régime ou un nouveau type de ligne doit donc
mettre à jour à la fois le parser, la colonne `Données fiscales` et un E2E de
revue.
