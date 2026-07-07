/**
 * @fileoverview Static content, metadata, and structured data contracts for
 * public Patriviz acquisition pages.
 */

import type { Metadata } from 'next';

import { APP_ROUTES } from '@/lib/constants/routes';

const SITE_URL = 'https://patriviz.com';

export type SeoPageKey =
  | 'wealthTracking'
  | 'manualWealthTracking'
  | 'noBankConnectionWealthTracking'
  | 'excelAlternativeWealthTracking'
  | 'wealthDashboard'
  | 'peaTracking'
  | 'assuranceVieTracking'
  | 'ctoTracking'
  | 'portfolioCsvImport'
  | 'capitalGainsTracking';

export type RelatedSeoLink = {
  description: string;
  href: string;
  label: string;
};

export type SeoPageConfig = {
  canonicalPath: string;
  description: string;
  faq: ReadonlyArray<{
    answer: string;
    question: string;
  }>;
  hero: {
    eyebrow: string;
    title: string;
    subtitle: string;
  };
  highlights: ReadonlyArray<string>;
  intentSections: ReadonlyArray<{
    body: string;
    label: string;
    title: string;
  }>;
  keywords: ReadonlyArray<string>;
  layout: 'pillar' | 'manual' | 'privacy' | 'spreadsheet';
  relatedLinks: ReadonlyArray<RelatedSeoLink>;
  secondaryAction: {
    href: string;
    label: string;
  };
  title: string;
};

const coreRelatedLinks = [
  {
    description:
      'Voir comment regrouper PEA, CTO, assurance-vie, crypto et épargne salariale dans une vue consolidée.',
    href: APP_ROUTES.wealthTracking,
    label: 'Suivi de patrimoine',
  },
  {
    description:
      'Comprendre la saisie contrôlée, les imports CSV et les corrections possibles.',
    href: APP_ROUTES.manualWealthTracking,
    label: 'Suivi de patrimoine manuel',
  },
  {
    description:
      'Découvrir pourquoi Patriviz ne connecte pas vos banques, courtiers ou assurances-vie.',
    href: APP_ROUTES.noBankConnectionWealthTracking,
    label: 'Sans connexion bancaire',
  },
  {
    description:
      'Comparer un suivi par tableur avec un outil dédié aux comptes, mouvements et calculs patrimoniaux.',
    href: APP_ROUTES.excelAlternativeWealthTracking,
    label: 'Alternative à Excel',
  },
] as const;

export const SEO_PAGES = {
  excelAlternativeWealthTracking: {
    canonicalPath: APP_ROUTES.excelAlternativeWealthTracking,
    description:
      'Une alternative structurée à Excel et Google Sheets pour suivre son patrimoine avec plusieurs comptes, placements, mouvements, graphiques et calculs.',
    faq: [
      {
        answer:
          'Un tableur reste très souple et peut suffire au départ. Patriviz devient utile quand le suivi demande une structure dédiée: comptes, placements, mouvements, valorisations renseignées, graphiques et calculs cohérents dans le temps.',
        question: 'Pourquoi utiliser Patriviz plutôt qu’un tableur ?',
      },
      {
        answer:
          'Non. L’objectif n’est pas de dénigrer Excel ou Google Sheets, mais d’éviter de maintenir soi-même des feuilles, formules et graphiques quand le suivi patrimonial devient plus complet.',
        question:
          'Est-ce qu’Excel est un mauvais outil pour suivre son patrimoine ?',
      },
      {
        answer:
          'Oui. Patriviz garde une logique manuelle: vous ajoutez les informations utiles et vous pouvez importer des fichiers CSV pour accélérer certaines mises à jour.',
        question: 'Peut-on rester maître des données ajoutées ?',
      },
    ],
    hero: {
      eyebrow: 'Alternative à Excel',
      subtitle:
        'Un tableur est pratique pour commencer. Patriviz apporte une structure dédiée quand vous suivez plusieurs comptes, placements, mouvements, valorisations renseignées, graphiques et calculs.',
      title:
        'Une alternative à Excel pour un suivi patrimonial plus structuré.',
    },
    highlights: [
      'Moins de feuilles à maintenir',
      'Import de fichiers CSV et saisie manuelle',
      'Tableau de bord patrimonial dédié',
    ],
    intentSections: [
      {
        body: 'Excel ou Google Sheets donnent beaucoup de liberté. Le suivi devient surtout plus lourd quand il faut garder des comptes, placements, mouvements, valorisations renseignées, graphiques et calculs cohérents.',
        label: 'Tableur',
        title: 'Utile au départ, plus lourd avec le temps',
      },
      {
        body: 'Patriviz remplace les feuilles dispersées par des écrans dédiés au suivi patrimonial. Les informations sont organisées par compte, placement, mouvement et valorisation renseignée.',
        label: 'Organisation',
        title: 'Une structure pensée pour le patrimoine',
      },
      {
        body: 'Vous gardez un suivi manuel, mais vous n’avez plus à reconstruire les mêmes vues: répartition, évolution, performance, plus-values et fiscalité estimée restent accessibles dans le temps.',
        label: 'Lecture',
        title: 'Moins de maintenance, plus de lisibilité',
      },
    ],
    keywords: [
      'alternative Excel suivi patrimoine',
      'tableau de bord patrimoine',
      'suivi investissement personnel',
    ],
    layout: 'spreadsheet',
    relatedLinks: coreRelatedLinks,
    secondaryAction: {
      href: APP_ROUTES.manualWealthTracking,
      label: 'Voir le suivi manuel',
    },
    title: 'Alternative Excel suivi patrimoine',
  },
  manualWealthTracking: {
    canonicalPath: APP_ROUTES.manualWealthTracking,
    description:
      'Patriviz aide à suivre son patrimoine manuellement, avec saisie contrôlée, imports CSV, correction des données et mise à jour à son rythme.',
    faq: [
      {
        answer:
          'Un suivi manuel permet de choisir précisément les informations ajoutées: comptes, placements, mouvements, valorisations renseignées ou éléments fiscaux utiles. Vous ne subissez pas une donnée récupérée automatiquement sans contexte.',
        question: 'Pourquoi choisir un suivi patrimonial manuel ?',
      },
      {
        answer:
          'Oui. Les imports CSV servent à accélérer certaines mises à jour, tout en gardant une logique contrôlée: vous relisez, corrigez et appliquez les informations utiles.',
        question: 'Le suivi manuel peut-il utiliser des imports ?',
      },
      {
        answer:
          'Oui. Vous pouvez modifier les informations saisies ou importées, corriger une valeur et faire évoluer votre suivi au fil du temps.',
        question: 'Peut-on corriger les données après coup ?',
      },
    ],
    hero: {
      eyebrow: 'Suivi manuel',
      subtitle:
        'Choisissez les informations que vous ajoutez, mettez vos valorisations à jour par vos soins et utilisez les imports CSV seulement lorsqu’ils vous font gagner du temps.',
      title: 'Un suivi de patrimoine manuel que vous maîtrisez.',
    },
    highlights: [
      'Saisie manuelle maîtrisée',
      'Imports CSV lorsque c’est utile',
      'Corrections possibles à tout moment',
    ],
    intentSections: [
      {
        body: 'Patriviz part d’un principe simple: vous choisissez les informations qui ont du sens pour votre suivi. Vous pouvez ajouter un compte, un placement, un mouvement ou une valorisation renseignée manuellement.',
        label: 'Maîtrise',
        title: 'Vous choisissez ce que vous ajoutez',
      },
      {
        body: 'Quand un fichier CSV vous fait gagner du temps, vous pouvez l’importer, le relire et appliquer seulement ce qui doit entrer dans votre suivi.',
        label: 'Imports',
        title: 'Des fichiers CSV pour accélérer les mises à jour',
      },
      {
        body: 'Une erreur de saisie, une valorisation à ajuster ou un historique à compléter: le suivi manuel reste modifiable et peut évoluer avec votre façon de gérer votre patrimoine.',
        label: 'Corrections',
        title: 'Un suivi qui reste ajustable',
      },
    ],
    keywords: [
      'suivi patrimoine manuel',
      'suivi patrimonial manuel',
      'application suivi patrimoine manuel',
    ],
    layout: 'manual',
    relatedLinks: coreRelatedLinks,
    secondaryAction: {
      href: APP_ROUTES.portfolioCsvImport,
      label: 'Voir les imports CSV',
    },
    title: 'Suivi patrimoine manuel',
  },
  noBankConnectionWealthTracking: {
    canonicalPath: APP_ROUTES.noBankConnectionWealthTracking,
    description:
      'Suivez votre patrimoine sans connexion bancaire, sans récupération automatique et sans donner accès à vos comptes financiers.',
    faq: [
      {
        answer:
          'Non. Patriviz ne connecte pas vos banques, courtiers ou assurances-vie et ne récupère pas automatiquement les informations de vos comptes.',
        question: 'Patriviz propose-t-il une connexion bancaire ?',
      },
      {
        answer:
          'C’est un choix produit: limiter l’exposition de données sensibles, éviter de confier des accès financiers et laisser l’utilisateur décider quelles informations sont ajoutées.',
        question: 'Pourquoi suivre son patrimoine sans connexion bancaire ?',
      },
      {
        answer:
          'La mise à jour se fait par saisie manuelle ou import de fichiers CSV. Vous gardez le contrôle sur les données ajoutées et sur le moment où elles sont mises à jour.',
        question: 'Comment mettre à jour son suivi sans connexion bancaire ?',
      },
    ],
    hero: {
      eyebrow: 'Sans connexion bancaire',
      subtitle:
        'Patriviz est volontairement manuel: pas de connexion à vos banques, courtiers ou assurances-vie, pas de récupération automatique de vos comptes.',
      title: 'Suivez votre patrimoine sans connecter vos comptes.',
    },
    highlights: [
      'Pas de connexion bancaire',
      'Pas de récupération automatique',
      'Saisie manuelle et import de fichiers CSV',
    ],
    intentSections: [
      {
        body: 'Patriviz ne demande pas d’identifiants bancaires, ne se connecte pas à vos courtiers et ne branche pas vos contrats d’assurance-vie. Les informations viennent de ce que vous ajoutez.',
        label: 'Choix produit',
        title: 'Aucun accès externe à vos comptes',
      },
      {
        body: 'Moins d’accès externes signifie moins d’exposition pour vos informations financières. Patriviz limite les données traitées à celles que vous décidez de renseigner.',
        label: 'Confidentialité',
        title: 'Moins d’exposition de données sensibles',
      },
      {
        body: 'Vous gardez la main sur les comptes, placements, mouvements, valorisations renseignées et éléments fiscaux ajoutés. Rien n’est récupéré automatiquement sans votre action.',
        label: 'Contrôle',
        title: 'Vous décidez ce qui entre dans le suivi',
      },
    ],
    keywords: [
      'suivi patrimoine sans connexion bancaire',
      'suivi patrimoine sans agrégation bancaire',
      'application patrimoine sans connexion bancaire',
    ],
    layout: 'privacy',
    relatedLinks: coreRelatedLinks,
    secondaryAction: {
      href: APP_ROUTES.manualWealthTracking,
      label: 'Voir le suivi manuel',
    },
    title: 'Suivi patrimoine sans connexion bancaire',
  },
  wealthTracking: {
    canonicalPath: APP_ROUTES.wealthTracking,
    description:
      'Patriviz centralise le suivi de patrimoine: PEA, CTO, assurance-vie, crypto, épargne salariale, valorisations renseignées, répartition, performance et fiscalité estimée.',
    faq: [
      {
        answer:
          'Le suivi de patrimoine consiste à regrouper ses comptes, placements, valorisations renseignées et chiffres clés pour comprendre l’évolution globale de son patrimoine financier.',
        question: 'Qu’est-ce que le suivi de patrimoine ?',
      },
      {
        answer:
          'Patriviz peut regrouper PEA, CTO, assurance-vie, crypto, épargne salariale et autres placements suivis manuellement.',
        question: 'Quels comptes peut-on regrouper ?',
      },
      {
        answer:
          'La page de suivi permet de relire la valeur totale, la répartition, l’évolution, la performance et certaines estimations fiscales à partir des informations ajoutées.',
        question: 'Quels éléments le tableau de bord aide-t-il à lire ?',
      },
    ],
    hero: {
      eyebrow: 'Suivi de patrimoine',
      subtitle:
        'Regroupez PEA, CTO, assurance-vie, crypto, épargne salariale, valorisations renseignées manuellement, répartition, performance et fiscalité estimée dans une vue patrimoniale consolidée.',
      title: 'Un suivi de patrimoine clair, consolidé et maîtrisé.',
    },
    highlights: [
      'Vue consolidée du patrimoine',
      'PEA, CTO, assurance-vie, crypto',
      'Répartition, performance et fiscalité estimée',
    ],
    intentSections: [
      {
        body: 'Patriviz rassemble les principaux comptes et placements que vous voulez suivre: PEA, CTO, assurance-vie, crypto, épargne salariale et autres comptes patrimoniaux.',
        label: 'Consolidation',
        title: 'Une vision globale de vos comptes et placements',
      },
      {
        body: 'Les valorisations que vous ajoutez, les mouvements et les historiques alimentent une lecture globale: valeur totale, répartition, évolution et performance.',
        label: 'Lecture',
        title: 'Des chiffres clés pour comprendre l’évolution',
      },
      {
        body: 'Patriviz aide aussi à relire certains éléments fiscaux estimés, utiles pour obtenir une lecture indicative après fiscalité à partir des données renseignées.',
        label: 'Analyse',
        title: 'Une lecture patrimoniale plus complète',
      },
    ],
    keywords: [
      'suivi de patrimoine',
      'suivi patrimonial',
      'tableau de bord patrimoine',
    ],
    layout: 'pillar',
    relatedLinks: coreRelatedLinks,
    secondaryAction: {
      href: APP_ROUTES.wealthDashboard,
      label: 'Voir le tableau de bord',
    },
    title: 'Suivi de patrimoine',
  },
  wealthDashboard: {
    canonicalPath: APP_ROUTES.wealthDashboard,
    description:
      'Un tableau de bord patrimoine pour suivre la valeur totale, la répartition, l’évolution et les plus-values de vos comptes suivis manuellement.',
    faq: [
      {
        answer:
          'Il rassemble les chiffres utiles pour relire votre patrimoine: valeur totale, comptes, répartition, évolution, performance et plus-values estimées selon les données ajoutées.',
        question: 'À quoi sert un tableau de bord patrimoine ?',
      },
      {
        answer:
          'Oui. Patriviz permet de suivre plusieurs comptes comme un PEA, un CTO, une assurance-vie, de la crypto ou d’autres enveloppes renseignées manuellement.',
        question: 'Peut-on suivre plusieurs comptes au même endroit ?',
      },
      {
        answer:
          'Non. Les chiffres dépendent des informations que vous ajoutez ou importez. Patriviz ne récupère pas automatiquement vos comptes financiers.',
        question: 'Le tableau de bord se met-il à jour tout seul ?',
      },
    ],
    hero: {
      eyebrow: 'Tableau de bord',
      subtitle:
        'Regroupez vos comptes suivis manuellement dans une vue claire pour relire votre patrimoine, sa répartition et son évolution sans ouvrir plusieurs fichiers.',
      title: 'Un tableau de bord pour suivre votre patrimoine.',
    },
    highlights: [
      'Valeur totale du patrimoine',
      'Répartition par compte et type d’actif',
      'Évolution et plus-values estimées',
    ],
    intentSections: [
      {
        body: 'Patriviz rassemble les comptes que vous renseignez afin de donner une lecture globale, au lieu de relire chaque enveloppe séparément.',
        label: 'Vue globale',
        title: 'Tout relire au même endroit',
      },
      {
        body: 'Les vues de répartition aident à comprendre le poids de chaque compte, de chaque support et des grandes familles d’actifs.',
        label: 'Répartition',
        title: 'Voir ce qui pèse dans votre patrimoine',
      },
      {
        body: 'Les historiques que vous ajoutez permettent de suivre l’évolution, les gains latents et les mouvements importants dans le temps.',
        label: 'Évolution',
        title: 'Garder une trace lisible',
      },
    ],
    keywords: [
      'tableau de bord patrimoine',
      'dashboard patrimoine',
      'suivi patrimoine graphique',
    ],
    layout: 'pillar',
    relatedLinks: coreRelatedLinks,
    secondaryAction: {
      href: APP_ROUTES.wealthTracking,
      label: 'Voir le suivi global',
    },
    title: 'Tableau de bord patrimoine',
  },
  peaTracking: {
    canonicalPath: APP_ROUTES.peaTracking,
    description:
      'Suivez votre PEA dans Patriviz avec supports, opérations, valorisations, répartition et plus-values estimées, sans connexion bancaire.',
    faq: [
      {
        answer:
          'Vous pouvez ajouter le PEA comme compte, puis renseigner les supports détenus, les mouvements et les valorisations utiles à votre suivi.',
        question: 'Comment suivre son PEA dans Patriviz ?',
      },
      {
        answer:
          'Oui. Le PEA peut être suivi avec d’autres enveloppes comme un CTO, une assurance-vie ou de la crypto pour obtenir une vue consolidée.',
        question: 'Le PEA peut-il être comparé aux autres comptes ?',
      },
      {
        answer:
          'Non. Le suivi reste manuel ou basé sur des fichiers que vous choisissez d’importer. Patriviz ne demande pas vos identifiants bancaires.',
        question: 'Faut-il connecter sa banque ou son courtier ?',
      },
    ],
    hero: {
      eyebrow: 'PEA',
      subtitle:
        'Ajoutez votre PEA, ses supports, ses opérations et ses valorisations pour garder une lecture claire de son poids dans votre patrimoine.',
      title: 'Suivez votre PEA sans connecter votre courtier.',
    },
    highlights: [
      'Suivi des supports détenus',
      'Opérations et valorisations historisées',
      'Lecture dans le patrimoine global',
    ],
    intentSections: [
      {
        body: 'Le PEA peut vite devenir difficile à relire si les achats, ventes et valorisations sont dispersés. Patriviz les regroupe dans un compte dédié.',
        label: 'Organisation',
        title: 'Un espace clair pour votre PEA',
      },
      {
        body: 'Vous voyez le poids du PEA dans l’ensemble de votre patrimoine, à côté de vos autres enveloppes suivies manuellement.',
        label: 'Consolidation',
        title: 'Le PEA dans la vue globale',
      },
      {
        body: 'Les plus-values restent des estimations basées sur vos données. Elles servent à mieux relire la situation, pas à remplacer un conseil fiscal.',
        label: 'Lecture',
        title: 'Des repères utiles, sans conseil personnalisé',
      },
    ],
    keywords: ['suivi PEA', 'application suivi PEA', 'tableau de bord PEA'],
    layout: 'manual',
    relatedLinks: coreRelatedLinks,
    secondaryAction: {
      href: APP_ROUTES.noBankConnectionWealthTracking,
      label: 'Voir le suivi sans connexion',
    },
    title: 'Suivi PEA sans connexion bancaire',
  },
  assuranceVieTracking: {
    canonicalPath: APP_ROUTES.assuranceVieTracking,
    description:
      'Suivez vos contrats d’assurance-vie manuellement avec supports, mouvements, valorisations et lecture consolidée de votre patrimoine.',
    faq: [
      {
        answer:
          'Oui. Vous pouvez créer un compte assurance-vie et y suivre les supports, mouvements et valorisations que vous voulez historiser.',
        question: 'Peut-on suivre une assurance-vie dans Patriviz ?',
      },
      {
        answer:
          'Oui. Chaque contrat peut être ajouté comme un compte distinct afin de relire son poids et son évolution séparément.',
        question: 'Peut-on suivre plusieurs contrats ?',
      },
      {
        answer:
          'Non. Patriviz ne se connecte pas à votre assureur. Vous gardez la main sur les données ajoutées.',
        question: 'Patriviz récupère-t-il les données chez l’assureur ?',
      },
    ],
    hero: {
      eyebrow: 'Assurance-vie',
      subtitle:
        'Renseignez vos contrats, supports et valorisations pour suivre leur place dans votre patrimoine sans donner accès à votre espace assureur.',
      title: 'Un suivi manuel pour vos assurances-vie.',
    },
    highlights: [
      'Contrats suivis séparément',
      'Supports et valorisations au même endroit',
      'Vue consolidée avec les autres comptes',
    ],
    intentSections: [
      {
        body: 'Chaque contrat peut avoir ses propres supports et mouvements. Patriviz aide à garder une lecture ordonnée dans le temps.',
        label: 'Contrats',
        title: 'Séparer les contrats sans perdre la vue globale',
      },
      {
        body: 'Vous pouvez relire la valeur renseignée, les mouvements et l’évolution à partir des informations que vous ajoutez.',
        label: 'Suivi',
        title: 'Une lecture simple des mises à jour',
      },
      {
        body: 'Le suivi manuel évite de confier des accès sensibles à un service externe et laisse l’utilisateur choisir ce qui doit entrer dans Patriviz.',
        label: 'Contrôle',
        title: 'Aucun accès assureur demandé',
      },
    ],
    keywords: [
      'suivi assurance vie',
      'tableau de bord assurance vie',
      'application suivi assurance vie',
    ],
    layout: 'privacy',
    relatedLinks: coreRelatedLinks,
    secondaryAction: {
      href: APP_ROUTES.noBankConnectionWealthTracking,
      label: 'Voir le suivi sans connexion',
    },
    title: 'Suivi assurance-vie manuel',
  },
  ctoTracking: {
    canonicalPath: APP_ROUTES.ctoTracking,
    description:
      'Suivez un CTO avec positions, opérations, valorisations et plus-values estimées dans une vue patrimoniale consolidée.',
    faq: [
      {
        answer:
          'Vous pouvez ajouter un CTO, renseigner les positions détenues, les transactions et les valorisations importantes pour votre suivi.',
        question: 'Comment suivre un CTO dans Patriviz ?',
      },
      {
        answer:
          'Oui. Le CTO peut être suivi avec un PEA, une assurance-vie ou d’autres comptes pour obtenir une vue globale.',
        question: 'Le CTO apparaît-il dans le patrimoine total ?',
      },
      {
        answer:
          'Patriviz peut aider à relire des plus-values estimées à partir des données saisies. Ces repères restent indicatifs.',
        question: 'Patriviz aide-t-il à lire les plus-values ?',
      },
    ],
    hero: {
      eyebrow: 'CTO',
      subtitle:
        'Gardez une trace des positions, opérations et valorisations de votre compte-titres ordinaire dans le même tableau de bord que vos autres comptes.',
      title: 'Suivez votre CTO dans votre patrimoine global.',
    },
    highlights: [
      'Positions et transactions suivies',
      'Historique des valorisations',
      'Plus-values estimées à relire',
    ],
    intentSections: [
      {
        body: 'Un CTO peut contenir beaucoup de lignes et de mouvements. Patriviz aide à garder une structure claire sans repartir d’un tableur vide.',
        label: 'Positions',
        title: 'Une structure pour les lignes détenues',
      },
      {
        body: 'Les transactions et valorisations renseignées alimentent la lecture de performance et de plus-values dans le temps.',
        label: 'Historique',
        title: 'Relire les mouvements importants',
      },
      {
        body: 'Le CTO reste lisible à côté du PEA, de l’assurance-vie et des autres comptes suivis dans Patriviz.',
        label: 'Patrimoine',
        title: 'Comparer le CTO aux autres enveloppes',
      },
    ],
    keywords: ['suivi CTO', 'suivi compte titres', 'tableau de bord CTO'],
    layout: 'manual',
    relatedLinks: coreRelatedLinks,
    secondaryAction: {
      href: APP_ROUTES.capitalGainsTracking,
      label: 'Voir les plus-values',
    },
    title: 'Suivi CTO et compte-titres',
  },
  portfolioCsvImport: {
    canonicalPath: APP_ROUTES.portfolioCsvImport,
    description:
      'Importez des fichiers CSV dans Patriviz pour accélérer la mise à jour de vos comptes, positions, transactions et valorisations.',
    faq: [
      {
        answer:
          'Les imports CSV servent à accélérer certaines mises à jour tout en gardant une étape de contrôle avant d’intégrer les données.',
        question: 'Pourquoi importer un CSV dans un suivi patrimonial ?',
      },
      {
        answer:
          'Patriviz prévoit des imports pour les données de portefeuille et les éléments fiscaux utiles selon les limites de votre plan.',
        question: 'Quels imports Patriviz peut-il aider à traiter ?',
      },
      {
        answer:
          'Non. L’import CSV reste une action choisie par l’utilisateur. Vous pouvez continuer avec une saisie manuelle quand c’est plus simple.',
        question: 'L’import remplace-t-il la saisie manuelle ?',
      },
    ],
    hero: {
      eyebrow: 'Import CSV',
      subtitle:
        'Utilisez les fichiers CSV quand ils vous font gagner du temps, tout en gardant un suivi manuel que vous pouvez relire et corriger.',
      title: 'Accélérez votre suivi patrimoine avec des imports CSV.',
    },
    highlights: [
      'Mises à jour plus rapides',
      'Contrôle avant intégration',
      'Saisie manuelle toujours possible',
    ],
    intentSections: [
      {
        body: 'Un fichier CSV évite de retaper certaines lignes quand l’historique devient long. Il sert surtout à gagner du temps sur les mises à jour répétées.',
        label: 'Gain de temps',
        title: 'Moins de saisie quand le volume augmente',
      },
      {
        body: 'L’objectif n’est pas d’ajouter des données sans contrôle. Vous gardez une logique de relecture et de correction.',
        label: 'Contrôle',
        title: 'Importer sans perdre la main',
      },
      {
        body: 'Les imports complètent la saisie manuelle. Vous pouvez choisir la méthode la plus pratique selon le compte et le moment.',
        label: 'Souplesse',
        title: 'CSV ou saisie selon le besoin',
      },
    ],
    keywords: [
      'import CSV portefeuille',
      'import CSV patrimoine',
      'suivi patrimoine CSV',
    ],
    layout: 'spreadsheet',
    relatedLinks: coreRelatedLinks,
    secondaryAction: {
      href: APP_ROUTES.manualWealthTracking,
      label: 'Voir le suivi manuel',
    },
    title: 'Import CSV portefeuille',
  },
  capitalGainsTracking: {
    canonicalPath: APP_ROUTES.capitalGainsTracking,
    description:
      'Suivez vos plus-values estimées dans Patriviz à partir des positions, opérations, valorisations et données fiscales renseignées.',
    faq: [
      {
        answer:
          'Patriviz aide à relire des plus-values estimées selon les informations ajoutées. Ces chiffres restent des repères et ne remplacent pas un conseil fiscal.',
        question: 'Patriviz calcule-t-il les plus-values ?',
      },
      {
        answer:
          'Les estimations peuvent s’appuyer sur les positions, transactions, valorisations et éléments fiscaux que vous renseignez.',
        question: 'Quelles données alimentent les estimations ?',
      },
      {
        answer:
          'Oui. La lecture peut aider à comparer valeur investie, valeur actuelle et gains latents selon les données disponibles.',
        question: 'Peut-on suivre les gains latents ?',
      },
    ],
    hero: {
      eyebrow: 'Plus-values',
      subtitle:
        'Relisez vos gains latents et vos plus-values estimées à partir des données que vous ajoutez dans Patriviz.',
      title: 'Un suivi plus clair de vos plus-values estimées.',
    },
    highlights: [
      'Plus-values latentes à relire',
      'Données fiscales manuelles possibles',
      'Repères indicatifs, sans conseil fiscal',
    ],
    intentSections: [
      {
        body: 'Patriviz donne une lecture indicative des gains à partir de vos positions, transactions et valorisations renseignées.',
        label: 'Repères',
        title: 'Comprendre les gains visibles',
      },
      {
        body: 'Les données fiscales ajoutées manuellement peuvent compléter la lecture quand vous voulez garder un historique plus précis.',
        label: 'Fiscalité',
        title: 'Ajouter les éléments utiles',
      },
      {
        body: 'Les résultats restent liés à la qualité des données saisies. Patriviz aide à relire, mais ne remplace pas un professionnel pour une décision fiscale.',
        label: 'Limites',
        title: 'Des estimations à utiliser avec prudence',
      },
    ],
    keywords: [
      'suivi plus values',
      'plus value latente portefeuille',
      'suivi fiscalité patrimoine',
    ],
    layout: 'pillar',
    relatedLinks: coreRelatedLinks,
    secondaryAction: {
      href: APP_ROUTES.wealthDashboard,
      label: 'Voir le tableau de bord',
    },
    title: 'Suivi des plus-values',
  },
} satisfies Record<SeoPageKey, SeoPageConfig>;

/**
 * Builds static metadata for one public SEO landing page.
 *
 * @param config SEO content and canonical route for the page.
 * @returns Next.js metadata for search and social previews.
 */
export function buildSeoPageMetadata(config: SeoPageConfig): Metadata {
  return {
    title: config.title,
    description: config.description,
    alternates: {
      canonical: config.canonicalPath,
    },
    keywords: [...config.keywords],
    openGraph: {
      title: `${config.title} | Patriviz`,
      description: config.description,
      url: config.canonicalPath,
      siteName: 'Patriviz',
      locale: 'fr_FR',
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title: `${config.title} | Patriviz`,
      description: config.description,
    },
  };
}

export function buildSeoPageJsonLd(config: SeoPageConfig) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'SoftwareApplication',
        applicationCategory: 'FinanceApplication',
        description: config.description,
        name: 'Patriviz',
        operatingSystem: 'Web',
        url: `${SITE_URL}${config.canonicalPath}`,
      },
      {
        '@type': 'FAQPage',
        mainEntity: config.faq.map(({ answer, question }) => ({
          '@type': 'Question',
          acceptedAnswer: {
            '@type': 'Answer',
            text: answer,
          },
          name: question,
        })),
      },
    ],
  };
}
