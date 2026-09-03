# Référence et comparaison de performance publique — 3 septembre 2026

## Périmètre et reproductibilité

Cette référence mesure la page d’accueil anonyme (`/`) de la build locale de production. Il s’agit de données de laboratoire, pas de données de terrain : elles ne permettent donc pas de conclure sur l’INP ni sur les Core Web Vitals utilisateurs.

- URL : `http://127.0.0.1:3101/` (instance `next start` issue de `next build`)
- Horodatages UTC : 2026-09-03 07:48:09, 07:48:42, 07:49:16, 07:49:49 et 07:50:21
- Lighthouse CLI : 13.4.1, catégorie `performance` uniquement
- Profil : mobile, viewport 412 × 823 CSS px, DPR 1.75, user agent Moto G Power (2022)
- Throttling : simulé ; RTT 150 ms, débit 1 638.4 Kbps, latence de requête 562.5 ms, débit descendant 1 474.56 Kbps, ralentissement CPU ×4
- Stockage navigateur réinitialisé avant chaque run ; cinq navigations froides avec les mêmes paramètres
- Artefacts bruts ignorés par Git : `artifacts/seo/lighthouse-mobile-production-run-{1..5}.json`

Les artefacts JSON ont bien été écrits. Sous Windows, le CLI a ensuite retourné une erreur `EPERM` lors du nettoyage de son répertoire temporaire ; elle est postérieure à l’écriture du rapport et ne modifie pas les résultats ci-dessous.

## Résultats

| Run         |  Score |        FCP |        LCP |        TBT |       CLS |               Transfert |
| ----------- | -----: | ---------: | ---------: | ---------: | --------: | ----------------------: |
| 1           |     70 |     1.26 s |     5.29 s |     403 ms |     0.000 |               557 581 o |
| 2           |     70 |     1.22 s |     5.19 s |     426 ms |     0.000 |               558 763 o |
| 3           |     70 |     1.22 s |     5.31 s |     415 ms |     0.000 |               560 544 o |
| 4           |     69 |     1.23 s |     5.38 s |     451 ms |     0.000 |               558 761 o |
| 5           |     67 |     1.23 s |     5.41 s |     505 ms |     0.000 |               561 581 o |
| **Médiane** | **70** | **1.23 s** | **5.31 s** | **426 ms** | **0.000** | **558 763 o (546 Kio)** |

La médiane LCP de laboratoire (5.31 s) dépasse 2.5 s ; le résiduel est donc documenté avant toute modification de cache ou d’authentification. Le CLS respecte le seuil de 0.1. Le TBT est une métrique de laboratoire et ne doit pas être présenté comme de l’INP ; aucune donnée de terrain/CrUX n’est disponible.

## Élément LCP et contributeurs

L’élément LCP est identique dans les cinq rapports : le paragraphe de la notice de consentement aux cookies, dont le texte commence par « Patriviz utilise des cookies nécessaires au fonctionnement du service. »

- Sélecteur : `div.mx-auto > div.flex > div.min-w-0 > p.mt-1`
- Élément : `<p class="mt-1 max-w-3xl text-sm leading-6 text-muted-foreground">`
- Ressource LCP : aucune ; c’est un élément texte, pas une image ou police à télécharger.
- Run médian LCP (run 3) : TTFB 54.5 ms et délai de rendu de l’élément 616.4 ms dans l’insight Lighthouse. L’insight ne fournit pas une décomposition complète expliquant les 5.31 s : il faut donc conserver ce constat comme diagnostic, sans lui attribuer une cause non mesurée.

Les principaux contributeurs du run médian sont :

| Diagnostic                  | Observation mesurée                                                                                               |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Travail du thread principal | 2.27 s : évaluation de scripts 1.05 s, style/layout 645 ms, autres 277 ms, parsing/compilation de scripts 171 ms. |
| Tâches longues              | 10 ; la plus longue dure 331 ms et provient de `/_next/static/chunks/0af03w8of88ud.js`.                           |
| JavaScript inutilisé        | Estimation 147 647 o (144.19 Kio) / 1.35 s LCP : `0af03w8of88ud.js` (84 307 o) et `21mn3u8idyqb-.js` (63 340 o).  |
| CSS bloquant le rendu       | `3wsh81hrv3a7_.css` (32 164 o, économie estimée 460 ms) et `3md0v_kjbjvci.css` (1 444 o, 160 ms).                 |

Ces noms de chunks sont propres à cette build et constituent des candidats à investiguer, non une attribution définitive à un composant. La prochaine étape doit vérifier le montage tardif du bandeau de consentement et réduire les scripts/CSS critiques sans changer les garanties de consentement, navigation, authentification ou observabilité.

## Optimisation appliquée

Le diagnostic a d'abord été transformé en régressions automatisées. Le texte du bandeau est maintenant présent dans le HTML rendu par le serveur lorsque le consentement courant est `pending`, ce qui supprime son apparition exclusivement après hydratation. Le statut versionné du cookie est lu sur le serveur et fourni comme snapshot initial au gestionnaire ; un consentement accordé ou refusé reste respecté dès le premier rendu.

La première série de diagnostic post-changement a confirmé que ce montage serveur ne suffisait pas : le paragraphe du bandeau restait le LCP et le JavaScript inutilisé dominait encore le chemin critique. La seconde optimisation diffère donc le chargement du module PostHog jusqu'à ce qu'un consentement valide soit effectivement accordé. Les appels de capture gardent leur interface non bloquante et échouent fermés si le chunk optionnel ne peut pas se charger. Les réglages de consentement, d'hôte, de capture et de confidentialité PostHog sont inchangés ; Sentry n'est ni différé ni reconfiguré.

Les composants marketing inspectés étaient déjà rendus côté serveur. Aucun découpage client supplémentaire n'a été introduit, afin de ne pas dégrader le contenu initial, les CTA ou l'enrichissement du header connecté.

## Mesure après optimisation

La comparaison reprend strictement le protocole de référence : même build locale de production, URL, Lighthouse 13.4.1, profil mobile 412 × 823 à DPR 1.75, user agent, throttling simulé et CPU ×4. Chaque ligne provient d'une navigation froide avec stockage navigateur réinitialisé. Les cinq mesures ont été lancées le 3 septembre 2026 à 11:12:43, 11:13:06, 11:13:24, 11:13:40 et 11:13:59 UTC. Les artefacts bruts ignorés par Git sont `artifacts/seo/lighthouse-mobile-task4-final-run-{1..5}.json`.

| Run         |  Score |        FCP |        LCP |        TBT |       CLS |               Transfert |
| ----------- | -----: | ---------: | ---------: | ---------: | --------: | ----------------------: |
| 1           |     77 |     1.26 s |     4.34 s |     323 ms |     0.000 |               490 509 o |
| 2           |     79 |     1.22 s |     4.27 s |     296 ms |     0.000 |               489 652 o |
| 3           |     81 |     1.24 s |     4.29 s |     255 ms |     0.000 |               489 807 o |
| 4           |     81 |     1.22 s |     4.25 s |     229 ms |     0.000 |               490 364 o |
| 5           |     79 |     1.25 s |     4.40 s |     276 ms |     0.000 |               489 048 o |
| **Médiane** | **79** | **1.24 s** | **4.29 s** | **276 ms** | **0.000** | **489 807 o (478 Kio)** |

| Médiane   | Avant     | Après     | Écart                               |
| --------- | --------- | --------- | ----------------------------------- |
| Score     | 70        | 79        | +9 points                           |
| FCP       | 1.23 s    | 1.24 s    | +8.4 ms (+0.7 %)                    |
| LCP       | 5.31 s    | 4.29 s    | -1 026.4 ms (-19.3 %)               |
| TBT       | 426 ms    | 276 ms    | -149.6 ms (-35.2 %)                 |
| CLS       | 0.000     | 0.000     | stable                              |
| Transfert | 558 763 o | 489 807 o | -68 956 o (-12.3 %, environ 67 Kio) |

La cible de LCP médian inférieure à 2.5 s n'est **pas atteinte**. Le gain est réel et reproductible, mais le paragraphe de consentement reste l'élément LCP dans le run médian, avec 43.5 ms de TTFB et 450.2 ms de délai de rendu dans l'insight Lighthouse. Le FCP est pratiquement stable, avec une variation défavorable de 8.4 ms qui reste rapportée.

## Résiduel mesuré

Sur le run médian après optimisation :

- le travail du thread principal est de 2.09 s et l'audit de démarrage JavaScript de 1.01 s ;
- l'audit JavaScript inutilisé estime encore 82 Kio, concentrés dans `1-ninh8z8jm6f.js` (83 857 octets inutilisés estimés) ;
- la tâche longue principale de ce chunk dure 313 ms ;
- les deux CSS bloquantes restent `3wsh81hrv3a7_.css` (32 164 o, économie estimée 468 ms) et `3md0v_kjbjvci.css` (1 444 o, 168 ms).

Le chunk PostHog différé n'apparaît plus dans le chemin de chargement initial de `/`. Le résiduel JavaScript regroupe notamment le runtime React et Sentry ; le supprimer ou différer Sentry changerait le contrat d'observabilité et nécessite une analyse distincte. De même, modifier le cache CDN ou remplacer la CSP à nonce sort du design approuvé. Ces pistes ne sont donc pas revendiquées dans cette tâche.

Le TBT ci-dessus reste uniquement une métrique de laboratoire. Il n'est pas de l'INP et aucune conclusion de terrain n'est tirée sans CrUX ou Search Console.
