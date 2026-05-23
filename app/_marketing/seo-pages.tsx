/**
 * @fileoverview Shared SEO landing-page content and rendering helpers for
 * public Patriviz acquisition pages.
 */

import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';

import { PatrivizLogo } from '@/components/app/patriviz-logo';
import { ActionLink } from '@/components/ui/action';
import { Badge } from '@/components/ui/badge';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { APP_ROUTES } from '@/lib/constants/routes';

const SITE_URL = 'https://patriviz.com';

export type SeoPageKey =
  | 'wealthTracking'
  | 'manualWealthTracking'
  | 'noBankConnectionWealthTracking'
  | 'excelAlternativeWealthTracking';

type RelatedSeoLink = {
  description: string;
  href: string;
  label: string;
};

type SeoPageConfig = {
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
        question: 'Peut-on garder le contrôle manuel des données ?',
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
        body: 'Patriviz aide aussi à relire certains éléments fiscaux estimés, utiles pour mieux comprendre la valeur nette potentielle de vos comptes.',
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

/**
 * Renders one public SEO page from shared structured content.
 *
 * @param props Page content selected by the route file.
 * @returns A static public landing page optimized for one search intent.
 */
export function SeoLandingPage({ pageKey }: { pageKey: SeoPageKey }) {
  const config = SEO_PAGES[pageKey];
  const jsonLd = buildSeoPageJsonLd(config);

  return (
    <main className="min-h-screen bg-background text-white">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <SeoPageLayout config={config} />
    </main>
  );
}

function SeoPageLayout({ config }: { config: SeoPageConfig }) {
  switch (config.layout) {
    case 'manual':
      return <ManualSeoPage config={config} />;
    case 'privacy':
      return <PrivacySeoPage config={config} />;
    case 'spreadsheet':
      return <SpreadsheetSeoPage config={config} />;
    case 'pillar':
    default:
      return <PillarSeoPage config={config} />;
  }
}

function PageShell({
  children,
  className = 'py-10 lg:py-14',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`mx-auto w-full max-w-7xl px-6 lg:px-10 ${className}`}>
      <ActionLink
        href={APP_ROUTES.home}
        variant="subtle"
        size="compact"
        iconStart={
          <ArrowLeft
            aria-hidden="true"
            className="h-4 w-4 transition-transform duration-200 ease-out group-hover:-translate-x-0.5"
          />
        }
      >
        Retour à l’accueil
      </ActionLink>
      <div className="mt-8">
        <PatrivizLogo />
      </div>
      {children}
    </div>
  );
}

function HeroCopy({ config }: { config: SeoPageConfig }) {
  return (
    <div>
      <Badge
        variant="surface"
        size="pill"
        className="border-white/12 px-4 text-xs uppercase tracking-[0.14em]"
      >
        {config.hero.eyebrow}
      </Badge>
      <h1 className="mt-6 max-w-4xl text-balance text-4xl font-semibold leading-tight tracking-tight text-white sm:text-5xl lg:text-6xl">
        {config.hero.title}
      </h1>
      <p className="mt-5 max-w-3xl text-pretty text-lg leading-8 text-zinc-300">
        {config.hero.subtitle}
      </p>
    </div>
  );
}

function HeroActions() {
  return (
    <div className="mt-8 flex flex-col gap-3 sm:flex-row">
      <ActionLink
        href={APP_ROUTES.home}
        variant="primary"
        iconEnd={<ArrowRight aria-hidden="true" className="h-4 w-4" />}
      >
        Découvrir Patriviz
      </ActionLink>
      <ActionLink href={APP_ROUTES.support} variant="surface">
        Contacter le support
      </ActionLink>
    </div>
  );
}

function HighlightsCard({
  config,
  label = 'Points clés',
}: {
  config: SeoPageConfig;
  label?: string;
}) {
  return (
    <Card className="px-6 py-6">
      <CardLabel>{label}</CardLabel>
      <ul className="mt-5 grid gap-4">
        {config.highlights.map((highlight) => (
          <li key={highlight} className="flex items-start gap-3">
            <CheckCircle2
              aria-hidden="true"
              className="mt-0.5 h-4.5 w-4.5 shrink-0 text-accent"
            />
            <span className="text-sm leading-6 text-zinc-200">{highlight}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function IntentCards({
  config,
  columns = 'lg:grid-cols-3',
}: {
  config: SeoPageConfig;
  columns?: string;
}) {
  return (
    <div className={`grid gap-4 ${columns}`}>
      {config.intentSections.map(({ body, label, title }) => (
        <Card key={title} className="px-6 py-6">
          <CardLabel>{label}</CardLabel>
          <CardTitle className="mt-3" size="lg">
            {title}
          </CardTitle>
          <CardDescription className="mt-4">{body}</CardDescription>
        </Card>
      ))}
    </div>
  );
}

function FaqCards({ config }: { config: SeoPageConfig }) {
  return (
    <div className="grid gap-4">
      {config.faq.map(({ answer, question }) => (
        <Card key={question} className="px-6 py-6">
          <CardTitle size="lg">{question}</CardTitle>
          <CardDescription className="mt-3" size="lg">
            {answer}
          </CardDescription>
        </Card>
      ))}
    </div>
  );
}

function RelatedLinksSection({ config }: { config: SeoPageConfig }) {
  return (
    <section>
      <div className="mx-auto grid w-full max-w-7xl gap-8 px-6 py-14 lg:grid-cols-[minmax(0,0.45fr)_minmax(0,1fr)] lg:px-10 lg:py-16">
        <div>
          <CardLabel>Continuer la lecture</CardLabel>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Explorer les usages proches de cette page.
          </h2>
          <p className="mt-4 text-base leading-7 text-zinc-400">
            Chaque page détaille un besoin différent: suivi global, méthode
            manuelle, confidentialité ou alternative au tableur.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {config.relatedLinks
            .filter((link) => link.href !== config.canonicalPath)
            .map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="group rounded-[1.5rem] border border-border bg-card px-5 py-5 transition-colors hover:border-app-border-hover hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20"
              >
                <span className="text-base font-semibold text-white">
                  {link.label}
                </span>
                <span className="mt-2 block text-sm leading-6 text-muted-foreground">
                  {link.description}
                </span>
                <span className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-zinc-200 transition-colors group-hover:text-white">
                  Lire la page
                  <ArrowRight
                    aria-hidden="true"
                    className="h-4 w-4 transition-transform duration-200 ease-out group-hover:translate-x-0.5"
                  />
                </span>
              </Link>
            ))}
        </div>
      </div>
    </section>
  );
}

function PillarSeoPage({ config }: { config: SeoPageConfig }) {
  return (
    <>
      <section className="border-b border-border" data-seo-layout="pillar">
        <PageShell>
          <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,0.92fr)_minmax(20rem,0.48fr)] lg:items-end">
            <div>
              <HeroCopy config={config} />
              <HeroActions />
            </div>
            <HighlightsCard config={config} />
          </div>
        </PageShell>
      </section>
      <section className="border-b border-border">
        <div className="mx-auto w-full max-w-7xl px-6 py-14 lg:px-10 lg:py-16">
          <IntentCards config={config} />
        </div>
      </section>
      <section className="border-b border-border">
        <div className="mx-auto grid w-full max-w-7xl gap-8 px-6 py-14 lg:grid-cols-[minmax(0,0.45fr)_minmax(0,1fr)] lg:px-10 lg:py-16">
          <div>
            <CardLabel>Questions fréquentes</CardLabel>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              Ce qu’il faut savoir avant de suivre son patrimoine avec Patriviz.
            </h2>
          </div>
          <FaqCards config={config} />
        </div>
      </section>
      <RelatedLinksSection config={config} />
    </>
  );
}

function ManualSeoPage({ config }: { config: SeoPageConfig }) {
  return (
    <>
      <section className="border-b border-border" data-seo-layout="manual">
        <PageShell>
          <div className="mt-8">
            <Badge
              variant="surface"
              size="pill"
              className="border-white/12 px-4 text-xs uppercase tracking-[0.14em]"
            >
              {config.hero.eyebrow}
            </Badge>
          </div>
          <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(18rem,0.52fr)] lg:items-start">
            <div>
              <h1 className="max-w-4xl text-balance text-4xl font-semibold leading-tight tracking-tight text-white sm:text-5xl lg:text-6xl">
                {config.hero.title}
              </h1>
              <p className="mt-5 max-w-3xl text-pretty text-lg leading-8 text-zinc-300">
                {config.hero.subtitle}
              </p>
              <HeroActions />
            </div>
            <ol className="grid gap-3 lg:pt-1">
              {config.highlights.map((highlight, index) => (
                <li
                  key={highlight}
                  className="flex items-start gap-4 rounded-[1.5rem] border border-border bg-card px-5 py-5"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-app-accent-muted font-mono text-sm font-semibold text-accent">
                    {index + 1}
                  </span>
                  <span className="pt-1 text-sm leading-6 text-zinc-200">
                    {highlight}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </PageShell>
      </section>
      <section className="border-b border-border">
        <div className="mx-auto grid w-full max-w-7xl gap-8 px-6 py-14 lg:grid-cols-[minmax(0,0.36fr)_minmax(0,1fr)] lg:px-10 lg:py-16">
          <div>
            <CardLabel>Méthode</CardLabel>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              Un suivi qui avance à votre rythme.
            </h2>
          </div>
          <IntentCards config={config} columns="lg:grid-cols-1" />
        </div>
      </section>
      <section className="border-b border-border">
        <div className="mx-auto grid w-full max-w-7xl gap-4 px-6 py-14 md:grid-cols-3 lg:px-10 lg:py-16">
          {config.faq.map(({ answer, question }) => (
            <Card key={question} className="px-6 py-6">
              <CardLabel>Question</CardLabel>
              <CardTitle className="mt-3" size="lg">
                {question}
              </CardTitle>
              <CardDescription className="mt-4">{answer}</CardDescription>
            </Card>
          ))}
        </div>
      </section>
      <RelatedLinksSection config={config} />
    </>
  );
}

function PrivacySeoPage({ config }: { config: SeoPageConfig }) {
  return (
    <>
      <section className="border-b border-border" data-seo-layout="privacy">
        <PageShell className="py-10 lg:py-16">
          <div className="mt-8 mx-auto max-w-4xl text-center">
            <HeroCopy config={config} />
            <div className="mx-auto mt-8 flex max-w-xl flex-col justify-center gap-3 sm:flex-row">
              <HeroActions />
            </div>
          </div>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {config.highlights.map((highlight) => (
              <Card key={highlight} className="px-6 py-6 text-center">
                <CheckCircle2
                  aria-hidden="true"
                  className="mx-auto h-5 w-5 text-accent"
                />
                <p className="mt-4 text-sm font-medium leading-6 text-zinc-100">
                  {highlight}
                </p>
              </Card>
            ))}
          </div>
        </PageShell>
      </section>
      <section className="border-b border-border">
        <div className="mx-auto grid w-full max-w-7xl gap-8 px-6 py-14 lg:grid-cols-[minmax(0,0.6fr)_minmax(0,1fr)] lg:px-10 lg:py-16">
          <div>
            <CardLabel>Confidentialité</CardLabel>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              Un choix produit centré sur le contrôle des données.
            </h2>
          </div>
          <IntentCards config={config} columns="lg:grid-cols-1" />
        </div>
      </section>
      <section className="border-b border-border">
        <div className="mx-auto w-full max-w-4xl px-6 py-14 lg:px-10 lg:py-16">
          <CardLabel>Questions fréquentes</CardLabel>
          <div className="mt-6">
            <FaqCards config={config} />
          </div>
        </div>
      </section>
      <RelatedLinksSection config={config} />
    </>
  );
}

function SpreadsheetSeoPage({ config }: { config: SeoPageConfig }) {
  const comparisonSections = config.intentSections.slice(0, 2);
  const readability = config.intentSections[2];

  return (
    <>
      <section className="border-b border-border" data-seo-layout="spreadsheet">
        <PageShell>
          <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,0.82fr)_minmax(20rem,0.58fr)] lg:items-center">
            <div>
              <HeroCopy config={config} />
              <HeroActions />
            </div>
            <div className="grid gap-3">
              {comparisonSections.map((section, index) => (
                <ComparisonCard
                  key={section.title}
                  label={section.label}
                  title={section.title}
                  body={section.body}
                  accent={index === 1}
                />
              ))}
            </div>
          </div>
        </PageShell>
      </section>
      <section className="border-b border-border">
        <div className="mx-auto grid w-full max-w-7xl gap-8 px-6 py-14 lg:grid-cols-[minmax(0,0.42fr)_minmax(0,1fr)] lg:px-10 lg:py-16">
          <HighlightsCard config={config} label="Ce que Patriviz structure" />
          {readability ? (
            <Card className="px-6 py-6">
              <CardLabel>{readability.label}</CardLabel>
              <CardTitle className="mt-3" size="xl">
                {readability.title}
              </CardTitle>
              <CardDescription className="mt-4" size="lg">
                {readability.body}
              </CardDescription>
            </Card>
          ) : null}
        </div>
      </section>
      <section className="border-b border-border">
        <div className="mx-auto grid w-full max-w-7xl gap-4 px-6 py-14 lg:grid-cols-3 lg:px-10 lg:py-16">
          {config.faq.map(({ answer, question }) => (
            <Card key={question} className="px-6 py-6">
              <CardTitle size="lg">{question}</CardTitle>
              <CardDescription className="mt-3">{answer}</CardDescription>
            </Card>
          ))}
        </div>
      </section>
      <RelatedLinksSection config={config} />
    </>
  );
}

function ComparisonCard({
  accent = false,
  body,
  label,
  title,
}: {
  accent?: boolean;
  body: string;
  label: string;
  title: string;
}) {
  return (
    <Card
      className={`px-6 py-6 ${
        accent ? 'border-app-divider-accent-soft bg-app-accent-muted' : ''
      }`}
    >
      <CardLabel>{label}</CardLabel>
      <CardTitle className="mt-3" size="lg">
        {title}
      </CardTitle>
      <CardDescription className="mt-4">{body}</CardDescription>
    </Card>
  );
}

function buildSeoPageJsonLd(config: SeoPageConfig) {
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
