/**
 * @fileoverview Search-intent metadata for every public, indexable Patriviz
 * acquisition page.
 */

import { APP_ROUTES } from '@/lib/constants/routes';

/**
 * Describes the search intent and metadata for one public acquisition page.
 */
export type PublicPageIntent = {
  description: string;
  jobToBeDone: string;
  primaryIntent: string;
  title: string;
};

/**
 * Maps each indexable public route to its distinct visitor intent and metadata.
 *
 * This deliberately excludes public legal and utility pages that are noindex.
 */
export const PUBLIC_PAGE_INTENTS = {
  [APP_ROUTES.home]: {
    primaryIntent: 'suivi de patrimoine manuel sans connexion bancaire',
    jobToBeDone:
      'Comprendre la promesse de Patriviz avant de démarrer un suivi consolidé.',
    title: 'Suivi de patrimoine manuel sans connexion bancaire',
    description:
      'Suivez PEA, assurance-vie, CTO, crypto et autres comptes dans un tableau de bord clair, sans connecter vos comptes financiers.',
  },
  [APP_ROUTES.demo]: {
    primaryIntent: 'démo de tableau de bord patrimoine',
    jobToBeDone:
      'Voir un aperçu fictif des données et des analyses avant de créer un espace.',
    title: 'Démo tableau de bord patrimoine',
    description:
      'Explorez une démo Patriviz avec un portefeuille fictif pour voir le suivi de patrimoine, les allocations, les performances et les plus-values.',
  },
  [APP_ROUTES.wealthTracking]: {
    primaryIntent: 'application de suivi de patrimoine',
    jobToBeDone:
      'Centraliser plusieurs comptes et lire une vue patrimoniale consolidée.',
    title: 'Suivi de patrimoine : application et tableau de bord',
    description:
      'Application de suivi de patrimoine manuel pour centraliser comptes, liquidités, allocation, historique, performance et tableau de bord consolidé.',
  },
  [APP_ROUTES.manualWealthTracking]: {
    primaryIntent: 'méthode de suivi de patrimoine manuel',
    jobToBeDone:
      'Organiser la saisie initiale, les mises à jour et les imports CSV facultatifs.',
    title: 'Suivi patrimoine manuel : méthode, CSV et limites',
    description:
      'Méthode de suivi de patrimoine manuel : saisie initiale, mises à jour, corrections, imports CSV facultatifs et limites concrètes.',
  },
  [APP_ROUTES.noBankConnectionWealthTracking]: {
    primaryIntent: 'suivi de patrimoine sans connexion bancaire',
    jobToBeDone:
      'Évaluer le compromis entre confidentialité, contrôle des données et saisie manuelle.',
    title: 'Application patrimoine sans connexion bancaire',
    description:
      'Patriviz permet un suivi de patrimoine sans connexion bancaire, sans accès courtier ou assureur, avec saisie et imports choisis par l’utilisateur.',
  },
  [APP_ROUTES.excelAlternativeWealthTracking]: {
    primaryIntent: 'alternative à Excel pour le suivi de patrimoine',
    jobToBeDone:
      'Comparer un tableur à un suivi patrimonial structuré lorsque les données se multiplient.',
    title: 'Alternative Excel pour suivre son patrimoine',
    description:
      'Comparatif entre Excel, Google Sheets et Patriviz pour suivre plusieurs comptes, opérations, valorisations, graphiques et historiques patrimoniaux.',
  },
  [APP_ROUTES.wealthDashboard]: {
    primaryIntent: 'tableau de bord patrimoine',
    jobToBeDone:
      'Prévisualiser les KPI, l’évolution et l’allocation d’un patrimoine suivi.',
    title: 'Tableau de bord patrimoine : KPI, évolution et allocation',
    description:
      'Présentation du tableau de bord Patriviz : KPI, patrimoine brut, valeur après fiscalité estimée, liquidités, évolution, activité et allocations.',
  },
  [APP_ROUTES.stockPortfolioTracking]: {
    primaryIntent: 'suivi de portefeuille bourse',
    jobToBeDone:
      'Suivre actions, ETF et enveloppes boursières avec leurs opérations et valorisations.',
    title: 'Suivi portefeuille bourse : actions, ETF, PEA et CTO',
    description:
      'Suivre un portefeuille boursier composé d’actions et d’ETF avec PEA, CTO, positions, liquidités, opérations, dividendes, plus-values, performance et CSV.',
  },
  [APP_ROUTES.peaTracking]: {
    primaryIntent: 'suivi de PEA',
    jobToBeDone:
      'Lire les positions, valorisations et indicateurs d’un plan d’épargne en actions.',
    title: 'Suivi PEA : positions, valorisations et plus-values',
    description:
      'Suivre un PEA dans Patriviz avec positions, valorisations, opérations, liquidités suivies, plus-values latentes, résultat réalisé et performance.',
  },
  [APP_ROUTES.assuranceVieTracking]: {
    primaryIntent: 'suivi d’assurance-vie',
    jobToBeDone:
      'Consolider plusieurs contrats, fonds euros et unités de compte.',
    title: 'Suivi assurance-vie : contrats, supports et valorisations',
    description:
      'Suivre plusieurs contrats d’assurance-vie avec supports, fonds euros, unités de compte, arbitrages supportés, valorisations et consolidation.',
  },
  [APP_ROUTES.ctoTracking]: {
    primaryIntent: 'suivi de CTO',
    jobToBeDone:
      'Suivre un compte-titres, ses positions, liquidités et opérations dans le patrimoine global.',
    title: 'Suivi CTO : positions, opérations et patrimoine global',
    description:
      'Suivre un CTO ou compte-titres dans Patriviz avec portefeuille boursier, positions, liquidités, opérations de bourse, résultat des ventes et consolidation.',
  },
  [APP_ROUTES.portfolioCsvImport]: {
    primaryIntent: 'import CSV de portefeuille',
    jobToBeDone:
      'Préparer, prévisualiser et appliquer des données Patriviz en CSV.',
    title: 'Import CSV portefeuille : formats Patriviz et validation',
    description:
      'Importer des CSV Patriviz pour supports, opérations et valorisations avec dépôt de fichier, collage, prévisualisation, validations et limites techniques.',
  },
  [APP_ROUTES.capitalGainsTracking]: {
    primaryIntent: 'suivi des plus-values de portefeuille',
    jobToBeDone:
      'Distinguer les gains latents, réalisés et la performance à partir des données suivies.',
    title: 'Suivi des plus-values : latent, réalisé et performance',
    description:
      'Comprendre les plus-values dans Patriviz : valeur investie, valeur actuelle, plus-value latente, résultat réalisé, performance et fiscalité estimée.',
  },
  [APP_ROUTES.about]: {
    primaryIntent: 'à propos de Patriviz',
    jobToBeDone:
      'Comprendre l’origine du produit, sa méthode éditoriale et ses limites.',
    title: 'À propos de Patriviz : création et méthode éditoriale',
    description:
      'Découvrez Patriviz, un tableau de bord de patrimoine manuel conçu pour suivre ses comptes sans connexion bancaire.',
  },
  [APP_ROUTES.tools]: {
    primaryIntent: 'outils de calcul de performance de portefeuille',
    jobToBeDone:
      'Choisir entre Modified Dietz, TRI/XIRR et TWR selon les données disponibles.',
    title: 'Outils Patriviz : calculateurs de performance portefeuille',
    description:
      'Outils publics Patriviz pour choisir et calculer un rendement de portefeuille avec Modified Dietz, TRI/XIRR et TWR selon les données disponibles.',
  },
  [APP_ROUTES.performancePortfolioCalculator]: {
    primaryIntent: 'calculateur de performance de portefeuille',
    jobToBeDone:
      'Calculer une performance avec apports et retraits et choisir la méthode pertinente.',
    title: 'Calculateur performance portefeuille : apports, retraits et TRI',
    description:
      'Calculez la performance d’un portefeuille avec apports et retraits, puis comprenez quand utiliser Modified Dietz, TRI/XIRR ou TWR.',
  },
  [APP_ROUTES.modifiedDietzCalculator]: {
    primaryIntent: 'calculateur Modified Dietz',
    jobToBeDone:
      'Estimer la performance d’une période en pondérant les flux selon leur date.',
    title:
      'Calculateur Modified Dietz : formule et performance de portefeuille',
    description:
      'Calculez une performance sur la période avec Modified Dietz lorsque votre portefeuille a reçu des apports ou subi des retraits.',
  },
  [APP_ROUTES.xirrPortfolioCalculator]: {
    primaryIntent: 'calculateur TRI de portefeuille',
    jobToBeDone:
      'Mesurer le rendement annualisé personnel à partir de flux datés.',
    title: 'Calculateur TRI portefeuille : XIRR et flux datés',
    description:
      'Calculez un TRI/XIRR à partir de flux datés : investissements, retraits, revenus et valeur finale du portefeuille.',
  },
  [APP_ROUTES.twrCalculator]: {
    primaryIntent: 'calculateur TWR de portefeuille',
    jobToBeDone:
      'Isoler la performance d’un portefeuille de l’effet des versements et retraits.',
    title: 'Calculateur TWR : performance hors versements et retraits',
    description:
      'Calculez un TWR à partir de valorisations autour des apports et retraits, pour isoler la performance du portefeuille.',
  },
  [APP_ROUTES.calculationMethod]: {
    primaryIntent: 'méthode de calcul Patriviz',
    jobToBeDone:
      'Comprendre les définitions, données et limites des indicateurs affichés.',
    title: 'Méthode de calcul Patriviz : valeur, performance et plus-values',
    description:
      'Méthode publique des calculs Patriviz : patrimoine brut, après fiscalité estimée, liquidités, plus-values, résultat réalisé et performance annuelle.',
  },
} as const satisfies Record<string, PublicPageIntent>;

export type PublicPageIntentPath = keyof typeof PUBLIC_PAGE_INTENTS;

/**
 * Documents the deliberate exceptions to the normal 60-character title guide.
 */
export const PUBLIC_PAGE_INTENT_TITLE_LENGTH_EXCEPTIONS: Readonly<
  Record<string, { rationale: string } | undefined>
> = {
  [APP_ROUTES.performancePortfolioCalculator]: {
    rationale:
      'Les apports, retraits et le TRI précisent les trois usages distincts du calculateur général.',
  },
  [APP_ROUTES.modifiedDietzCalculator]: {
    rationale:
      'Le nom de méthode reconnu et la finalité du calcul doivent rester lisibles ensemble.',
  },
  [APP_ROUTES.calculationMethod]: {
    rationale:
      'La valeur, la performance et les plus-values sont les trois indicateurs expliqués par la page.',
  },
};
