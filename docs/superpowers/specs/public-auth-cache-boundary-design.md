# Frontière public / authentification / cache

**Statut :** approuvé le 2026-09-03. L’approbation couvre l’option 2 et ses comportements décrits ci-dessous ; elle exclut le chantier CSP/cache CDN.

## Décision approuvée

Adopter l’option 2 : rendre les documents publics avec un header anonyme identique pour tous, puis enrichir uniquement le header dans le navigateur au moyen d’un endpoint de session privé et `no-store`.

Cette décision retire l’authentification et les cookies Auth.js de la **requête HTML publique initiale**. Elle ne prétend pas, à elle seule, rendre l’HTML partageable par un CDN : la CSP actuelle génère un nonce différent à chaque requête et impose encore un rendu dynamique. Le passage à un cache CDN demanderait un second design de sécurité explicitement approuvé, par exemple une CSP publique à hashes/SRI auditée, tandis que les surfaces privées conserveraient leur nonce. Ce changement de CSP n’est pas inclus dans la présente approbation.

## Objectifs et non-objectifs

Objectifs :

- éviter le travail Auth.js dans chaque requête de document public anonyme ;
- ne plus ajouter de cookies `authjs.csrf-token` et `authjs.callback-url` à la réponse HTML publique initiale ;
- conserver une navigation correcte pour un utilisateur connecté ;
- conserver les validations d’hôte, limites de débit, contrôles serveur des routes privées, protections admin et CSP à nonce ;
- isoler toute personnalisation dans une réponse qui ne peut jamais être partagée par un cache.

Non-objectifs :

- attribuer le LCP médian de 5,31 s à l’authentification : la référence mesure un TTFB de 54,5 ms sur le run médian et l’élément LCP est le texte du bandeau cookies ;
- modifier le consentement analytics, Sentry, le contenu marketing ou le bandeau cookies ;
- affaiblir la CSP avec `script-src 'unsafe-inline'` pour obtenir du cache ;
- utiliser l’état du header client comme contrôle d’autorisation.

## Diagnostic établi

### En-têtes observés

Les mesures ont été faites sur la build locale de production du 3 septembre 2026, avec `next start` et des valeurs locales de test conformes à la validation serveur.

| Requête                                     | Résultat pertinent                                                                                                                                                         |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Premier `GET /`, sans cookies               | `200`; deux `Set-Cookie` (`authjs.csrf-token`, `authjs.callback-url`); `Cache-Control: private, no-cache, no-store, max-age=0, must-revalidate`; CSP et `x-nonce` présents |
| Second `GET /`, avec les deux cookies reçus | `200`; aucun nouveau `Set-Cookie`; le même `Cache-Control: private, no-cache, no-store, max-age=0, must-revalidate`; nouveau nonce                                         |
| `GET /api/health/live`, sans cookies        | `200`; les deux cookies Auth.js sont présents alors que la route ne monte aucun header React ; le `no-store` de cette route est aussi intentionnel dans son handler        |
| `GET /robots.txt`                           | `200`; aucun cookie Auth.js; `x-nextjs-cache: HIT`; `Cache-Control: public, max-age=0, must-revalidate`                                                                    |

La route de santé isole la responsabilité du proxy : elle est exemptée du rate limiting et ne rend pas `PublicHeaderServer`, mais elle reçoit quand même les cookies Auth.js. La seconde requête sur `/` montre séparément que l’absence de nouveau `Set-Cookie` ne suffit pas à supprimer le cache privé et `no-store`.

### Call-path 1 — `proxy.ts` et Auth.js

```text
requête publique
  -> proxy()
  -> validation d’hôte
  -> rate limiting
  -> authProxy(request, event)               # pour toute route couverte
  -> Auth.js handleAuth()
  -> GET interne de l’action "session"
  -> initialisation Auth.js
       -> crée le cookie CSRF s’il manque
       -> crée le cookie callback URL s’il manque
  -> callback Patriviz
  -> copie les Set-Cookie de la réponse session vers la réponse finale
```

Le matcher actuel couvre tout sauf les assets Next, images, favicon et métadonnées SEO statiques. `proxy()` appelle ensuite systématiquement `authProxy`. Dans `next-auth/lib/index.js`, `handleAuth` lance une lecture de session puis recopie tous les cookies de cette réponse sur la réponse finale. Dans `@auth/core/lib/init.js`, l’initialisation crée le cookie CSRF et le cookie de callback lorsqu’ils sont absents. Cela explique les deux cookies d’une navigation froide, y compris sur `/api/health/live`.

Avec la stratégie de session `database` configurée dans `auth.ts`, une requête connectée fait aussi une lecture `getSessionAndUser` et peut rafraîchir la session. Ce travail a lieu dans le proxy avant le rendu de la page.

### Call-path 2 — `PublicHeaderServer` et utilisateur applicatif

```text
page publique
  -> PublicHeaderServer()
  -> getOptionalAuthenticatedAppUser()       # cache React limité au rendu
  -> auth() sans argument
  -> GET interne de l’action "session"
  -> si session valide :
       -> lecture de l’utilisateur et de son profil
       -> lecture de l’abonnement / calcul du plan
  -> PublicHeader
       -> anonyme : CTA de connexion
       -> connecté : menu applicatif complet
```

Cette seconde lecture est distincte du proxy : le cache React ne traverse pas la frontière proxy/rendu. Pour un anonyme sans cookie de session, elle retourne `null`; pour un utilisateur connecté, elle enchaîne la session de base de données, `prisma.user.findFirst` puis `findBillingSubscriptionByProfileId`.

Le chemin React Server Component de `auth()` lit `headers()` et retourne le JSON de session, mais ne recopie pas lui-même les `Set-Cookie` de la réponse Auth.js dans la réponse de page. Les cookies observés sur le document sont donc prouvés par le chemin proxy ; `PublicHeaderServer` reste néanmoins une source de travail de session, de personnalisation et de rendu dynamique.

### Cause indépendante du cache privé

`proxy.ts` crée un nonce CSP par requête et le transmet dans `x-nonce`. `app/layout.tsx` appelle `headers()` pour le lire. La documentation locale de Next.js 16.3.3 indique que :

- `headers()` est une API request-time qui rend la route dynamique ;
- une CSP à nonce exige un rendu dynamique ;
- les pages à nonce ne sont pas cacheables par CDN sans mécanisme additionnel ;
- PPR est incompatible avec cette CSP, car le shell statique n’a pas accès au nonce.

Le manifest de la build confirme qu’aucune page applicative publique n’est pré-rendue ; seuls `_global-error`, les icônes et les métadonnées statiques le sont. Next.js documente exactement `private, no-cache, no-store, max-age=0, must-revalidate` comme politique des pages dynamiques. Retirer uniquement Auth.js du proxy ou du header ne peut donc pas justifier un `Cache-Control: public` tant que le nonce par requête reste attaché au document.

## Groupes de routes décidés

### Documents publics anonymes

Ces 26 routes doivent produire le même contenu et le même header applicatif initial, qu’un cookie de session soit présent ou non, et ne doivent appeler `auth()` ni dans le proxy ni pendant leur rendu. Les octets peuvent encore différer à cause du nonce CSP par requête :

- `/`
- `/a-propos`
- `/alternative-excel-suivi-patrimoine`
- `/calculateur-modified-dietz`
- `/calculateur-performance-portefeuille`
- `/calculateur-tri-portefeuille`
- `/calculateur-twr`
- `/cookies-policy`
- `/demo`
- `/import-csv-portefeuille`
- `/legal-notice`
- `/methode-calculs`
- `/outils`
- `/privacy-policy`
- `/subscription-terms`
- `/suivi-assurance-vie`
- `/suivi-cto`
- `/suivi-patrimoine`
- `/suivi-patrimoine-manuel`
- `/suivi-patrimoine-sans-connexion-bancaire`
- `/suivi-pea`
- `/suivi-plus-values`
- `/suivi-portefeuille-bourse`
- `/support`
- `/tableau-de-bord-patrimoine`
- `/terms`

Le 404 rendu par `app/not-found.tsx` suit aussi le comportement anonyme, sans lookup de session. Sa réponse reste `no-store` afin d’éviter de partager ou de prolonger un résultat de chemin inconnu.

### Utilitaires publics dynamiques

- `/login` reste privé et `no-store`. Il conserve sa vérification de session côté serveur afin de rediriger un utilisateur déjà connecté vers la destination interne validée (`next`, plan et intervalle compris).
- `/auth/error` n’a pas besoin d’une session pour afficher l’erreur et utilise le header anonyme. Sa réponse reste `no-store` car elle dépend du contexte de retour d’authentification et n’est pas une page d’acquisition cacheable.
- Le nouvel endpoint de présentation `GET /api/public-header-session` est toujours `Cache-Control: private, no-store`. Il applique une politique de rate limiting explicite et retourne soit `{ authenticated: false }`, soit un DTO minimal contenant uniquement `name`, `email`, `role`, `isAdmin` et `billingPlan`. Il ne retourne ni identifiant utilisateur/profil ni état juridique.
- `/api/auth/:path*` reste entièrement géré par Auth.js avec ses cookies, son CSRF et ses propres réponses privées.

### Surfaces protégées

Les groupes suivants restent authentifiés côté serveur et redirigent un anonyme vers `/` :

- `/dashboard` et `/dashboard/:path*` ;
- `/accounts` et `/accounts/:path*` ;
- `/settings` et `/settings/:path*`, y compris billing, export et callbacks sensibles ;
- `/checkout/plan` ;
- `/admin` et `/admin/:path*`, avec contrôle de rôle admin conservé dans les pages, actions et handlers.

Le proxy conserve son contrôle de navigation anticipé pour ces groupes, mais les pages et handlers gardent leurs contrôles d’authentification, d’autorisation, de propriété et de rôle. Le proxy n’est jamais la seule barrière.

### Autres handlers et fichiers statiques

Les handlers billing, webhook, cron, health et observabilité ne sont plus enveloppés par une lecture de session proxy par défaut. Leurs protections propres restent inchangées : session serveur pour checkout/portal, signature Stripe pour le webhook, secret bearer pour cron, validation/rate limit pour l’observabilité et exemption documentée pour health.

`/_next/static`, `/_next/image`, `/favicon.ico`, `/icon.svg`, `/manifest.webmanifest`, `/opengraph-image.png`, `/robots.txt` et `/sitemap.xml` restent hors travail de session. La validation d’hôte et le rate limiting doivent rester en amont des branches qui les exigent ; retirer Auth.js ne doit pas retirer ces politiques.

## Comparaison des trois options

| Option                                                | Sécurité                                                                                                                                                                           | UX connecté                                                                                                                                                   | Cache                                                                                                                                                                         | Complexité                                                                              | Conclusion                                                                                |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| 1. Matchers proxy ciblés                              | Bonne seulement si validation d’hôte, rate limiting et CSP restent appliqués séparément. Risque élevé d’omettre une future route protégée si le matcher devient la seule barrière. | Inchangée, car `PublicHeaderServer` continue de personnaliser côté serveur.                                                                                   | Insuffisant : le header relit la session et le nonce du layout garde toutes les pages dynamiques.                                                                             | Faible à moyenne.                                                                       | Utile comme sous-changement de routage, mais ne résout pas la frontière complète.         |
| 2. Header anonyme + enrichissement client/session     | Le document public ne contient jamais de donnée utilisateur. L’endpoint privé n’est qu’une aide de présentation ; toutes les autorisations restent serveur.                        | Bref état anonyme avant enrichissement ; menu actuel restauré après validation. `/` redirige ensuite vers `/dashboard`. Fallback fonctionnel sans JavaScript. | Supprime Auth.js et les cookies de la réponse document. Le cache CDN reste bloqué par le nonce tant que la CSP n’est pas redessinée.                                          | Moyenne : région de header hydratée, endpoint DTO, états de chargement/erreur et tests. | **Recommandée.** Meilleure séparation sécurité/cache et migration progressive vérifiable. |
| 3. Shell cacheable + menu utilisateur dynamique isolé | Peut isoler les données, mais la réponse assemblée doit rester privée et l’isolation doit être prouvée pour HTML et RSC.                                                           | Meilleure fidélité serveur, sans flash client en théorie.                                                                                                     | Ne supprime pas le lookup de session anonyme dans l’îlot. PPR est incompatible avec la CSP à nonce actuelle ; le shell interne cacheable ne rend pas la réponse CDN publique. | Élevée et expérimentale : Cache Components/PPR, Suspense, variantes RSC/CDN et CSP.     | Rejetée pour ce lot. Trop de surface pour un bénéfice non démontré.                       |

## Comportements de l’option recommandée

### Visiteur anonyme

1. Le document rend immédiatement le header public avec navigation marketing, « Se connecter » et « Commencer gratuitement ».
2. Ni le proxy ni le rendu du document n’appellent Auth.js.
3. Après hydratation, la région de présentation appelle `/api/public-header-session`. Une réponse anonyme ne change rien.
4. Cette requête de session secondaire est privée et isolée. Elle peut effectuer un lookup de session, mais elle ne bloque ni le HTML ni le contenu principal et ne rend pas le document utilisateur-dépendant.

Cette conception promet « aucun travail de session dans la requête de document public », pas « aucune requête de session secondaire dans un navigateur JavaScript ».

### Utilisateur connecté

1. Le contenu et le header applicatif initiaux restent anonymes et identiques à ceux d’un visiteur ; seul le nonce technique continue de varier par requête.
2. L’endpoint valide la session côté serveur et retourne le DTO de présentation.
3. Sur les routes publiques autres que `/`, le header remplace la région anonyme par le menu connecté existant, filtré selon rôle et plan.
4. Sur `/`, le client exécute `router.replace('/dashboard')` après validation afin de conserver le comportement actuel du proxy. Aucun cookie simplement présent n’est considéré comme preuve de session.
5. L’accès à une route privée continue de repasser par les contrôles serveur ; le DTO client n’accorde aucun droit.

### Fallback

- Si JavaScript est désactivé, si l’endpoint échoue ou si la session a expiré, le header anonyme reste utilisable et le contenu public reste visible.
- Un utilisateur réellement connecté peut toujours choisir « Se connecter » ; `/login` vérifie sa session côté serveur et le redirige vers la destination autorisée.
- Aucune erreur de session n’est affichée dans le header public et aucune donnée partielle n’est conservée.
- La région dynamique conserve la même hauteur minimale que le header initial ; le remplacement ne doit pas déplacer le contenu sous le header. Le seuil de régression reste CLS ≤ 0,1.

## Politique de cache

### Tranche recommandée et compatible avec les contraintes actuelles

| Réponse                                 | Politique                                                                                                                                                                      |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Documents publics listés                | Aucun `Set-Cookie` Auth.js sur la réponse initiale ; CSP à nonce conservée ; politique dynamique `private, no-cache, no-store, max-age=0, must-revalidate` assumée et vérifiée |
| `/api/public-header-session`            | `private, no-store`, jamais cacheable, `Vary: Cookie` si nécessaire pour les intermédiaires                                                                                    |
| `/login`, `/auth/error`, routes privées | `private, no-store`                                                                                                                                                            |
| Assets et métadonnées statiques         | Politique publique gérée par Next.js, inchangée                                                                                                                                |

Il ne faut pas forcer manuellement `public` ou `s-maxage` sur un document portant un nonce par requête. Un CDN réutiliserait alors le nonce avec le document mis en cache, ce qui contredirait le caractère « one-time » de la protection.

### Extension cache CDN, hors approbation présente

Pour rendre les 26 documents réellement pré-rendus et partageables, un futur design doit séparer le layout/CSP public du layout privé : CSP à hashes/SRI pour le groupe public, CSP à nonce conservée pour auth et privé, et aucune lecture de `headers()` dans l’arbre public. Next.js 16.3.3 décrit le SRI comme expérimental ; cette piste exige donc un prototype de build, un audit des scripts inline et tiers, un contrôle CSP navigateur, un test de toutes les variantes HTML/RSC et une approbation de sécurité avant toute politique `public`.

Si cette preuve est obtenue, la politique de cache doit venir du mode statique/ISR de Next.js, pas d’un header forcé sur une route encore dynamique. Jusqu’à cette preuve, le gain revendicable est la suppression du travail de session et des cookies du document, pas un HIT CDN.

## Garanties à préserver

- host allowlist avant rate limiting et auth ;
- budget global et politiques spécifiques Auth.js ;
- nonce CSP imprévisible sur toutes les réponses qui continuent à l’utiliser ;
- redirection anonyme des routes protégées et contrôles page/handler en profondeur ;
- rôle admin jamais décidé par le client ;
- CSRF Auth.js inchangé sur les actions de connexion et déconnexion ;
- aucune donnée financière, identifiant interne ou état juridique dans le DTO du header ;
- consentement PostHog et safeguards Sentry inchangés ;
- aucune mise en cache de réponse contenant une identité ou un cookie de session.

## Vérification attendue après approbation

Avant toute revendication de réussite :

- tests proxy paramétrés sur les 26 routes publiques : le wrapper Auth.js n’est pas appelé, mais host/rate policies le sont encore ;
- tests sur chaque préfixe privé, `/checkout/plan` et les routes admin : redirections et rôles inchangés ;
- tests du header : HTML initial anonyme, enrichissement connecté, réponse anonyme, erreur réseau, session expirée et redirection de `/` ;
- tests de l’endpoint : DTO minimal, `private, no-store`, rate limit, aucune donnée pour un anonyme ;
- tests HTTP d’une build de production : premier `GET /` sans cookie Auth.js ajouté, CSP/nonce toujours présents, cache privé honnêtement conservé ;
- test de non-régression analytics/consentement et Sentry ;
- comparaison Lighthouse avec les cinq mêmes conditions, sans attribuer automatiquement une variation du LCP à cette frontière.

## Approbation enregistrée

Le 2026-09-03, l’utilisateur a approuvé l’option 2 et ses comportements précis ci-dessus, y compris le bref header anonyme visible par un utilisateur connecté et le changement intentionnel suivant : la redirection d’un utilisateur connecté depuis `/` devient post-hydratation, avec repli sur la page publique si la vérification client échoue.

L’accord ne porte pas sur le remplacement de la CSP publique à nonce ni sur l’activation d’un cache CDN. Ces deux changements nécessitent un design et une preuve de sécurité séparés. L’implémentation de l’option approuvée relève de la tâche 3 et n’est pas incluse dans ce document de conception.
