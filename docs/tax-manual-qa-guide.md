# QA manuelle fiscalité

Cette checklist couvre les scénarios fiscaux à vérifier après un changement de
calcul ou d’UI fiscale.

## Dashboard

1. Ouvrir `/dashboard`.
2. Vérifier que `Valeur du patrimoine` reste le montant brut principal.
3. Vérifier que `Après fiscalité estimée` affiche :
   - un total simple quand tout est estimable ;
   - une estimation partielle quand au moins un compte est partiel ;
   - un détail séparant les montants bruts non estimables uniquement s’il y en
     a.
4. Ouvrir `Voir pourquoi` ou `Voir le détail` et vérifier que les comptes
   concernés ont une raison compréhensible et un lien utile quand une action est
   possible.

## Page Compte

1. Ouvrir un PEA de plus de 5 ans puis un PEA de moins de 5 ans.
2. Vérifier que `Dernière valorisation` et `Plus-value latente` affichent une
   estimation fiscale différente selon le seuil de 5 ans.
3. Ouvrir une assurance-vie de plus de 8 ans et changer le foyer fiscal dans les
   paramètres.
4. Vérifier que l’abattement personne seule / couple change les montants après
   fiscalité quand les gains dépassent les abattements.
5. Ouvrir le drawer `Voir le détail fiscal` et vérifier :
   - le scénario ;
   - les montants utilisés ;
   - les paramètres fiscaux ;
   - les données fiscales utilisées ;
   - les points d’attention ;
   - les sources officielles.

## Historique fiscal manuel

1. Sur un compte assurance-vie, ajouter une prime, un produit taxable et des
   prélèvements sociaux déjà payés.
2. Choisir `Fonds euros` puis `Unités de compte` sur les produits concernés.
3. Enregistrer, modifier, puis supprimer une ligne.
4. Vérifier que le drawer de méthode reflète les données ajoutées.

## Scénarios spécifiques

1. CTO complet : le PRU doit être calculé depuis les lots ou opérations.
2. CTO incomplet ou transfert entrant sans PRU : l’estimation doit rester
   partielle.
3. Crypto avec acquisition simple : estimation partielle avec avertissement
   crypto.
4. Crypto avec conversion ou cession : avertissement sur l’historique fiscal
   complet.
5. PER capital avec TMI et versements déduits : la part capital doit utiliser le
   TMI.
6. PER avec historique fiscal déduit / non déduit : la répartition doit venir de
   l’historique disponible.
7. PEE/PERCO avec date de disponibilité future : estimation partielle avec
   raison explicite.
8. PEL/CEL avant/après 2018 et seuil 12 ans : règle différente attendue.

## Commandes minimales

```bash
npm run typecheck
npm run lint
npm run test:run
```
