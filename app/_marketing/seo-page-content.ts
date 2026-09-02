/**
 * @fileoverview Static editorial content, SEO metadata, and structured data
 * helpers for public Patriviz acquisition pages.
 */

import type { Metadata } from 'next';

import { APP_ROUTES } from '@/lib/constants/routes';
import { PORTFOLIO_IMPORT_LIMIT_HELP_TEXT } from '@/lib/portfolio/imports/portfolio-import-limits';
import type { EditorialSource } from '@/components/seo/editorial-sources';

const SITE_URL = 'https://patriviz.com';

export type SeoPageKey =
  | 'wealthTracking'
  | 'manualWealthTracking'
  | 'noBankConnectionWealthTracking'
  | 'excelAlternativeWealthTracking'
  | 'wealthDashboard'
  | 'stockPortfolioTracking'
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

export type SeoPageSection = {
  body: string;
  items?: readonly string[];
  ordered?: boolean;
  label: string;
  sources?: readonly EditorialSource[];
  title: string;
};

export type SeoPageConfig = {
  canonicalPath: string;
  description: string;
  editorial?: {
    lastReviewed: string;
  };
  faq: ReadonlyArray<{
    answer: string;
    question: string;
  }>;
  faqIntro: {
    title: string;
  };
  hero: {
    eyebrow: string;
    title: string;
    subtitle: string;
  };
  highlights: ReadonlyArray<string>;
  keywords: ReadonlyArray<string>;
  layout: 'comparison' | 'documentation' | 'pillar' | 'process';
  primarySections: ReadonlyArray<SeoPageSection>;
  sectionIntro: {
    eyebrow: string;
    title: string;
    body: string;
  };
  relatedLinks: ReadonlyArray<RelatedSeoLink>;
  relatedIntro: {
    body: string;
    title: string;
  };
  secondaryAction: {
    href: string;
    label: string;
  };
  title: string;
};

export const SEO_CLUSTER_ROUTES = {
  accounts: [
    APP_ROUTES.wealthDashboard,
    APP_ROUTES.stockPortfolioTracking,
    APP_ROUTES.peaTracking,
    APP_ROUTES.ctoTracking,
    APP_ROUTES.assuranceVieTracking,
  ],
  calculations: [
    APP_ROUTES.calculationMethod,
    APP_ROUTES.performancePortfolioCalculator,
    APP_ROUTES.modifiedDietzCalculator,
    APP_ROUTES.xirrPortfolioCalculator,
    APP_ROUTES.twrCalculator,
    APP_ROUTES.capitalGainsTracking,
    APP_ROUTES.wealthDashboard,
  ],
  manualPrivacy: [
    APP_ROUTES.manualWealthTracking,
    APP_ROUTES.noBankConnectionWealthTracking,
    APP_ROUTES.portfolioCsvImport,
    APP_ROUTES.excelAlternativeWealthTracking,
  ],
} as const;

const relatedLinks = {
  calculationMethod: {
    description:
      'Voir comment Patriviz définit valeur brute, fiscalité estimée, performance et plus-values.',
    href: APP_ROUTES.calculationMethod,
    label: 'Méthode de calcul Patriviz',
  },
  performanceCalculator: {
    description:
      'Calculer une performance de portefeuille avec apports, retraits, Modified Dietz, TRI/XIRR et TWR.',
    href: APP_ROUTES.performancePortfolioCalculator,
    label: 'Calculateur de performance',
  },
  modifiedDietzCalculator: {
    description:
      'Estimer une performance de période en pondérant les apports et retraits datés.',
    href: APP_ROUTES.modifiedDietzCalculator,
    label: 'Calculateur Modified Dietz',
  },
  xirrCalculator: {
    description:
      'Lire le rendement personnel annualisé d’un portefeuille à partir de flux datés.',
    href: APP_ROUTES.xirrPortfolioCalculator,
    label: 'Calculateur TRI/XIRR',
  },
  twrCalculator: {
    description:
      'Chaîner des sous-périodes valorisées pour isoler la performance hors effet des flux.',
    href: APP_ROUTES.twrCalculator,
    label: 'Calculateur TWR',
  },
  capitalGainsTracking: {
    description:
      'Distinguer plus-value latente, résultat réalisé, performance et fiscalité estimée.',
    href: APP_ROUTES.capitalGainsTracking,
    label: 'Comprendre les plus-values',
  },
  ctoTracking: {
    description:
      'Suivre un compte-titres avec ses positions, ses liquidités et ses opérations.',
    href: APP_ROUTES.ctoTracking,
    label: 'Suivi CTO',
  },
  stockPortfolioTracking: {
    description:
      'Suivre actions, ETF, PEA, CTO, liquidités, opérations et performance dans une vue portefeuille.',
    href: APP_ROUTES.stockPortfolioTracking,
    label: 'Suivi portefeuille bourse',
  },
  dashboard: {
    description:
      'Lire les KPI, graphiques et répartitions qui synthétisent les comptes suivis.',
    href: APP_ROUTES.wealthDashboard,
    label: 'Tableau de bord patrimoine',
  },
  excelAlternative: {
    description:
      'Comparer un tableur à un outil structuré quand les comptes et historiques s’accumulent.',
    href: APP_ROUTES.excelAlternativeWealthTracking,
    label: 'Alternative à Excel',
  },
  manualTracking: {
    description:
      'Organiser saisie initiale, mises à jour, corrections et imports facultatifs.',
    href: APP_ROUTES.manualWealthTracking,
    label: 'Suivi manuel',
  },
  noBankConnection: {
    description:
      'Comprendre ce que change l’absence de connexion bancaire ou courtier.',
    href: APP_ROUTES.noBankConnectionWealthTracking,
    label: 'Sans connexion bancaire',
  },
  peaTracking: {
    description:
      'Suivre les positions, valorisations et plus-values d’un PEA dans la vue globale.',
    href: APP_ROUTES.peaTracking,
    label: 'Suivi PEA',
  },
  portfolioCsvImport: {
    description:
      'Utiliser les modèles CSV Patriviz pour supports, opérations et valorisations.',
    href: APP_ROUTES.portfolioCsvImport,
    label: 'Import CSV portefeuille',
  },
  wealthTracking: {
    description:
      'Repartir de la méthode générale pour consolider plusieurs enveloppes.',
    href: APP_ROUTES.wealthTracking,
    label: 'Suivi de patrimoine',
  },
  assuranceVieTracking: {
    description:
      'Suivre plusieurs contrats, supports et valorisations sans connecter les espaces assureurs.',
    href: APP_ROUTES.assuranceVieTracking,
    label: 'Suivi assurance-vie',
  },
} as const satisfies Record<string, RelatedSeoLink>;

export const SEO_PAGES = {
  wealthTracking: {
    canonicalPath: APP_ROUTES.wealthTracking,
    description:
      'Application de suivi de patrimoine manuel pour centraliser comptes, liquidités, allocation, historique, performance et tableau de bord consolidé.',
    faq: [
      {
        answer:
          'C’est le fait de regrouper comptes, supports, liquidités, mouvements et valorisations pour lire la valeur totale, la répartition et l’évolution du patrimoine financier.',
        question: 'Qu’est-ce qu’un suivi de patrimoine ?',
      },
      {
        answer:
          'Une mise à jour mensuelle suffit souvent pour un suivi de pilotage. Un historique plus précis demande des valorisations et opérations plus régulières.',
        question: 'À quelle fréquence mettre à jour son suivi ?',
      },
      {
        answer:
          'Oui, à condition d’accepter de renseigner ou importer les données nécessaires à votre suivi. Patriviz ne synchronise pas automatiquement les banques, courtiers ou assureurs.',
        question: 'Un suivi manuel peut-il être fiable ?',
      },
    ],
    faqIntro: {
      title: 'Fréquence de mise à jour, historique et fiabilité des données.',
    },
    hero: {
      eyebrow: 'Suivi de patrimoine',
      subtitle:
        'Patriviz est une application de suivi de patrimoine manuel : vous centralisez vos comptes, placements, liquidités et valorisations sans synchronisation bancaire automatique.',
      title:
        'Application de suivi de patrimoine : une vue consolidée de vos comptes',
    },
    highlights: [
      'Application patrimoniale sans connexion bancaire automatique',
      'Valeur brute, liquidités et allocation au même endroit',
      'PEA, CTO, assurance-vie, crypto, épargne salariale et livrets',
    ],
    keywords: [
      'application suivi patrimoine',
      'logiciel suivi patrimoine',
      'suivi de patrimoine',
      'outil suivi patrimoine',
      'suivi patrimonial',
      'gestion de patrimoine en ligne',
    ],
    layout: 'pillar',
    primarySections: [
      {
        body: 'Une valeur totale ne suffit pas à expliquer votre patrimoine. Patriviz relie les comptes valorisés, les liquidités, la répartition et les mouvements pour distinguer ce que vous possédez de ce qui fait évoluer l’ensemble.',
        items: [
          'PEA, CTO, assurance-vie, crypto, épargne salariale et livrets dans une même vue',
          'valeur et liquidités pour connaître la situation actuelle',
          'allocation pour lire le poids réel de chaque compte ou support',
          'mouvements et performance séparés lorsque l’historique le permet',
        ],
        label: 'Comprendre',
        title: 'Ce que le suivi vous permet de comprendre',
      },
      {
        body: 'Contrairement à un logiciel d’agrégation automatique, Patriviz utilise les données que vous choisissez de saisir ou d’importer. Vous pouvez commencer par la situation actuelle, puis compléter l’historique seulement lorsqu’il améliore l’analyse.',
        items: [
          'créer les comptes et renseigner leurs positions ou soldes',
          'vérifier les mouvements et les valorisations utiles',
          'adopter une revue mensuelle pour un suivi de pilotage',
        ],
        label: 'Mettre à jour',
        title: 'Comment tenir votre patrimoine à jour',
      },
      {
        body: 'Les indicateurs restent dépendants des données renseignées. Une hausse de valeur peut venir d’un versement plutôt que d’un gain, et une valorisation ancienne peut donner une image trompeuse de la situation.',
        items: [
          'ne pas confondre apport et performance',
          'enregistrer les ventes et mouvements qui modifient les positions',
          'éviter les valorisations anciennes et les liquidités comptées deux fois',
        ],
        label: 'Interpréter',
        title: 'Ce qu’il faut savoir avant d’interpréter les chiffres',
      },
    ],
    sectionIntro: {
      eyebrow: 'Méthode',
      title: 'Lire, mettre à jour, interpréter',
      body: 'Trois repères suffisent pour construire un suivi utile sans transformer chaque mise à jour en inventaire exhaustif.',
    },
    relatedLinks: [
      relatedLinks.manualTracking,
      relatedLinks.noBankConnection,
      relatedLinks.dashboard,
      relatedLinks.calculationMethod,
    ],
    relatedIntro: {
      title: 'Choisir la bonne méthode de suivi',
      body: 'Passez de la vue d’ensemble à la saisie manuelle, à la confidentialité, au tableau de bord ou aux calculs selon ce que vous voulez vérifier ensuite.',
    },
    secondaryAction: {
      href: APP_ROUTES.demo,
      label: 'Explorer la démo',
    },
    title: 'Suivi de patrimoine : application et tableau de bord',
  },
  manualWealthTracking: {
    canonicalPath: APP_ROUTES.manualWealthTracking,
    description:
      'Méthode de suivi de patrimoine manuel : saisie initiale, mises à jour, corrections, imports CSV facultatifs et limites concrètes.',
    faq: [
      {
        answer:
          'Il faut créer les comptes, ajouter les supports ou soldes suivis, puis renseigner les opérations et valorisations correspondant au niveau de détail souhaité.',
        question: 'Quelles informations saisir au départ ?',
      },
      {
        answer:
          'Oui. Les CSV servent à accélérer certaines saisies, mais le suivi reste volontaire : vous choisissez le fichier, prévisualisez les lignes et appliquez les données.',
        question: 'Un suivi manuel peut-il utiliser des CSV ?',
      },
      {
        answer:
          'Elle convient moins si vous voulez une synchronisation automatique en temps réel ou si vous ne souhaitez jamais maintenir vos données vous-même.',
        question: 'À qui cette méthode ne convient-elle pas ?',
      },
    ],
    faqIntro: {
      title: 'Questions avant de commencer.',
    },
    hero: {
      eyebrow: 'Méthode manuelle',
      subtitle:
        'Le suivi manuel consiste à choisir les données que vous ajoutez, à corriger l’historique quand c’est nécessaire et à utiliser les CSV uniquement lorsqu’ils apportent un gain de temps.',
      title: 'Suivre son patrimoine manuellement, sans automatisation bancaire',
    },
    highlights: [
      'Saisie initiale puis mises à jour périodiques',
      'Corrections possibles après coup',
      'Imports CSV facultatifs pour accélérer certains volumes',
    ],
    keywords: [
      'suivi patrimoine manuel',
      'suivi patrimonial manuel',
      'saisie patrimoine',
    ],
    layout: 'process',
    primarySections: [
      {
        body: 'Commencez par les enveloppes qui comptent vraiment dans votre patrimoine financier. Ajoutez ensuite les positions, supports ou soldes que vous voulez suivre, sans chercher à reconstruire dix ans d’historique dès le premier jour.',
        items: [
          'créer les comptes et enveloppes',
          'ajouter les positions ou soldes de départ',
          'enregistrer les opérations importantes',
          'mettre à jour les valorisations à intervalle régulier',
        ],
        label: 'Procédure',
        title: 'Une méthode simple en quatre étapes',
      },
      {
        body: 'Au départ, saisissez les comptes, les supports suivis, les quantités ou montants, puis les valorisations qui donnent une base de lecture. Les opérations historiques peuvent être ajoutées progressivement si elles améliorent vraiment l’analyse.',
        label: 'Démarrage',
        title: 'Ce qu’il faut saisir au départ',
      },
      {
        body: 'À chaque revue, vérifiez les mouvements du mois, ajoutez les valorisations récentes et corrigez les écarts visibles. Une fréquence mensuelle suffit souvent pour piloter, sauf si vous voulez un historique beaucoup plus fin.',
        label: 'Mises à jour',
        title: 'Entretenir le suivi sans tout ressaisir',
      },
      {
        body: 'Les corrections rétroactives servent à nettoyer une erreur de saisie, un support mal associé ou une valorisation manquante. Les CSV accélèrent les volumes plus importants, mais ils ne remplacent pas la vérification des lignes prêtes, en erreur ou à associer.',
        label: 'Corrections',
        title:
          'Corriger l’historique et utiliser les CSV quand ils font gagner du temps',
      },
      {
        body: 'Pour quelques comptes, une mise à jour peut prendre quelques minutes. Avec plusieurs enveloppes, positions et opérations, le temps dépend surtout du niveau de détail retenu et de la qualité des relevés disponibles.',
        label: 'Temps',
        title: 'Un effort proportionnel au nombre de comptes suivis',
      },
      {
        body: 'Cette approche est adaptée si vous privilégiez le contrôle et la confidentialité. Elle est moins adaptée si vous attendez un agrégateur automatique ou une photographie quotidienne sans saisie.',
        label: 'Limites',
        title: 'Une méthode contrôlée, mais pas automatique',
      },
    ],
    sectionIntro: {
      eyebrow: 'Procédure',
      title: 'Une méthode concrète pour garder la main',
      body: 'Le suivi manuel fonctionne quand la routine est simple : créer une base propre, mettre à jour les données qui comptent et corriger sans perdre la structure.',
    },
    relatedLinks: [
      relatedLinks.portfolioCsvImport,
      relatedLinks.noBankConnection,
      relatedLinks.excelAlternative,
      relatedLinks.wealthTracking,
    ],
    relatedIntro: {
      title: 'Structurer un suivi manuel fiable',
      body: 'Comparez la saisie, les imports CSV, l’absence de connexion bancaire et le passage depuis un tableur avant de choisir votre routine.',
    },
    secondaryAction: {
      href: APP_ROUTES.portfolioCsvImport,
      label: 'Voir les imports CSV',
    },
    title: 'Suivi patrimoine manuel : méthode, CSV et limites',
  },
  noBankConnectionWealthTracking: {
    canonicalPath: APP_ROUTES.noBankConnectionWealthTracking,
    description:
      'Patriviz permet un suivi de patrimoine sans connexion bancaire, sans accès courtier ou assureur, avec saisie et imports choisis par l’utilisateur.',
    faq: [
      {
        answer:
          'Non. Patriviz ne demande pas vos identifiants bancaires, ne se connecte pas aux courtiers et ne récupère pas automatiquement les contrats d’assurance-vie.',
        question: 'Patriviz connecte-t-il mes comptes financiers ?',
      },
      {
        answer:
          'Vous mettez à jour les comptes par saisie manuelle ou en important un CSV Patriviz lorsque c’est pertinent.',
        question: 'Comment les données sont-elles mises à jour ?',
      },
      {
        answer:
          'Non. L’absence de connexion réduit certains accès externes, mais ne supprime pas tous les risques liés au stockage ou à la qualité des données saisies.',
        question: 'Est-ce que cela supprime tous les risques ?',
      },
    ],
    faqIntro: {
      title: 'Ce que vous gagnez et ce que vous devez gérer vous-même.',
    },
    hero: {
      eyebrow: 'Sans agrégation',
      subtitle:
        'Patriviz ne synchronise pas vos banques, courtiers ou assureurs. Les données viennent des informations que vous saisissez ou des fichiers CSV que vous choisissez d’utiliser.',
      title: 'Suivre son patrimoine sans connecter ses comptes',
    },
    highlights: [
      'Aucun identifiant bancaire demandé',
      'Aucune récupération automatique des comptes',
      'Mises à jour réalisées par l’utilisateur',
    ],
    keywords: [
      'application patrimoine sans connexion bancaire',
      'suivi sans agrégation bancaire',
      'patrimoine sans connexion bancaire',
    ],
    layout: 'process',
    primarySections: [
      {
        body: 'Une application sans connexion bancaire ne lit pas directement vos espaces financiers. Vous renseignez les comptes, supports, opérations ou valorisations que vous souhaitez suivre.',
        label: 'Principe',
        title: 'Ce que signifie l’absence de connexion',
      },
      {
        body: 'L’avantage principal est le contrôle du périmètre : aucune donnée n’entre dans Patriviz sans action de votre part. La contrepartie est simple : le suivi doit être entretenu.',
        label: 'Compromis',
        title: 'Moins d’automatisation, plus de contrôle',
      },
      {
        body: 'Les imports CSV ne sont pas une synchronisation. Ils accélèrent une mise à jour lorsque vous disposez d’un fichier compatible avec les modèles Patriviz.',
        label: 'CSV',
        title: 'Des imports choisis, pas une connexion permanente',
      },
    ],
    sectionIntro: {
      eyebrow: 'Fonctionnement',
      title: 'Ce qui entre dans Patriviz dépend de vous',
      body: 'Sans connexion bancaire, le parcours repose sur une action volontaire : saisie, import choisi, prévisualisation puis lecture consolidée.',
    },
    relatedLinks: [
      relatedLinks.manualTracking,
      relatedLinks.portfolioCsvImport,
      relatedLinks.excelAlternative,
      relatedLinks.wealthTracking,
    ],
    relatedIntro: {
      title: 'Suivre sans synchronisation automatique',
      body: 'Approfondissez la saisie manuelle, les imports CSV et la comparaison avec Excel pour mesurer l’effort réel à prévoir.',
    },
    secondaryAction: {
      href: APP_ROUTES.manualWealthTracking,
      label: 'Voir la méthode manuelle',
    },
    title: 'Application patrimoine sans connexion bancaire',
  },
  excelAlternativeWealthTracking: {
    canonicalPath: APP_ROUTES.excelAlternativeWealthTracking,
    description:
      'Comparatif entre Excel, Google Sheets et Patriviz pour suivre plusieurs comptes, opérations, valorisations, graphiques et historiques patrimoniaux.',
    faq: [
      {
        answer:
          'Oui. Un tableur suffit souvent pour un petit nombre de comptes et quelques lignes mises à jour ponctuellement.',
        question: 'Excel peut-il suffire pour suivre son patrimoine ?',
      },
      {
        answer:
          'Quand les comptes, supports, opérations, valorisations et graphiques se multiplient, la maintenance des formules devient le principal coût caché.',
        question: 'Quand un outil dédié devient-il pertinent ?',
      },
      {
        answer:
          'Oui. Certains utilisateurs gardent un fichier pour des analyses personnelles tout en utilisant Patriviz comme tableau de bord structuré.',
        question: 'Peut-on conserver un tableur à côté ?',
      },
    ],
    faqIntro: {
      title: 'Choisir le bon outil.',
    },
    hero: {
      eyebrow: 'Comparatif',
      subtitle:
        'Excel et Google Sheets restent souples. Patriviz devient pertinent quand vous voulez moins maintenir les formules et plus lire vos comptes, mouvements, valorisations et graphiques.',
      title: 'Une alternative à Excel pour structurer votre suivi patrimonial',
    },
    highlights: [
      'Excel reste plus flexible',
      'Patriviz réduit la maintenance',
      'Une migration progressive est possible',
    ],
    keywords: [
      'alternative Excel suivi patrimoine',
      'Google Sheets patrimoine',
      'tableau suivi patrimoine',
      'tableau Excel de suivi de patrimoine',
      'fichier Excel de patrimoine',
    ],
    layout: 'comparison',
    primarySections: [
      {
        body: 'Un tableau Excel de suivi de patrimoine est excellent pour démarrer, tester ses propres colonnes ou faire des calculs très personnalisés. Il devient plus fragile quand plusieurs enveloppes, historiques et graphiques doivent rester cohérents dans un même fichier Excel de patrimoine.',
        label: 'Excel',
        title: 'Souple au départ, plus exigeant avec le volume',
      },
      {
        body: 'Patriviz impose une structure patrimoniale : comptes, supports, opérations, valorisations et indicateurs. Vous perdez une partie de la liberté brute, mais vous gagnez une lecture plus stable.',
        label: 'Patriviz',
        title: 'Une structure pensée pour le suivi financier personnel',
      },
      {
        body: 'La migration peut commencer par les comptes principaux, puis les supports et valorisations récentes. L’objectif n’est pas de tout reprendre immédiatement, mais de créer une base facile à relire.',
        items: [
          'reprendre les enveloppes principales',
          'ajouter les positions et soldes actuels',
          'importer ou saisir seulement l’historique qui améliore la lecture',
          'conserver le tableur pour les analyses très personnalisées',
        ],
        label: 'Migration',
        title: 'Passer d’un tableur à un suivi structuré',
      },
      {
        body: 'Excel reste le meilleur choix si vous voulez un modèle entièrement libre, des simulations très personnelles ou un fichier gratuit sans inscription. Patriviz vise plutôt la lecture récurrente d’un patrimoine déjà structuré.',
        label: 'Limites',
        title: 'Ce que Patriviz ne remplace pas',
      },
    ],
    sectionIntro: {
      eyebrow: 'Comparatif',
      title: 'Quand un tableur devient difficile à maintenir',
      body: 'La question n’est pas de remplacer Excel dans tous les cas, mais de savoir quand la maintenance des formules et graphiques prend plus de place que la lecture du patrimoine.',
    },
    relatedLinks: [
      relatedLinks.manualTracking,
      relatedLinks.portfolioCsvImport,
      relatedLinks.dashboard,
      relatedLinks.wealthTracking,
    ],
    relatedIntro: {
      title: 'Choisir entre tableur, saisie et tableau de bord',
      body: 'Comparez Excel, les imports CSV, la saisie manuelle et la vue consolidée pour garder un suivi lisible dans la durée.',
    },
    secondaryAction: {
      href: APP_ROUTES.demo,
      label: 'Voir la démo',
    },
    title: 'Alternative Excel pour suivre son patrimoine',
  },
  wealthDashboard: {
    canonicalPath: APP_ROUTES.wealthDashboard,
    description:
      'Présentation du tableau de bord Patriviz : KPI, patrimoine brut, valeur après fiscalité estimée, liquidités, évolution, activité et allocations.',
    faq: [
      {
        answer:
          'Il sert à lire rapidement la valeur totale, les liquidités, les plus-values latentes, l’évolution, les mouvements et la répartition des comptes suivis.',
        question: 'À quoi sert un tableau de bord patrimoine ?',
      },
      {
        answer:
          'La vue globale consolide les comptes. Les détails de compte servent à comprendre les positions, opérations et valorisations propres à une enveloppe.',
        question: 'Quelle différence avec le détail d’un compte ?',
      },
      {
        answer:
          'Non. Les indicateurs dépendent des informations saisies ou importées. Une valorisation absente ou ancienne limite la lecture.',
        question: 'Les indicateurs sont-ils toujours complets ?',
      },
    ],
    faqIntro: {
      title: 'Lire les indicateurs sans tirer de mauvaise conclusion.',
    },
    hero: {
      eyebrow: 'Dashboard',
      subtitle:
        'Le tableau de bord Patriviz rassemble les indicateurs nécessaires pour lire votre patrimoine sans ouvrir chaque compte séparément.',
      title: 'Un tableau de bord pour lire votre patrimoine',
    },
    highlights: [
      'Patrimoine brut et valeur après fiscalité estimée',
      'Liquidités, évolution, activité et performance annuelle',
      'Répartition par compte, catégorie et type d’actif',
    ],
    keywords: [
      'tableau de bord patrimoine',
      'dashboard patrimoine',
      'suivi patrimoine graphique',
    ],
    layout: 'pillar',
    primarySections: [
      {
        body: 'Les KPI donnent une première lecture : valeur totale, estimation après fiscalité lorsque possible, plus-values latentes et liquidités issues du suivi des opérations. Une valeur brute en hausse ne signifie pas forcément que les investissements ont performé : la hausse peut aussi venir de nouveaux versements.',
        label: 'KPI',
        title: 'Les indicateurs à lire en premier',
      },
      {
        body: 'Les graphiques montrent l’évolution de la valeur, le capital investi, les plus-values latentes et la performance annuelle lorsque les données historiques sont suffisantes. Une plus-value latente positive ne correspond pas au résultat déjà réalisé sur des positions vendues.',
        label: 'Historique',
        title: 'Comprendre l’évolution, pas seulement le solde',
      },
      {
        body: 'Les allocations montrent la place de chaque compte, catégorie ou actif. Une allocation de 40 % en actions indique une répartition, pas une recommandation. Elle aide surtout à repérer une concentration ou un déséquilibre par rapport à votre propre lecture.',
        label: 'Allocation',
        title: 'Lire la composition du patrimoine',
      },
      {
        body: 'Le détail d’un compte sert à expliquer une enveloppe précise : positions, liquidités suivies, opérations et valorisations. Le tableau de bord global sert à vérifier l’effet de cette enveloppe sur l’ensemble.',
        label: 'Global',
        title: 'Passer de la vue globale au détail du compte',
      },
    ],
    sectionIntro: {
      eyebrow: 'Lecture',
      title: 'Les informations essentielles au même endroit',
      body: 'Un tableau de bord patrimonial doit aider à lire les variations, pas seulement afficher des montants isolés.',
    },
    relatedLinks: [
      relatedLinks.wealthTracking,
      relatedLinks.stockPortfolioTracking,
      relatedLinks.calculationMethod,
      relatedLinks.performanceCalculator,
      relatedLinks.modifiedDietzCalculator,
      relatedLinks.xirrCalculator,
      relatedLinks.twrCalculator,
      relatedLinks.capitalGainsTracking,
      relatedLinks.peaTracking,
    ],
    relatedIntro: {
      title: 'Relier les KPI aux comptes et aux calculs',
      body: 'Passez du tableau de bord aux méthodes de suivi, aux plus-values et aux comptes comme le PEA pour comprendre l’origine des chiffres.',
    },
    secondaryAction: {
      href: APP_ROUTES.demo,
      label: 'Explorer la démo',
    },
    title: 'Tableau de bord patrimoine : KPI, évolution et allocation',
  },
  stockPortfolioTracking: {
    canonicalPath: APP_ROUTES.stockPortfolioTracking,
    description:
      'Suivre un portefeuille boursier composé d’actions et d’ETF avec PEA, CTO, positions, liquidités, opérations, dividendes, plus-values, performance et CSV.',
    faq: [
      {
        answer:
          'Un portefeuille boursier regroupe les positions cotées que vous suivez : actions, ETF, fonds ou supports assimilés, souvent répartis entre un PEA et un CTO.',
        question: 'Qu’est-ce qu’un portefeuille boursier dans Patriviz ?',
      },
      {
        answer:
          'Oui. Patriviz permet de suivre un PEA et un CTO séparément, puis de lire leur poids dans la vue consolidée du patrimoine.',
        question: 'Peut-on suivre PEA et CTO ensemble ?',
      },
      {
        answer:
          'Les imports CSV peuvent accélérer la saisie de supports, opérations et valorisations, mais ils restent des imports volontaires avec prévisualisation.',
        question: 'Le CSV remplace-t-il une connexion courtier ?',
      },
    ],
    faqIntro: {
      title: 'Portefeuille, comptes et indicateurs.',
    },
    hero: {
      eyebrow: 'Portefeuille boursier',
      subtitle:
        'Patriviz aide à suivre un portefeuille boursier composé d’actions et d’ETF, qu’il soit réparti entre PEA et CTO, avec positions, liquidités, opérations, valorisations et indicateurs séparés.',
      title: 'Suivre un portefeuille boursier composé d’actions et d’ETF',
    },
    highlights: [
      'Actions, ETF, fonds et liquidités suivies',
      'PEA et CTO lus séparément puis consolidés',
      'Achats, ventes, dividendes, frais, plus-values et performance',
    ],
    keywords: [
      'suivi portefeuille bourse',
      'application suivi portefeuille',
      'tracker portefeuille',
      'suivi portefeuille actions',
      'suivi portefeuille ETF',
      'portefeuille boursier',
      'suivi actions ETF',
      'application portefeuille PEA CTO',
    ],
    layout: 'pillar',
    primarySections: [
      {
        body: 'Le patrimoine global additionne plusieurs enveloppes : assurance-vie, livrets, PEA, CTO ou autres comptes. Le portefeuille boursier se concentre sur les positions de marché, leurs liquidités suivies, leurs opérations et leur contribution au patrimoine total.',
        label: 'Périmètre',
        title:
          'Portefeuille boursier et patrimoine global ne répondent pas à la même question',
      },
      {
        body: 'Un même investisseur peut avoir un PEA pour des ETF éligibles, un CTO pour des actions internationales et une position de type Liquidités pour suivre le solde disponible. Patriviz garde ces enveloppes séparées tout en affichant leur poids consolidé.',
        items: [
          'PEA : ETF Monde, action européenne, liquidités suivies',
          'CTO : actions US, ETF Europe, dividendes et frais',
          'vue globale : allocation actions, ETF, liquidités et autres actifs',
        ],
        label: 'Comptes',
        title: 'Suivre plusieurs PEA et CTO dans une même lecture',
      },
      {
        body: 'Les positions d’actions, ETF ou fonds sont suivies avec leurs opérations et valorisations. Les liquidités peuvent être ajoutées comme position de type Liquidités si vous voulez les suivre.',
        label: 'Positions',
        title: 'Positions détenues, liquidités et valorisations',
      },
      {
        body: 'Les achats, ventes, dividendes, frais, apports et retraits donnent le contexte nécessaire pour lire les variations. Sans ces mouvements, une hausse de valeur peut être confondue avec une vraie performance.',
        label: 'Opérations',
        title: 'Achats, ventes, dividendes et frais expliquent les variations',
      },
      {
        body: 'La plus-value latente concerne les positions encore détenues. Le résultat réalisé concerne les ventes dont les données sont suffisantes. La performance annuelle utilise Modified Dietz lorsque les valeurs de début, de fin et les mouvements de la période permettent le calcul.',
        label: 'Indicateurs',
        title: 'Plus-values, résultat réalisé et performance restent séparés',
      },
      {
        body: 'Les modèles CSV Patriviz peuvent accélérer la saisie de supports, opérations et valorisations. Les lignes passent par une prévisualisation avec statuts avant application, ce qui évite de transformer le CSV en synchronisation opaque.',
        label: 'CSV',
        title: 'Importer sans connecter le courtier',
      },
      {
        body: 'Commencez par créer les enveloppes PEA et CTO, ajoutez les positions détenues, ajoutez les liquidités suivies si nécessaire, renseignez les opérations importantes, mettez à jour les valorisations, puis relisez le portefeuille dans le tableau de bord global.',
        items: [
          'créer PEA, CTO ou autres comptes boursiers',
          'ajouter actions, ETF, fonds et liquidités suivies',
          'renseigner achats, ventes, dividendes et frais',
          'suivre plus-values, résultat réalisé, performance et allocation',
        ],
        label: 'Procédure',
        title: 'Comment suivre un portefeuille boursier étape par étape',
      },
    ],
    sectionIntro: {
      eyebrow: 'Actions et ETF',
      title: 'Suivre un portefeuille boursier sans mélanger les enveloppes',
      body: 'PEA, CTO, actions, ETF, liquidités, plus-values et CSV restent séparés pour garder une lecture claire du portefeuille.',
    },
    relatedLinks: [
      relatedLinks.peaTracking,
      relatedLinks.ctoTracking,
      relatedLinks.assuranceVieTracking,
      relatedLinks.capitalGainsTracking,
      relatedLinks.portfolioCsvImport,
      relatedLinks.dashboard,
      relatedLinks.calculationMethod,
      relatedLinks.performanceCalculator,
    ],
    relatedIntro: {
      title: 'Passer du portefeuille aux enveloppes',
      body: 'Ouvrez les pages PEA, CTO, plus-values, CSV et tableau de bord pour lire chaque partie du portefeuille avec le bon niveau de détail.',
    },
    secondaryAction: {
      href: APP_ROUTES.portfolioCsvImport,
      label: 'Voir les imports CSV',
    },
    title: 'Suivi portefeuille bourse : actions, ETF, PEA et CTO',
  },
  peaTracking: {
    canonicalPath: APP_ROUTES.peaTracking,
    description:
      'Suivre un PEA dans Patriviz avec positions, valorisations, opérations, liquidités suivies, plus-values latentes, résultat réalisé et performance.',
    editorial: {
      lastReviewed: '2026-09-02',
    },
    faq: [
      {
        answer:
          'Vous créez une enveloppe PEA, ajoutez les positions suivies, puis renseignez opérations et valorisations selon le niveau d’historique souhaité.',
        question: 'Comment suivre un PEA dans Patriviz ?',
      },
      {
        answer:
          'Patriviz peut afficher une plus-value latente sur positions valorisées, un résultat réalisé sur ventes lorsque le coût est calculable, et une performance annuelle distincte.',
        question: 'Quelles plus-values peut-on lire ?',
      },
      {
        answer:
          'Non. Les estimations Patriviz ne remplacent pas les documents du courtier ni une analyse fiscale personnalisée.',
        question: 'Est-ce un calcul fiscal officiel du PEA ?',
      },
    ],
    faqIntro: {
      title: 'Plus-values, fiscalité et limites.',
    },
    hero: {
      eyebrow: 'PEA',
      subtitle:
        'Patriviz aide à suivre les positions, opérations, valorisations et liquidités renseignées pour replacer le PEA dans votre patrimoine global.',
      title: 'Suivre son PEA dans son patrimoine global',
    },
    highlights: [
      'Positions et valorisations historisées',
      'Liquidités suivies comme support de type liquidités si vous les ajoutez',
      'Plus-value latente, résultat réalisé et performance distingués',
    ],
    keywords: [
      'suivi PEA',
      'tableau suivi PEA',
      'portefeuille PEA',
      'positions PEA',
      'valorisation PEA',
      'performance PEA',
      'application PEA',
    ],
    layout: 'process',
    primarySections: [
      {
        body: 'Service-Public présente le PEA comme un produit d’épargne réglementé permettant d’investir dans un portefeuille de titres et de placements éligibles. Dans Patriviz, le PEA est suivi comme une enveloppe de positions : les actions, ETF ou autres supports sont ajoutés avec les opérations et valorisations que vous renseignez.',
        label: 'Enveloppe',
        sources: [
          {
            href: 'https://www.service-public.fr/particuliers/vosdroits/F2385',
            label: 'Service-Public — Plan d’épargne en actions (PEA)',
          },
        ],
        title: 'Un suivi centré sur les positions détenues',
      },
      {
        body: 'Les liquidités peuvent être suivies comme une position de type Liquidités lorsque vous choisissez de les ajouter.',
        label: 'Liquidités',
        title: 'Respecter le modèle réel des espèces',
      },
      {
        body: 'En l’absence de retrait, les gains réinvestis dans le PEA ne sont pas imposés. La fiscalité et les conséquences pour le plan dépendent ensuite des retraits, selon qu’ils interviennent avant ou après cinq ans, comme l’indique Service-Public. La vue PEA agit comme un tableau de suivi du PEA : elle regroupe portefeuille PEA, liquidités et valorisations. Patriviz peut estimer la plus-value latente, le résultat réalisé et la performance annuelle à partir des opérations, valorisations et mouvements que vous renseignez. La plus-value latente compare la valorisation du PEA au coût d’achat reconstitué à partir des opérations. Le résultat réalisé porte sur les ventes dont les données sont suffisantes. La performance annuelle neutralise les flux avec Modified Dietz quand les données le permettent. Ces estimations ne remplacent pas les documents du courtier, votre déclaration fiscale ni un conseil professionnel personnalisé.',
        label: 'Indicateurs',
        sources: [
          {
            href: 'https://www.service-public.fr/particuliers/vosdroits/F22449',
            label: 'Service-Public — Plus-values de valeurs mobilières',
          },
        ],
        title: 'Ne pas confondre plus-value, résultat et performance',
      },
      {
        body: 'Par exemple, un PEA peut contenir un ETF Monde, une action européenne et une position de type Liquidités. Patriviz permet de suivre la valeur de chaque ligne, les opérations ajoutées et la place du PEA dans le patrimoine global.',
        label: 'Cas concret',
        title: 'Lire un PEA composé de plusieurs lignes',
      },
      {
        body: 'Créez l’enveloppe PEA, ajoutez les positions détenues, ajoutez les liquidités si vous les suivez, enregistrez les opérations importantes, mettez à jour les valorisations, puis relisez le PEA dans la vue globale.',
        items: [
          'créer l’enveloppe PEA',
          'ajouter les positions détenues',
          'ajouter les liquidités suivies si nécessaire',
          'mettre à jour les valorisations et lire les indicateurs',
        ],
        label: 'Procédure',
        title: 'Comment suivre un PEA dans Patriviz',
      },
    ],
    sectionIntro: {
      eyebrow: 'PEA',
      title: 'Positions, liquidités suivies et indicateurs séparés',
      body: 'La page PEA explique comment lire l’enveloppe sans mélanger valorisation, plus-value latente, résultat réalisé et performance.',
    },
    relatedLinks: [
      relatedLinks.stockPortfolioTracking,
      relatedLinks.capitalGainsTracking,
      relatedLinks.calculationMethod,
      relatedLinks.dashboard,
      relatedLinks.portfolioCsvImport,
    ],
    relatedIntro: {
      title: 'Lire le PEA avec les bons indicateurs',
      body: 'Vérifiez les plus-values, la méthode de calcul, le tableau de bord et les imports CSV pour relier positions, valorisations et performance.',
    },
    secondaryAction: {
      href: APP_ROUTES.capitalGainsTracking,
      label: 'Comprendre les plus-values',
    },
    title: 'Suivi PEA : positions, valorisations et plus-values',
  },
  assuranceVieTracking: {
    canonicalPath: APP_ROUTES.assuranceVieTracking,
    description:
      'Suivre plusieurs contrats d’assurance-vie avec supports, fonds euros, unités de compte, arbitrages supportés, valorisations et consolidation.',
    editorial: {
      lastReviewed: '2026-09-02',
    },
    faq: [
      {
        answer:
          'Oui. Chaque contrat peut être créé comme un compte distinct afin de lire son évolution et son poids dans le patrimoine global.',
        question: 'Peut-on suivre plusieurs assurances-vie ?',
      },
      {
        answer:
          'Oui, lorsque vous ajoutez ces supports : Patriviz distingue notamment les fonds euros et les supports en unités de compte dans les types disponibles.',
        question: 'Les fonds euros et unités de compte sont-ils suivis ?',
      },
      {
        answer:
          'Non. Les estimations restent indicatives et dépendent des données de contrat, supports, historique et fiscalité renseignées.',
        question: 'Les estimations fiscales sont-elles officielles ?',
      },
    ],
    faqIntro: {
      title: 'Contrats, supports et estimations.',
    },
    hero: {
      eyebrow: 'Assurance-vie',
      subtitle:
        'Ajoutez vos contrats, supports et valorisations pour lire chaque assurance-vie séparément, sans connecter vos espaces assureurs.',
      title: 'Suivre plusieurs assurances-vie dans une vue globale',
    },
    highlights: [
      'Contrats séparés, vue globale conservée',
      'Fonds euros et unités de compte lorsque vous les ajoutez',
      'Arbitrages disponibles sur les enveloppes qui les supportent',
    ],
    keywords: [
      'suivi assurance-vie',
      'suivre plusieurs assurances-vie',
      'tableau assurance-vie',
      'tableau suivi assurances-vie',
      'fonds euros',
      'unités de compte',
      'valorisation assurance-vie',
    ],
    layout: 'process',
    primarySections: [
      {
        body: 'Chaque contrat est suivi séparément dans Patriviz afin de comparer son évolution dans un tableau de suivi des assurances-vie et de lire sa contribution au patrimoine global.',
        label: 'Contrats',
        title: 'Séparer les contrats sans disperser la lecture',
      },
      {
        body: 'Service-Public explique que l’épargne d’un contrat d’assurance-vie peut être investie dans un fonds en euros ou des supports en unités de compte. Dans Patriviz, les supports sont suivis en montants : vous pouvez ajouter des fonds euros, des unités de compte ou d’autres supports disponibles, puis renseigner leurs valorisations périodiques.',
        label: 'Supports',
        sources: [
          {
            href: 'https://www.service-public.fr/particuliers/vosdroits/F35395',
            label: 'Service-Public — Assurance-vie',
          },
        ],
        title: 'Valoriser les supports du contrat',
      },
      {
        body: 'economie.gouv.fr indique que, lors d’un rachat partiel ou total, seuls les gains sont imposables et que la fiscalité dépend notamment de la date des versements et de la durée du contrat. Dans Patriviz, la fiscalité affichée reste une estimation fondée sur les données de contrat, de rachat et d’historique que vous fournissez ; elle ne remplace ni le calcul de l’assureur ni un conseil professionnel personnalisé.',
        label: 'Fiscalité',
        sources: [
          {
            href: 'https://www.economie.gouv.fr/particuliers/gerer-mon-argent/gerer-mon-budget-et-mon-epargne/quelle-est-la-fiscalite-de-lassurance-vie',
            label: 'economie.gouv.fr — Fiscalité de l’assurance-vie',
          },
        ],
        title: 'Distinguer valeur, rachat et fiscalité estimée',
      },
      {
        body: 'Patriviz ne se connecte pas à l’assureur. Les données viennent de vos saisies et des fichiers que vous choisissez d’utiliser.',
        label: 'Manuel',
        title: 'Un suivi sans accès à l’espace assureur',
      },
      {
        body: 'Vous pouvez suivre deux ou trois contrats avec des fonds euros, des unités de compte et des valorisations périodiques. Chaque contrat reste lisible séparément, puis contribue à la consolidation globale.',
        label: 'Cas concret',
        title: 'Comparer plusieurs contrats sans perdre la vue globale',
      },
      {
        body: 'Créez un compte par contrat, ajoutez les supports suivis, distinguez fonds euros et unités de compte quand c’est utile, renseignez les valorisations périodiques, puis comparez les contrats dans le tableau assurance-vie global.',
        items: [
          'créer un compte pour chaque contrat',
          'ajouter fonds euros, unités de compte ou autres supports',
          'renseigner les valorisations périodiques',
          'conserver une lecture par contrat et une consolidation globale',
        ],
        label: 'Procédure',
        title: 'Comment suivre plusieurs contrats d’assurance-vie',
      },
    ],
    sectionIntro: {
      eyebrow: 'Contrats',
      title: 'Lire plusieurs assurances-vie sans les fusionner',
      body: 'Chaque contrat garde son identité, ses supports et ses valorisations, tout en contribuant à la vue patrimoniale globale.',
    },
    relatedLinks: [
      relatedLinks.dashboard,
      relatedLinks.manualTracking,
      relatedLinks.noBankConnection,
      relatedLinks.calculationMethod,
    ],
    relatedIntro: {
      title: 'Replacer les contrats dans la vue globale',
      body: 'Passez des assurances-vie au tableau de bord, à la saisie manuelle et aux calculs pour comprendre leur poids dans le patrimoine.',
    },
    secondaryAction: {
      href: APP_ROUTES.demo,
      label: 'Voir la vue globale',
    },
    title: 'Suivi assurance-vie : contrats, supports et valorisations',
  },
  ctoTracking: {
    canonicalPath: APP_ROUTES.ctoTracking,
    description:
      'Suivre un CTO ou compte-titres dans Patriviz avec portefeuille boursier, positions, liquidités, opérations de bourse, résultat des ventes et consolidation.',
    editorial: {
      lastReviewed: '2026-09-02',
    },
    faq: [
      {
        answer:
          'Vous créez une enveloppe CTO, ajoutez les positions suivies et renseignez les opérations et valorisations nécessaires à votre historique.',
        question: 'Comment suivre un CTO dans Patriviz ?',
      },
      {
        answer:
          'Le CTO n’a pas le même cadre qu’un PEA. Dans Patriviz, la différence éditoriale porte surtout sur l’enveloppe, les positions suivies et sa place dans la consolidation.',
        question: 'En quoi le CTO diffère-t-il du PEA ici ?',
      },
      {
        answer:
          'Les liquidités peuvent être suivies comme position de type Liquidités si vous choisissez de les ajouter, selon le même modèle que les autres positions.',
        question: 'Comment suivre les liquidités du CTO ?',
      },
    ],
    faqIntro: {
      title: 'Positions, opérations et liquidités.',
    },
    hero: {
      eyebrow: 'CTO',
      subtitle:
        'Patriviz permet de suivre un compte-titres ordinaire, ou CTO, avec ses positions, ses liquidités, ses opérations de bourse et ses valorisations. Le CTO reste suivi séparément, puis intégré à la vue globale du patrimoine, sans connexion au courtier.',
      title: 'Suivre un CTO dans son patrimoine global',
    },
    highlights: [
      'Positions et valorisations organisées',
      'Liquidités suivies comme position si vous les ajoutez',
      'Lecture consolidée avec PEA, assurance-vie et autres comptes',
    ],
    keywords: [
      'suivi CTO',
      'suivi compte titres',
      'compte-titres ordinaire',
      'portefeuille boursier',
      'opérations de bourse',
      'positions et liquidités',
      'résultat des ventes',
      'tableau CTO',
      'tableau suivi CTO',
    ],
    layout: 'process',
    primarySections: [
      {
        body: 'L’AMF explique qu’un compte-titres sert à détenir des titres et fonctionne avec un compte espèces associé pour les achats, les ventes et les revenus. Dans Patriviz, le tableau de suivi CTO organise les positions et opérations de votre portefeuille boursier, puis les replace dans le patrimoine global ; les liquidités n’y sont suivies que si vous les ajoutez comme position, selon le modèle Patriviz.',
        label: 'Enveloppe',
        sources: [
          {
            href: 'https://www.amf-france.org/fr/espace-epargnants/comprendre-les-produits-financiers/supports-dinvestissement/compte-titres',
            label: 'AMF — Compte-titres',
          },
        ],
        title: 'Un compte-titres à lire séparément puis globalement',
      },
      {
        body: 'Les positions peuvent être des actions, ETF, fonds ou autres supports disponibles. Les valorisations datées permettent de suivre leur évolution dans le temps.',
        label: 'Positions',
        title: 'Structurer les lignes suivies',
      },
      {
        body: 'Les liquidités sont représentées selon le modèle Patriviz : si vous voulez les suivre, vous pouvez les ajouter comme position de type Liquidités.',
        label: 'Liquidités',
        title: 'Ne pas confondre liquidités et compte séparé',
      },
      {
        body: 'Un CTO peut contenir plusieurs actions, un ETF et une position de type Liquidités. Les achats, ventes, dividendes et frais donnent le contexte nécessaire pour lire les positions et leur contribution à la vue globale.',
        label: 'Cas concret',
        title: 'Suivre plusieurs lignes et leurs opérations',
      },
      {
        body: 'L’administration fiscale présente les règles officielles relatives aux cessions mobilières sur impots.gouv.fr. Elle définit la plus ou moins-value comme la différence entre le prix de cession net et le prix d’acquisition ou de souscription, les deux bases étant déterminées selon les règles officielles applicables. Quand les informations sont suffisantes, Patriviz peut estimer un résultat réalisé distinct des gains encore latents à partir des données que vous fournissez ; ce calcul patrimonial ne reproduit pas et ne remplace pas votre déclaration fiscale ni un conseil fiscal professionnel.',
        label: 'Ventes',
        sources: [
          {
            href: 'https://www.impots.gouv.fr/particulier/les-cessions-mobilieres',
            label: 'impots.gouv.fr — Les cessions mobilières',
          },
        ],
        title: 'Ventes et résultat réalisé',
      },
      {
        body: 'Créez l’enveloppe compte-titres, ajoutez les actions, ETF ou autres supports suivis, renseignez les liquidités si vous les suivez, enregistrez achats, ventes, dividendes et frais, puis mettez à jour les valorisations.',
        items: [
          'créer l’enveloppe compte-titres',
          'ajouter actions, ETF ou autres supports suivis',
          'enregistrer achats, ventes, dividendes et frais',
          'relire positions, ventes avec données suffisantes et allocation globale',
        ],
        label: 'Procédure',
        title: 'Comment suivre un compte-titres étape par étape',
      },
    ],
    sectionIntro: {
      eyebrow: 'CTO',
      title: 'Une enveloppe distincte dans la consolidation',
      body: 'Le CTO se distingue par son cadre, ses positions, ses opérations et ses liquidités suivies, puis par son poids dans le patrimoine global.',
    },
    relatedLinks: [
      relatedLinks.stockPortfolioTracking,
      relatedLinks.peaTracking,
      relatedLinks.dashboard,
      relatedLinks.capitalGainsTracking,
      relatedLinks.calculationMethod,
    ],
    relatedIntro: {
      title: 'Comparer le CTO avec les autres enveloppes',
      body: 'Passez du compte-titres au PEA, aux plus-values et au tableau de bord pour comprendre ce que chaque vue apporte.',
    },
    secondaryAction: {
      href: APP_ROUTES.wealthDashboard,
      label: 'Voir le tableau de bord',
    },
    title: 'Suivi CTO : positions, opérations et patrimoine global',
  },
  portfolioCsvImport: {
    canonicalPath: APP_ROUTES.portfolioCsvImport,
    description:
      'Importer des CSV Patriviz pour supports, opérations et valorisations avec dépôt de fichier, collage, prévisualisation, validations et limites techniques.',
    faq: [
      {
        answer:
          'Vous pouvez déposer un fichier CSV ou coller le contenu dans la zone prévue, puis prévisualiser les lignes avant toute écriture.',
        question: 'Peut-on déposer un fichier ou coller le CSV ?',
      },
      {
        answer:
          'Les imports portefeuille utilisent des modèles Patriviz stricts pour supports, opérations et valorisations. Il ne s’agit pas d’une compatibilité annoncée avec un courtier précis.',
        question: 'Quels formats sont acceptés ?',
      },
      {
        answer:
          'Les lignes prêtes peuvent être appliquées. Les lignes en erreur, ignorées ou à associer ne sont pas appliquées tant qu’elles ne sont pas corrigées ou retraitées.',
        question: 'Que se passe-t-il si certaines lignes posent problème ?',
      },
    ],
    faqIntro: {
      title: 'Formats, limites et statuts.',
    },
    hero: {
      eyebrow: 'Import CSV',
      subtitle:
        'Les imports CSV Patriviz accélèrent la saisie de supports, opérations et valorisations, tout en conservant une étape de contrôle avant écriture.',
      title: 'Importer un CSV de portefeuille dans Patriviz',
    },
    highlights: [
      'Dépôt de fichier CSV ou collage manuel',
      'Prévisualisation avant application',
      'Modèles Patriviz stricts, pas de correspondance libre de colonnes',
    ],
    keywords: [
      'import CSV portefeuille',
      'CSV patrimoine',
      'import opérations portefeuille',
    ],
    layout: 'documentation',
    primarySections: [
      {
        body: 'Le parcours suit six étapes : choisir le modèle Patriviz, préparer les données, déposer le fichier ou coller le contenu, prévisualiser les lignes, corriger les erreurs ou supports à associer, puis appliquer les lignes prêtes.',
        items: [
          'choisir le modèle Patriviz adapté',
          'préparer les données dans le format attendu',
          'déposer le fichier ou coller le contenu',
          'prévisualiser les lignes avant toute écriture',
          'corriger les erreurs ou supports à associer',
          'appliquer les lignes prêtes',
        ],
        label: 'Procédure',
        title: 'Vue d’ensemble du flux CSV',
        ordered: true,
      },
      {
        body: 'Les modèles disponibles couvrent les supports, les opérations et les valorisations. Les en-têtes sont stricts et le séparateur attendu est le point-virgule.',
        items: [
          'supports : libellé, type, symbole, ISIN et informations complémentaires',
          'opérations : date, type, support, quantité, montant, frais, devise, identifiant externe',
          'valorisations : date, support, valeur et devise',
        ],
        label: 'Formats',
        title: 'Des modèles Patriviz, pas un import courtier universel',
      },
      {
        body: `${PORTFOLIO_IMPORT_LIMIT_HELP_TEXT} Patriviz vérifie notamment les identifiants disponibles et certaines caractéristiques essentielles des lignes déjà importées afin de limiter les doublons. Selon le type de donnée et les informations disponibles, une ligne peut être bloquée, ignorée ou demander une vérification.`,
        label: 'Contrôle',
        title: 'Limites techniques, résolutions et doublons',
      },
    ],
    sectionIntro: {
      eyebrow: 'Validation',
      title: 'Prévisualiser les lignes avant toute application',
      body: 'L’import CSV sert à accélérer la saisie, mais le contrôle reste visible : formats stricts, statuts de lignes, doublons et limites techniques.',
    },
    relatedLinks: [
      relatedLinks.manualTracking,
      relatedLinks.excelAlternative,
      relatedLinks.stockPortfolioTracking,
      relatedLinks.peaTracking,
      relatedLinks.ctoTracking,
    ],
    relatedIntro: {
      title: 'Préparer un import CSV fiable',
      body: 'Retrouvez la méthode de suivi manuel, les formats CSV et les comptes concernés avant d’appliquer vos lignes dans Patriviz.',
    },
    secondaryAction: {
      href: APP_ROUTES.manualWealthTracking,
      label: 'Voir le suivi manuel',
    },
    title: 'Import CSV portefeuille : formats Patriviz et validation',
  },
  capitalGainsTracking: {
    canonicalPath: APP_ROUTES.capitalGainsTracking,
    description:
      'Comprendre les plus-values dans Patriviz : valeur investie, valeur actuelle, plus-value latente, résultat réalisé, performance et fiscalité estimée.',
    editorial: {
      lastReviewed: '2026-09-02',
    },
    faq: [
      {
        answer:
          'La plus-value latente compare la valeur actuelle de positions valorisées au coût d’achat reconstitué à partir des opérations disponibles. Elle ne dit pas ce qui a déjà été vendu.',
        question: 'Qu’est-ce qu’une plus-value latente ?',
      },
      {
        answer:
          'Le résultat réalisé porte sur les ventes et arbitrages sortants dont les données sont suffisantes. Il peut être complet, partiel ou impossible à calculer selon les informations disponibles.',
        question: 'Qu’est-ce que le résultat réalisé ?',
      },
      {
        answer:
          'Non. La performance annuelle neutralise les flux avec Modified Dietz quand c’est possible. Elle répond à une autre question que la plus-value.',
        question: 'La performance est-elle la même chose ?',
      },
    ],
    faqIntro: {
      title:
        'Plus-value latente, résultat réalisé et performance : les différences.',
    },
    hero: {
      eyebrow: 'Plus-values',
      subtitle:
        'Une plus-value latente, un résultat réalisé et une performance annuelle ne racontent pas la même chose. Patriviz les sépare pour éviter les lectures trop rapides.',
      title: 'Comprendre vos plus-values sans confondre les indicateurs',
    },
    highlights: [
      'Plus-value latente sur positions valorisées',
      'Résultat réalisé sur ventes avec données suffisantes',
      'Performance annuelle distincte des gains',
    ],
    keywords: [
      'suivi plus-values portefeuille',
      'plus-value latente',
      'résultat réalisé portefeuille',
    ],
    layout: 'documentation',
    primarySections: [
      {
        body: 'La valeur investie correspond au coût d’achat reconstitué à partir des opérations disponibles. La valeur actuelle vient des dernières valorisations. La différence forme une plus-value ou moins-value latente lorsque les données sont cohérentes.',
        label: 'Latent',
        title: 'Ce qui est encore détenu',
      },
      {
        body: 'L’administration fiscale présente les règles officielles relatives aux cessions mobilières sur impots.gouv.fr. Elle définit la plus ou moins-value comme la différence entre le prix de cession net et le prix d’acquisition ou de souscription, les deux bases étant déterminées selon les règles officielles applicables. Dans Patriviz, le résultat réalisé concerne les ventes et arbitrages sortants : il est estimé à partir des quantités et montants que vous fournissez, sans reproduire ni remplacer votre déclaration fiscale ou un conseil fiscal professionnel.',
        label: 'Réalisé',
        sources: [
          {
            href: 'https://www.impots.gouv.fr/particulier/les-cessions-mobilieres',
            label: 'impots.gouv.fr — Les cessions mobilières',
          },
        ],
        title: 'Ce qui a déjà été vendu',
      },
      {
        body: 'Les GIPS Standards décrivent un cadre de présentation de la performance. Dans Patriviz, la performance annuelle est une estimation de rendement calculée à partir des valeurs et mouvements que vous fournissez ; elle neutralise les apports et retraits et peut être impossible à calculer si des données nécessaires manquent. Ce n’est ni un gain fiscal ni un conseil financier.',
        label: 'Performance',
        sources: [
          {
            href: 'https://www.gipsstandards.org/standards/gips-standards-for-firms/gips-standards-handbook-for-firms/',
            label: 'GIPS Standards — Handbook for Firms',
          },
        ],
        title: 'Une mesure de rendement, pas un gain fiscal',
      },
      {
        body: 'Dans l’exemple, 68 000 € de valeur actuelle moins 55 600 € de coût d’achat reconstitué donnent 12 400 € de plus-value latente sur les positions encore détenues. Le résultat réalisé de 1 850 € reste séparé, car il vient de ventes déjà effectuées. La performance de 5,8 % répond encore à une autre question : elle cherche à mesurer le rendement de la période après prise en compte des apports et retraits.',
        label: 'Exemple concret',
        title: 'Pourquoi les trois chiffres ne s’additionnent pas',
      },
    ],
    sectionIntro: {
      eyebrow: 'Définitions',
      title: 'Séparer les gains potentiels, réalisés et la performance',
      body: 'Les plus-values ne répondent pas toutes à la même question. Cette page clarifie ce qui est encore détenu, ce qui a été vendu et ce qui mesure un rendement.',
    },
    relatedLinks: [
      relatedLinks.calculationMethod,
      relatedLinks.performanceCalculator,
      relatedLinks.stockPortfolioTracking,
      relatedLinks.peaTracking,
      relatedLinks.ctoTracking,
      relatedLinks.dashboard,
    ],
    relatedIntro: {
      title: 'Relier les plus-values aux comptes et aux calculs',
      body: 'Consultez la méthode de calcul, les pages PEA et CTO, puis le tableau de bord pour lire latent, réalisé et performance ensemble.',
    },
    secondaryAction: {
      href: APP_ROUTES.calculationMethod,
      label: 'Voir la méthode complète',
    },
    title: 'Suivi des plus-values : latent, réalisé et performance',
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

/**
 * Builds schema.org structured data for a visible SEO page.
 *
 * @param config SEO page content.
 * @returns JSON-LD graph with breadcrumbs and visible FAQ only.
 */
export function buildSeoPageJsonLd(config: SeoPageConfig) {
  const graph = [
    buildBreadcrumbList(config.canonicalPath, config.hero.title),
    ...(config.faq.length > 0
      ? [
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
        ]
      : []),
  ];

  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}

export function buildBreadcrumbList(path: string, name: string) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        item: SITE_URL,
        name: 'Accueil',
        position: 1,
      },
      {
        '@type': 'ListItem',
        item: `${SITE_URL}${path}`,
        name,
        position: 2,
      },
    ],
  };
}
