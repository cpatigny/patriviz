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
  | 'excelAlternativeWealthTracking';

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
    title: 'Suivi de patrimoine',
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
