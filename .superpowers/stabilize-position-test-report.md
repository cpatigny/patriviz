# Stabilisation du test d'analyse annuelle d'une position

## Périmètre

- Le test `PositionsSection` vérifie uniquement que chaque position expose une action d'analyse avec le bon compte et le bon identifiant, puis que le clic atteint la frontière enfant.
- Le nouveau test `PositionAnnualPerformanceDialog` importe directement le dialogue et vérifie le chargement de l'action, le titre, la description, la synthèse annuelle, les sélecteurs de période et les valeurs formatées.
- Le test `PositionAnnualPerformanceDialogTrigger` reste inchangé et continue de couvrir le chargement différé.
- Aucun code de production et aucun timeout n'ont été modifiés.

## Red / green

1. Premier rouge du test direct : le module serveur Auth.js était importé avant la frontière mockée (`SyntaxError: Cannot use import statement outside a module`). Le composant est donc importé dynamiquement après installation du mock, tout en restant un import direct du dialogue et non du déclencheur différé.
2. Rouge comportemental : sans résultat configuré, le dialogue échouait dans `loadPortfolioPositionAnalysisAction(...).then(...)`, confirmant que le test traverse bien l'action réelle du composant.
3. Premier passage groupé : 48/49 tests passaient ; le double de frontière avait omis le libellé visible `Voir l'analyse` pour la variante texte. Le double reproduit désormais ce contrat.
4. Vert répété : les trois fichiers ciblés passent trois fois de suite, 49/49 tests à chaque exécution (15,118 s, 14,865 s et 11,437 s).
5. Revue : le faux thenable synchrone a été remplacé par `mockResolvedValue`, donc par une vraie promesse native. Le test neutralise seulement l'ordonnancement de `useTransition` afin de tester de manière déterministe la résolution asynchrone de l'action, sans modifier le produit.
6. Revue : la frontière parent vérifie désormais `accountId`, `positionId` et `currency` sur toutes les instances rendues. L'assertion de clic interne au double a été supprimée.

## Commandes de vérification

```powershell
npx jest --runInBand --runTestsByPath 'app/accounts/[accountId]/_components/positions-section.test.tsx' 'app/accounts/[accountId]/_components/position-annual-performance-dialog.test.tsx' 'app/accounts/[accountId]/_components/position-annual-performance-dialog-trigger.test.tsx'
npx eslint 'app/accounts/[accountId]/_components/positions-section.test.tsx' 'app/accounts/[accountId]/_components/position-annual-performance-dialog.test.tsx'
npm run typecheck
npm run test:run
```

## Résultats finaux

- ESLint ciblé : sortie 0, aucune erreur.
- TypeScript (`tsc --noEmit`) : sortie 0.
- Suite complète : 370 suites sur 370 et 2 516 tests sur 2 516 passent en 151,51 s.
- L'ancien test fragile n'importe plus le dialogue lourd depuis `PositionsSection`; le dialogue et le déclencheur différé restent couverts séparément.

Après corrections de revue :

- Trois nouvelles exécutions ciblées passent, 49/49 tests à chaque fois (10,927 s, 10,365 s et 11,485 s).
- ESLint ciblé et `tsc --noEmit` passent en sortie 0.
- La suite complète repasse avec 370/370 suites et 2 516/2 516 tests en 157,34 s.
