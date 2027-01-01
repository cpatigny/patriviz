# Patriviz

**🇫🇷 Français** · [🇬🇧 English](README.en.md)

**[Explorer la démo interactive](https://patriviz.com/demo)** · [Voir les comptes](https://patriviz.com/demo/comptes) · [Guide technique](docs/development.md)

**Mon patrimoine a augmenté de 12 400 € cette année. Combien mes placements m’ont-ils réellement rapporté ?**

J’ai créé Patriviz pour répondre à cette question. Avec 10 000 € de versements nets, il reste 2 400 € à expliquer. Patriviz détaille l’effet des marchés, des revenus et des frais sur ce résultat.

L’application réunit les comptes d’épargne, les investissements et les liquidités dans un même tableau de bord, sans connexion bancaire.

La démo est accessible sans inscription et utilise des données fictives. L’espace personnel est privé, sur invitation.

## Découvrir Patriviz en trois minutes

1. **Comparez vos comptes.** Sur le tableau de bord, changez de période et sélectionnez plusieurs comptes pour comparer leur évolution. Repérez la part des versements dans la variation du patrimoine.
2. **Ouvrez le PEA.** Suivez sa valeur dans le temps, puis examinez les titres qui le composent et le poids de chaque ligne.
3. **Explorez les analyses.** Consultez la performance annuelle, les plus-values latentes et la fiscalité estimée selon l’enveloppe, du PEA à l’assurance-vie en passant par le compte-titres.

L’espace privé permet aussi de saisir des opérations, d’actualiser les valorisations et d’importer des fichiers CSV. La démo réutilise les composants d’affichage de l’application avec [des données statiques](app/demo). Elle fonctionne en lecture seule.

## Choix techniques

| Problème à résoudre                                                                     | Solution retenue                                                                                                                                                                                                                                                     |
| --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Un versement augmente le solde sans constituer un gain.                                 | Le [calcul de la performance annuelle](lib/portfolio/portfolio-annual-performance.ts) tient compte des flux. Les [règles de calcul](docs/portfolio-analytics-aggregates.md) précisent quand les données ne permettent pas une estimation.                            |
| Après une vente partielle, le coût d’acquisition des titres restants doit rester exact. | Les [règles comptables illustrées](docs/engineering/financial-invariants.md) couvrent les frais, les arrondis et les cessions partielles. Les [fonctions de calcul](lib/portfolio/money.ts) manipulent des centimes et conservent huit décimales pour les quantités. |
| Un seul import peut modifier plusieurs lignes d’un portefeuille.                        | La [validation des imports CSV](docs/portfolio-csv-imports.md) et le [verrouillage des comptes](docs/portfolio-domain-policies.md) encadrent les écritures concurrentes.                                                                                             |
| Recalculer tout l’historique à chaque consultation ralentit le tableau de bord.         | PostgreSQL conserve des synthèses par compte et par profil. L’application [vérifie leur fraîcheur](docs/portfolio-analytics-aggregates.md) et peut repartir de l’historique complet.                                                                                 |

## Architecture

```mermaid
flowchart LR
    Visiteur --> Demo["Démo en lecture seule"]
    Donnees["Données fictives"] --> Demo
    Membre --> Auth["Connexion Google et contrôle de l’invitation"]
    Auth --> App["Next.js et React"]
    App --> Domain["Calculs et opérations du portefeuille"]
    Domain --> DB[("PostgreSQL via Prisma")]
    App --> Redis[("Cache et limitation des requêtes avec Redis")]
```

[Logique métier en TypeScript](lib/portfolio) · [Schéma de la base](prisma/schema.prisma) · [Tests Playwright](tests/e2e) · [GitHub Actions](.github/workflows/ci.yml)

## Évaluer le projet en local

Prévoyez Node.js 24, npm et Docker Compose. Le [guide d’installation](docs/development.md#local-setup) décrit la configuration des services locaux et de Google OAuth pour l’espace privé. La documentation technique est en anglais.

```sh
npm ci
npm run typecheck
npm run test:run
```

Le [guide des tests](docs/development.md#testing) détaille les instances PostgreSQL et Redis dédiées aux tests d’intégration et aux tests Playwright. N’exécutez jamais ces suites sur une base de production.

## Historique et droits d’utilisation

J’ai d’abord commercialisé Patriviz sur abonnement. La facturation est aujourd’hui désactivée. Le dépôt conserve l’intégration Stripe et les documents contractuels d’origine pour garder une trace des engagements passés. Les coordonnées figurant dans les archives sont historiques.

La [licence propriétaire](LICENSE) autorise la consultation du code et son évaluation en local. Toute autre utilisation requiert une autorisation, sous réserve des exceptions prévues par la licence. Les composants tiers, notamment [deepmerge](vendor/deepmerge/LICENSE) et [picomatch](vendor/picomatch/LICENSE), conservent leurs licences respectives.

**Un projet à me proposer ?** [Contacter Clément Patigny](mailto:clementpatigny.pro@gmail.com)
