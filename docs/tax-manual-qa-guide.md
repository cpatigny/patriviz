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
5. Vérifier que le drawer affiche `Fiabilité`, `Statut` et
   `Complétude des données fiscales` pour chaque compte ou gain listé.
6. Vérifier que le drawer affiche `Données à compléter` quand le moteur connaît
   précisément l’information manquante : PRU, mode de sortie, TMI, historique
   fiscal ou date de disponibilité.
7. Pour un PRU incomplet, un historique crypto incomplet ou un historique
   assurance-vie incomplet, vérifier que `Modifier` renvoie vers la section
   `Données fiscales utilisées pour l’estimation` du compte concerné.
8. Si un drawer dashboard affiche une règle fiscale qui n’est pas effective à
   la date d’estimation, vérifier que l’avertissement de validité apparaît sans
   afficher l’identifiant technique de la règle.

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
   - les entrées de calcul (`Valeur retenue`, `Prix de revient`, `Versements`,
     `Abattement`, `TMI` selon le type de compte) ;
   - les paramètres fiscaux ;
   - la date d’estimation ;
   - le statut, la fiabilité et la complétude ;
   - les données fiscales utilisées ;
   - les points d’attention ;
   - les sources officielles et leur date de consultation.
6. Si une règle affichée n’est pas effective à la date d’estimation, vérifier
   que le drawer affiche l’avertissement de validité de règle.
7. Quand le drawer liste des données manquantes liées au PRU, aux cessions
   crypto ou aux versements assurance-vie, vérifier que `Modifier` renvoie vers
   l’historique fiscal du compte.

## Paramètres fiscaux

1. Ouvrir `/settings`.
2. Dans `Moins-values mobilières reportables`, renseigner une ligne par année,
   par exemple `100,00` pour `2024`, cliquer sur `Ajouter une année`, puis
   renseigner `200,00` pour `2025` et enregistrer.
3. Ouvrir un CTO avec PRU complet et gain positif.
4. Vérifier que `Dernière valorisation` et `Plus-value latente` utilisent une
   fiscalité plus faible que sans moins-value reportable.
5. Ouvrir `Voir le détail fiscal` et vérifier que le drawer affiche
   `Moins-values mobilières reportables 2024` et `Moins-values mobilières
reportables 2025` dans les données de calcul.
6. Supprimer les lignes dans `/settings`, enregistrer, puis vérifier que le CTO
   revient au calcul sans moins-value reportable.
7. Renseigner une année dont le délai de report est dépassé, puis vérifier que
   l’estimation ignore la moins-value et affiche un point d’attention indiquant
   que le délai de report est dépassé.

## Historique fiscal manuel

1. Sur un compte assurance-vie, ajouter une prime, un produit taxable et des
   prélèvements sociaux déjà payés.
2. Choisir `Fonds euros` puis `Unités de compte` sur les produits concernés.
3. Enregistrer, modifier, puis supprimer une ligne.
4. Vérifier que le drawer de méthode reflète les données ajoutées.
5. Tester un montant, une quantité ou un prix unitaire égal à `0` : le
   formulaire doit afficher une erreur et ne doit pas créer de donnée fiscale.

## Import fiscal crypto

1. Ouvrir un compte crypto.
2. Coller un CSV avec les colonnes `date`, `type`, `position`, `montant`,
   `frais`, `prix total acquisition portefeuille` et
   `valeur portefeuille avant cession`.
   Vérifier au moins un fichier séparé par `;` et un fichier séparé par `,`.
   Vérifier aussi un export avec en-têtes anglais : `operation date`,
   `operation`, `amount`, `fees`, `quantity`, `unit price`,
   `global acquisition cost` et `portfolio value before disposal`.
3. Cliquer sur `Préparer l’import`.
4. Vérifier que la revue affiche chaque ligne normalisée : date, opération,
   montant, PRU, frais et statut.
   Vérifier aussi le récapitulatif du batch : lignes prêtes, en erreur,
   appliquées, ignorées ou en attente selon le cas.
5. Cliquer sur `Appliquer`.
6. Vérifier que le batch passe en `appliqué`, que la ligne passe en `appliquée`
   et que l’historique fiscal du compte contient la donnée créée.
7. Tester aussi un CSV invalide : la ligne doit apparaître `en erreur`, le
   bouton `Appliquer` ne doit pas être proposé, et `Ignorer` doit passer le
   batch en `ignoré`.
8. Tester un CSV mixte avec une ligne valide et une ligne invalide : ignorer
   seulement la ligne invalide, puis vérifier que `Appliquer` devient
   disponible pour la ligne valide restante.
9. Réimporter exactement la même ligne après application : le second import
   doit passer `en erreur` avec `Donnée fiscale déjà présente` et ne doit pas
   créer de doublon dans l’historique fiscal.
10. Renseigner une colonne `position` avec un libellé inexistant : l’application
    doit afficher `Position introuvable` et proposer de corriger le CSV ou de
    laisser la colonne vide.
11. Tester aussi les libellés `Cash-out` et `Retrait fiat` dans la colonne
    `type` : ils doivent être reconnus comme des cessions crypto.
12. Sur une ligne `Cession`, vérifier que la colonne `Données fiscales` affiche
    le prix total d’acquisition du portefeuille et la valeur du portefeuille
    avant cession quand ces colonnes sont présentes.
13. Tester une ligne `Cession` sans prix total d’acquisition du portefeuille ni
    valeur du portefeuille avant cession : la revue d’import doit afficher que
    ces données crypto sont incomplètes et que l’estimation restera partielle.
14. Tester une cession crypto incohérente : frais supérieurs au montant de
    cession, puis montant net cédé supérieur à la valeur du portefeuille avant
    cession. La ligne doit passer `en erreur`, le batch ne doit pas être
    applicable tant que cette ligne n’est pas ignorée ou corrigée.
15. Tester une ligne crypto avec `montant` égal à `0`, puis une ligne avec
    `quantité` ou `prix unitaire` égal à `0` : chaque ligne doit passer
    `en erreur` et ne doit créer aucune donnée fiscale.

## Import fiscal CTO

1. Ouvrir un compte CTO.
2. Coller un CSV avec les colonnes `date`, `type`, `position`, `montant`,
   `prix de revient`, `frais`, `quantité`, `prix unitaire` et `note`.
   Vérifier aussi un export avec en-têtes anglais : `transaction date`,
   `transaction type`, `asset`, `amount`, `cost basis`, `fees`, `quantity` et
   `unit price`.
3. Tester une ligne `Achat` avec prix de revient et frais : elle doit être
   normalisée en `Acquisition`.
4. Tester une ligne `Vente` / `Cession` avec prix de revient cédé : elle doit
   être normalisée en `Cession`, puis réduire le PRU restant utilisé dans le
   drawer de méthode fiscale après application.
   Vérifier aussi que la revue affiche la quantité et le prix unitaire quand
   ces colonnes sont présentes.
5. Tester aussi les alias `Buy`, `Sell` et `Transfer in` : ils doivent être
   reconnus comme acquisition, cession et transfert entrant.
6. Tester une ligne `Transfert entrant` sans prix de revient : elle doit être
   acceptée comme donnée disponible mais laisser le calcul partiel tant que le
   PRU manque.
7. Cliquer sur `Préparer l’import`, vérifier le batch `Import CSV CTO`, puis
   cliquer sur `Appliquer`.
8. Vérifier que le batch passe en `appliqué`, que la ligne passe en `appliquée`
   et que l’historique fiscal contient `Prix de revient de titres` ou
   `Cession de titres` ou `Transfert entrant avec prix de revient` selon le
   type importé.
9. Sur `[Démo+] CTO Dividendes`, ouvrir `Voir le détail fiscal` et vérifier que
   la méthode mentionne `Prix de revient CTO calculé en FIFO` pour la vente
   partielle Microsoft, puis affiche que les moins-values reportables hors
   compte ne sont pas prises en compte.
10. Renseigner une moins-value mobilière reportable dans `/settings`, revenir sur
    le même CTO et vérifier que le drawer indique que cette moins-value
    renseignée réduit l’assiette taxable estimée. Vérifier aussi que l’année de
    moins-value apparaît dans les données de calcul.
11. Tester une ligne CTO avec `montant` égal à `0`, puis une ligne avec
    `quantité` ou `prix unitaire` égal à `0` : chaque ligne doit passer
    `en erreur` et ne doit pas être applicable.
12. Tester une ligne CTO avec `prix de revient` égal à `0` : elle doit passer
    `en erreur`, car un PRU nul rendrait la cession ou l’acquisition
    fiscalement inexploitable.

## Import fiscal assurance-vie

1. Ouvrir un compte assurance-vie.
2. Coller un CSV avec les colonnes `date`, `type`, `position`, `montant`,
   `support` et `note`.
   Vérifier aussi un export avec en-têtes anglais : `executed at`,
   `operation type`, `amount`, `asset`, `asset type` et `notes`.
3. Tester une ligne `Prime avant 2017`, une ligne `Prime depuis 2017`, une ligne
   `Produit taxable`, une ligne `Produit avant 2017` et une ligne
   `Prélèvements sociaux`.
4. Tester aussi les alias `Versement pre-2017`, `Versement post-2017`,
   `Plus value` et `PS`.
5. Vérifier que `Fonds euros` et `Unités de compte` sont correctement reconnus.
6. Cliquer sur `Préparer l’import`, vérifier le batch
   `Import CSV assurance-vie`, puis cliquer sur `Appliquer`.
7. Vérifier que l’historique fiscal contient les primes, produits taxables et
   prélèvements sociaux importés, et que le drawer de méthode les reprend.
8. Sur un contrat de plus de 8 ans avec prime et produit `avant 2017`, vérifier
   que l’estimation après fiscalité utilise l’historique importé au lieu de
   rester partielle uniquement à cause du régime historique.
9. Tester une ligne assurance-vie avec `montant` égal à `0` : elle doit passer
   `en erreur` et ne doit pas être applicable.

## Import fiscal épargne salariale

1. Ouvrir un compte PEE ou PERCO.
2. Coller un CSV avec les colonnes `date`, `type`, `position`, `montant`,
   `date de disponibilité` et `note`.
   Vérifier aussi un export avec en-têtes anglais : `transaction date`,
   `operation`, `amount`, `asset`, `available at` et `notes`.
3. Tester une ligne `Participation`, `Intéressement`, `Abondement` ou
   `Versement` avec date de disponibilité : elle doit être normalisée en
   `Versement`.
4. Tester aussi l’alias `Prime` pour un versement.
5. Tester une ligne `Produit`, `Gain` ou `Plus value` : elle doit être normalisée en
   `Produit` avec fiscalité limitée aux prélèvements sociaux.
6. Cliquer sur `Préparer l’import`, vérifier le batch
   `Import CSV épargne salariale`, la date `Disponible le`, le régime et le
   support dans la colonne `Données fiscales`, puis cliquer sur `Appliquer`.
7. Vérifier que l’historique fiscal contient la donnée importée et que le drawer
   de méthode utilise les dates de disponibilité pour distinguer sommes
   disponibles et bloquées.
8. Tester un versement sans `date de disponibilité` : la ligne doit passer
   `en erreur` et le batch ne doit pas être applicable tant que cette ligne
   n’est pas ignorée ou corrigée.
9. Tester une ligne épargne salariale avec `montant` égal à `0` : elle doit
   passer `en erreur` et ne doit pas être applicable.

## Scénarios spécifiques

1. CTO complet : le PRU doit être calculé depuis les lots ou opérations.
2. CTO incomplet ou transfert entrant sans PRU : l’estimation doit rester
   partielle.
3. CTO avec historique fiscal explicite mais PRU incomplet : le drawer doit
   afficher `historique fiscal avec prix de revient incomplet` et renvoyer vers
   `Données fiscales utilisées pour l’estimation`.
4. Crypto avec acquisition simple : estimation partielle avec avertissement
   crypto.
5. Crypto avec conversion simple et acquisitions complètes : l’estimation reste
   calculable, avec avertissement crypto.
6. Crypto avec cession complète : la base d’acquisition restante doit être
   réduite par la part de coût consommée par la cession.
7. Crypto avec cession incomplète ou incohérente : l’estimation doit rester
   partielle avec une raison précise.
8. PER capital avec TMI et versements déduits : la part capital doit utiliser le
   TMI.
9. PER avec historique fiscal déduit / non déduit : la répartition doit venir de
   l’historique disponible.
10. PEE/PERCO avec date de disponibilité future : estimation partielle avec
    raison explicite.
11. PEL/CEL avant/après 2018 et seuil 12 ans : règle différente attendue.

## Comptes demo à vérifier

Les scripts demo doivent couvrir au moins les comptes suivants pour une passe
manuelle rapide :

| Compte                               | Scénario fiscal à vérifier                                                                        |
| ------------------------------------ | ------------------------------------------------------------------------------------------------- |
| `[Démo] PEA Bourse Direct`           | Seuil PEA, vente partielle et prélèvements sociaux sur gains.                                     |
| `[Démo] Assurance-vie Linxea Spirit` | Assurance-vie de moins de 8 ans avec historique fiscal post-2017, fonds euros, SCPI et UC.        |
| `[Démo+] Assurance-vie Durable`      | Assurance-vie de plus de 8 ans, abattement personne seule / couple et changement de foyer fiscal. |
| `[Démo+] Assurance-vie Historique`   | Historique avant 2017, produits historiques et prélèvements sociaux déjà payés.                   |
| `[Démo] CTO Fortuneo`                | CTO avec PRU explicite, dividendes, obligation et vente partielle.                                |
| `[Démo+] CTO Dividendes`             | Vente partielle, PRU FIFO et moins-values reportables renseignées dans `/settings`.               |
| `[Démo] Portefeuille crypto`         | Acquisitions, conversion, cession crypto-fiat et estimation partielle documentée.                 |
| `[Démo] PER individuel`              | Sortie en capital, versements déduits / non déduits et données fiscales PER utilisées.            |
| `[Démo] Compte à terme 2028`         | Conditions contractuelles du compte à terme, valeur du compte et échéance future.                 |
| `[Démo+] PER Retraite`               | Sortie en capital, TMI, versements déduits et données fiscales PER utilisées.                     |
| `[Démo+] PER Mixte`                  | Répartition versements déduits / non déduits.                                                     |
| `[Démo+] PEE Entreprise`             | Date de disponibilité, produits d’épargne salariale et déblocage en capital.                      |
| `[Démo+] PERCO / PERECO`             | Sortie en capital, part disponible / bloquée et produits taxés aux prélèvements sociaux.          |
| `[Démo+] PEL`                        | Régime PEL selon date d’ouverture et seuil 12 ans.                                                |
| `[Démo+] CEL`                        | Régime CEL selon date d’ouverture.                                                                |

Après relance des données demo, vérifier aussi que les drawers n’affichent pas
d’identifiant technique de règle fiscale et que les liens `Modifier` pointent
vers la section qui permet réellement de compléter la donnée manquante.

## Commandes minimales

```bash
npm run typecheck
npm run lint
npm run check:encoding
npm run check:fiscal
npm run check:tax-rules
npm run check:tax-freshness
npm run test:run
npm run test:e2e:fiscal
npx playwright test tests/e2e/portfolio-tax-imports.spec.ts -g "crypto fiscal import can be staged"
npx playwright test tests/e2e/portfolio-tax-imports.spec.ts -g "crypto fiscal import rejects duplicate rows"
npx playwright test tests/e2e/portfolio-tax-imports.spec.ts -g "CTO fiscal import"
npx playwright test tests/e2e/portfolio-tax-imports.spec.ts -g "CTO fiscal import disposals"
npx playwright test tests/e2e/portfolio-tax-imports.spec.ts -g "CTO fiscal import flags unknown position"
npx playwright test tests/e2e/portfolio-tax-imports.spec.ts -g "assurance-vie fiscal import"
npx playwright test tests/e2e/portfolio-tax-imports.spec.ts -g "assurance-vie fiscal import preserves historical"
npx playwright test tests/e2e/portfolio-tax-imports.spec.ts -g "employee savings fiscal import"
```
