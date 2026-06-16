# Récupération d’accès à un compte payant

Ce document fournit les messages support prêts à copier pour un utilisateur
payant qui a perdu l’accès à son ancien compte Google. Le transfert ne doit
être effectué que depuis l’outil admin de récupération d’accès, après
vérification suffisante de l’ancien compte payant et du nouveau compte cible.

## Règles support

- La demande doit être envoyée depuis l’adresse e-mail du nouveau compte
  Patriviz qui recevra le transfert.
- Le nouveau compte doit être créé avant le transfert, mais rester vierge :
  aucun portefeuille, aucun import, aucun abonnement.
- Le transfert ne doit jamais être fait vers une adresse e-mail différente de
  celle utilisée dans l’échange support, sauf nouvelle vérification complète.
- Ne jamais demander ni conserver de mot de passe, numéro complet de carte,
  identifiants bancaires, clé API ou relevé bancaire complet.
- Ne demander une pièce d’identité que dans un cas exceptionnel et après
  escalade, car elle ne prouve pas à elle seule la possession du compte
  Patriviz ou Stripe.

## Critères de validation

Validation standard :

- e-mail de facturation Stripe cohérent ;
- facture ou reçu Stripe récent, ou identifiant de facture Stripe vérifiable ;
- nouveau compte Patriviz actif, vierge, créé avec l’adresse e-mail de contact.

Validation alternative si la facture ou le reçu n’est pas disponible :

- e-mail de facturation Stripe cohérent ;
- au moins 3 éléments concordants parmi la liste demandée dans le message
  initial ;
- aucun signal contradictoire dans Stripe ou l’admin Patriviz ;
- nouveau compte Patriviz actif, vierge, créé avec l’adresse e-mail de contact.

Escalade obligatoire :

- éléments insuffisants ou incohérents ;
- deux personnes revendiquent le même compte ;
- changement d’adresse e-mail cible demandé pendant l’échange ;
- suspicion de fraude, d’usurpation ou de conflit de propriété.

## Message 1 - Demande initiale

```text
Bonjour,

Nous pouvons vous aider à récupérer l’accès à votre compte Patriviz payant.

Pour des raisons de sécurité, la demande doit être envoyée depuis l’adresse e-mail du nouveau compte Patriviz qui recevra le transfert.

Merci donc de :
1. créer un nouveau compte Patriviz avec l’adresse e-mail depuis laquelle vous nous contactez ;
2. ne rien ajouter sur ce nouveau compte : aucun portefeuille, aucun import, aucun abonnement ;
3. nous envoyer les éléments permettant de vérifier que vous étiez bien titulaire de l’ancien compte payant.

Pour la vérification, merci de nous envoyer :

Obligatoire :
- l’e-mail de facturation utilisé pour l’abonnement Stripe ;
- une facture ou un reçu Stripe récent, ou à défaut l’identifiant d’une facture Stripe si vous l’avez.

Si vous n’avez plus accès à vos factures Stripe, envoyez au moins 3 des éléments suivants :
- le nom et prénom de facturation ;
- l’adresse de facturation renseignée dans Stripe ;
- les 4 derniers chiffres de la carte utilisée ;
- la date approximative du dernier paiement ;
- le montant du dernier paiement ;
- le plan Patriviz souscrit ;
- la date approximative de souscription ;
- le nom d’un ou plusieurs portefeuilles présents dans votre ancien espace ;
- les types de comptes suivis, par exemple PEA, CTO, assurance-vie, crypto ;
- le nom d’une institution ou plateforme que vous aviez renseignée, sans partager de montants.

Ne nous envoyez jamais :
- mot de passe ;
- numéro complet de carte bancaire ;
- identifiants bancaires ;
- clé API ;
- relevé bancaire complet ;
- document d’identité, sauf si le support vous le demande explicitement dans un cas exceptionnel.

Une fois ces éléments vérifiés, nous pourrons transférer l’accès payant et les données de l’ancien compte vers le nouveau compte créé avec cette adresse e-mail.
```

## Message 2 - Identité validée, confirmation avant transfert

```text
Bonjour,

Votre identité et la possession de l’ancien compte payant ont été vérifiées.

Avant que nous lancions le transfert, merci de confirmer par retour de message :

“Je confirme que le nouveau compte Patriviz créé avec cette adresse e-mail est vierge et qu’il doit recevoir le transfert de mon ancien compte payant.”

Important : ne créez aucun portefeuille, n’importez aucun fichier et ne lancez aucun abonnement sur ce nouveau compte avant la fin du transfert.

Une fois votre confirmation reçue, nous transférerons l’accès payant et les données de l’ancien compte vers ce nouveau compte. L’ancien accès sera ensuite désactivé.
```

## Message 3 - Transfert terminé

```text
Bonjour,

Le transfert est terminé.

Votre nouveau compte Patriviz, créé avec cette adresse e-mail, dispose désormais de l’accès payant et des données de votre ancien compte.

L’ancien accès a été désactivé afin d’éviter toute utilisation non autorisée.

Vous pouvez maintenant vous connecter à Patriviz avec votre nouveau compte.
```

## Message 4 - Vérification insuffisante

```text
Bonjour,

Nous ne pouvons pas encore transférer l’accès à l’ancien compte payant, car les éléments reçus ne suffisent pas à confirmer que vous étiez bien titulaire du compte concerné.

Merci de nous transmettre des éléments complémentaires, par exemple :
- une facture ou un reçu Stripe récent ;
- l’identifiant d’une facture Stripe ;
- le nom et l’adresse de facturation ;
- les 4 derniers chiffres de la carte utilisée ;
- la date ou le montant approximatif du dernier paiement ;
- des éléments non financiers permettant d’identifier l’ancien espace Patriviz.

Pour votre sécurité, nous ne transférerons pas le compte tant que la vérification n’est pas suffisante.
```

## Message 5 - Demande refusée ou escaladée

```text
Bonjour,

Nous ne pouvons pas effectuer le transfert dans l’état actuel de la demande.

Les éléments transmis sont insuffisants, incohérents ou nécessitent une vérification complémentaire par notre équipe.

Pour protéger les données patrimoniales et l’accès payant du compte, aucun transfert ne sera réalisé tant que la propriété de l’ancien compte n’est pas établie de façon suffisante.

Si vous disposez d’une preuve complémentaire liée à la facturation Stripe ou à l’ancien espace Patriviz, vous pouvez nous la transmettre en répondant à ce message.
```

## Texte court pour la page support

```text
Perte d’accès à votre compte

Si vous avez perdu l’accès au compte Google utilisé avec Patriviz, contactez le support depuis l’adresse e-mail du nouveau compte Patriviz qui recevra le transfert.

Créez ce nouveau compte avant de nous écrire, puis n’y ajoutez aucune donnée tant que le support n’a pas terminé la récupération.
```
