# Référence de performance publique — 3 septembre 2026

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
| JavaScript inutilisé        | Estimation 148 Kio / 1.35 s LCP : `0af03w8of88ud.js` (84 307 o) et `21mn3u8idyqb-.js` (63 340 o).                 |
| CSS bloquant le rendu       | `3wsh81hrv3a7_.css` (32 164 o, économie estimée 460 ms) et `3md0v_kjbjvci.css` (1 444 o, 160 ms).                 |

Ces noms de chunks sont propres à cette build et constituent des candidats à investiguer, non une attribution définitive à un composant. La prochaine étape doit vérifier le montage tardif du bandeau de consentement et réduire les scripts/CSS critiques sans changer les garanties de consentement, navigation, authentification ou observabilité.
