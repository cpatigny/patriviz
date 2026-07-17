/**
 * @fileoverview Shared SEO landing-page rendering helpers for public Patriviz
 * acquisition pages.
 */

import Link from 'next/link';
import { ArrowRight, CheckCircle2 } from 'lucide-react';

import { PublicHeaderServer } from '@/components/app/public-header-server';
import { PublicHeroBadge } from '@/components/app/public-hero-badge';
import {
  AnalyticsActionLink,
  AnalyticsTrackedActionLink,
} from '@/components/analytics/analytics-action';
import { AnalyticsPageView } from '@/components/analytics/analytics-page-view';
import { JsonLdScript } from '@/components/seo/json-ld-script';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import {
  ANALYTICS_CALCULATOR_TYPES,
  ANALYTICS_PUBLIC_ACTIONS,
  ANALYTICS_SOURCES,
} from '@/lib/analytics/client';
import { APP_ROUTES } from '@/lib/constants/routes';

import {
  buildSeoPageJsonLd,
  SEO_PAGES,
  type SeoPageConfig,
  type SeoPageKey,
} from './seo-page-content';

/**
 * Renders one public SEO page from shared structured content.
 *
 * @param props Page content selected by the route file.
 * @returns A static public landing page optimized for one search intent.
 */
export async function SeoLandingPage({ pageKey }: { pageKey: SeoPageKey }) {
  const config = SEO_PAGES[pageKey];

  return (
    <>
      <AnalyticsPageView
        event="seo_page_viewed"
        pathname={config.canonicalPath}
        source="seo"
      />
      <PublicHeaderServer />
      <main className="min-h-screen bg-background text-white">
        <JsonLdScript data={buildSeoPageJsonLd(config)} />
        <SeoBreadcrumbs config={config} />
        <SeoHero config={config} />
        <SeoPrimaryContent config={config} />
        <SeoProductPreview config={config} />
        <SeoFaqSection config={config} />
        <SeoRelatedLinks config={config} />
      </main>
    </>
  );
}

function SeoHero({ config }: { config: SeoPageConfig }) {
  const primaryAction = getPrimaryAction(config.canonicalPath);

  return (
    <section className="border-b border-border" data-seo-layout={config.layout}>
      <div className="mx-auto grid w-full max-w-7xl gap-10 px-6 py-12 lg:grid-cols-[minmax(0,0.95fr)_minmax(20rem,0.45fr)] lg:px-10 lg:py-16">
        <div>
          <PublicHeroBadge>{config.hero.eyebrow}</PublicHeroBadge>
          <h1 className="mt-6 max-w-4xl text-balance text-4xl font-semibold leading-tight tracking-tight text-white sm:text-5xl lg:text-6xl">
            {config.hero.title}
          </h1>
          <p className="mt-5 max-w-3xl text-pretty text-lg leading-8 text-zinc-300">
            {config.hero.subtitle}
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <AnalyticsTrackedActionLink
              action={getPublicActionForHref(primaryAction.href)}
              calculatorType={getCalculatorAnalyticsType(primaryAction.href)}
              destinationPathname={primaryAction.href}
              href={primaryAction.href}
              pathname={config.canonicalPath}
              source={ANALYTICS_SOURCES.seo}
              variant="primary"
              iconEnd={<ArrowRight aria-hidden="true" className="size-4" />}
            >
              {primaryAction.label}
            </AnalyticsTrackedActionLink>
            <AnalyticsTrackedActionLink
              action={getPublicActionForHref(config.secondaryAction.href)}
              calculatorType={getCalculatorAnalyticsType(
                config.secondaryAction.href,
              )}
              destinationPathname={config.secondaryAction.href}
              href={config.secondaryAction.href}
              pathname={config.canonicalPath}
              source={ANALYTICS_SOURCES.seo}
              variant="surface"
            >
              {config.secondaryAction.label}
            </AnalyticsTrackedActionLink>
          </div>
        </div>
        <Card className="h-fit px-6 py-6">
          <CardLabel>Points clés</CardLabel>
          <ul className="mt-5 grid gap-4">
            {config.highlights.map((highlight) => (
              <li key={highlight} className="flex items-start gap-3">
                <CheckCircle2
                  aria-hidden="true"
                  className="mt-0.5 size-4.5 shrink-0 text-accent"
                />
                <span className="text-sm leading-6 text-zinc-200">
                  {highlight}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </section>
  );
}

function SeoBreadcrumbs({ config }: { config: SeoPageConfig }) {
  const category = getBreadcrumbFooterCategory(config.canonicalPath);

  return (
    <Breadcrumb
      aria-label="Fil d’Ariane"
      className="border-b border-border bg-background/80"
    >
      <BreadcrumbList className="mx-auto w-full max-w-7xl gap-2 px-6 py-3 text-base leading-6 text-zinc-200 lg:px-10">
        <BreadcrumbItem>
          <BreadcrumbLink
            render={<Link href={APP_ROUTES.home} />}
            className="hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20"
          >
            Accueil
          </BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator className="text-zinc-400">/</BreadcrumbSeparator>
        <BreadcrumbItem>
          <span className="text-zinc-300">{category.label}</span>
        </BreadcrumbItem>
        <BreadcrumbSeparator className="text-zinc-400">/</BreadcrumbSeparator>
        <BreadcrumbItem>
          <BreadcrumbPage className="text-white">
            {config.title.split(':')[0]?.trim()}
          </BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  );
}

function SeoPrimaryContent({ config }: { config: SeoPageConfig }) {
  return (
    <section className="border-b border-border">
      <div className="mx-auto grid w-full max-w-7xl gap-8 px-6 py-14 lg:grid-cols-[minmax(0,0.38fr)_minmax(0,1fr)] lg:px-10 lg:py-16">
        <div>
          <CardLabel>{config.sectionIntro.eyebrow}</CardLabel>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            {config.sectionIntro.title}
          </h2>
          <p className="mt-4 text-base leading-7 text-zinc-400">
            {config.sectionIntro.body}
          </p>
        </div>
        <div className="grid gap-3">
          {config.primarySections.map((section) => (
            <Card
              key={section.title}
              className={`px-6 py-6 ${getSectionCardClassName(section.label)}`}
            >
              <CardLabel>{section.label}</CardLabel>
              <CardTitle className="mt-3" size="lg">
                {section.title}
              </CardTitle>
              <CardDescription className="mt-4" size="lg">
                {section.body}
              </CardDescription>
              {section.items ? <SectionItems section={section} /> : null}
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}

function getSectionCardClassName(label: string) {
  if (label === 'Procédure') {
    return 'bg-muted/20';
  }

  if (label === 'Cas concret' || label === 'Exemple concret') {
    return 'bg-background/65';
  }

  if (label === 'Limites' || label === 'Contrôle') {
    return 'bg-background/55';
  }

  return '';
}

function SectionItems({
  section,
}: {
  section: SeoPageConfig['primarySections'][number];
}) {
  if (!section.items) {
    return null;
  }

  if (section.label === 'Procédure') {
    return (
      <ol className="mt-5 grid gap-2.5">
        {section.items.map((item, index) => (
          <li
            key={item}
            className="flex items-start gap-3 text-sm leading-6 text-zinc-200"
          >
            <span className="flex size-7 shrink-0 items-center justify-center rounded-md border border-border bg-background/80 font-mono text-xs font-semibold text-zinc-200">
              {index + 1}
            </span>
            <span>{item}</span>
          </li>
        ))}
      </ol>
    );
  }

  return (
    <ul className="mt-5 grid gap-2">
      {section.items.map((item) => (
        <li
          key={item}
          className="flex items-start gap-3 text-sm leading-6 text-zinc-300"
        >
          <CheckCircle2
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-accent"
          />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

function SeoProductPreview({ config }: { config: SeoPageConfig }) {
  const preview = getPreviewForPath(config.canonicalPath);

  return (
    <section className="border-b border-border">
      <div className="mx-auto grid w-full max-w-7xl gap-8 px-6 py-14 lg:grid-cols-[minmax(0,0.48fr)_minmax(0,1fr)] lg:px-10 lg:py-16">
        <div>
          <CardLabel>{preview.eyebrow}</CardLabel>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            {preview.heading}
          </h2>
          <p className="mt-4 text-base leading-7 text-zinc-400">
            {preview.body}
          </p>
        </div>
        <Card className="overflow-hidden px-6 py-6">
          <PreviewHeader preview={preview} />
          {preview.kind === 'table' ? (
            <PreviewComparison rows={preview.rows} />
          ) : null}
          {preview.kind === 'flow' ? (
            <PreviewFlow steps={preview.steps} />
          ) : null}
          {preview.kind === 'status' ? (
            <PreviewStatus metrics={preview.metrics} rows={preview.rows} />
          ) : null}
          {preview.kind === 'bars' ? (
            <PreviewBars metrics={preview.metrics} rows={preview.rows} />
          ) : null}
          {preview.kind === 'split' ? (
            <PreviewSplit columns={preview.columns} />
          ) : null}
        </Card>
      </div>
    </section>
  );
}

function PreviewHeader({ preview }: { preview: SeoPreview }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
      <div>
        <CardLabel>{preview.label}</CardLabel>
        <CardTitle className="mt-2" size="lg">
          {preview.title}
        </CardTitle>
      </div>
      <span className="rounded-full border border-app-divider-accent-soft bg-app-accent-muted px-3 py-1 text-xs font-medium text-accent">
        Exemple fictif
      </span>
    </div>
  );
}

function PreviewComparison({
  rows,
}: {
  rows: ReadonlyArray<{ criterion: string; excel: string; patriviz: string }>;
}) {
  return (
    <div className="mt-5 overflow-hidden rounded-xl border border-border">
      <div className="grid grid-cols-[0.72fr_1fr_1fr] bg-muted/45 text-xs font-semibold text-zinc-300">
        <span className="px-3 py-3">Critère</span>
        <span className="border-l border-border px-3 py-3">Excel / Sheets</span>
        <span className="border-l border-border px-3 py-3">Patriviz</span>
      </div>
      {rows.map((row) => (
        <div
          key={row.criterion}
          className="grid grid-cols-[0.72fr_1fr_1fr] border-t border-border text-sm leading-6"
        >
          <span className="px-3 py-3 font-medium text-white">
            {row.criterion}
          </span>
          <span className="border-l border-border px-3 py-3 text-zinc-300">
            {row.excel}
          </span>
          <span className="border-l border-border px-3 py-3 text-zinc-300">
            {row.patriviz}
          </span>
        </div>
      ))}
    </div>
  );
}

function PreviewFlow({ steps }: { steps: ReadonlyArray<string> }) {
  return (
    <ol className="mt-5 grid gap-3">
      {steps.map((step, index) => (
        <li
          key={step}
          className="flex items-start gap-3 rounded-xl border border-border bg-background/50 px-4 py-4"
        >
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-app-accent-muted text-sm font-semibold text-accent">
            {index + 1}
          </span>
          <span className="text-sm leading-6 text-zinc-200">{step}</span>
        </li>
      ))}
    </ol>
  );
}

function PreviewStatus({
  metrics,
  rows,
}: {
  metrics: ReadonlyArray<PreviewMetric>;
  rows: ReadonlyArray<PreviewRow>;
}) {
  return (
    <>
      <PreviewBars metrics={metrics} rows={rows} />
      <p className="mt-5 rounded-xl border border-border bg-background/50 px-4 py-4 text-sm leading-6 text-zinc-300">
        Les lignes prêtes peuvent être appliquées. Les lignes à résoudre ou en
        erreur restent visibles et ne sont pas écrites tant qu’elles ne sont pas
        corrigées.
      </p>
    </>
  );
}

function PreviewBars({
  metrics,
  rows,
}: {
  metrics: ReadonlyArray<PreviewMetric>;
  rows: ReadonlyArray<PreviewRow>;
}) {
  return (
    <>
      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        {metrics.map((metric) => (
          <div
            key={metric.label}
            className="rounded-xl border border-border bg-background/50 px-4 py-4"
          >
            <p className="text-xs text-muted-foreground">{metric.label}</p>
            <p className="mt-2 font-mono text-lg font-semibold tabular-nums text-white">
              {metric.value}
            </p>
          </div>
        ))}
      </div>
      <div className="mt-5 grid gap-3">
        {rows.map((row) => (
          <div key={row.label} className="space-y-2">
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="text-zinc-300">{row.label}</span>
              <span className="font-mono text-white">{row.value}</span>
            </div>
            <div className="h-2 rounded-full bg-white/8">
              <div
                className={`${row.widthClassName} h-full rounded-full bg-accent`}
              />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

function PreviewSplit({
  columns,
}: {
  columns: ReadonlyArray<{
    label: string;
    items: ReadonlyArray<{ label: string; value: string }>;
  }>;
}) {
  return (
    <div className="mt-5 grid gap-3 sm:grid-cols-2">
      {columns.map((column) => (
        <div
          key={column.label}
          className="rounded-xl border border-border bg-background/50 px-4 py-4"
        >
          <p className="text-sm font-semibold text-white">{column.label}</p>
          <div className="mt-4 grid gap-3">
            {column.items.map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between gap-3 text-sm"
              >
                <span className="text-zinc-300">{item.label}</span>
                <span className="font-mono text-white">{item.value}</span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function SeoFaqSection({ config }: { config: SeoPageConfig }) {
  if (config.faq.length === 0) {
    return null;
  }

  return (
    <section className="border-b border-border">
      <div className="mx-auto grid w-full max-w-7xl gap-8 px-6 py-14 lg:grid-cols-[minmax(0,0.38fr)_minmax(0,1fr)] lg:px-10 lg:py-16">
        <div>
          <CardLabel>Questions fréquentes</CardLabel>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            {config.faqIntro.title}
          </h2>
        </div>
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
      </div>
    </section>
  );
}

function SeoRelatedLinks({ config }: { config: SeoPageConfig }) {
  return (
    <section>
      <div className="mx-auto grid w-full max-w-7xl gap-8 px-6 py-14 lg:grid-cols-[minmax(0,0.38fr)_minmax(0,1fr)] lg:px-10 lg:py-16">
        <div>
          <CardLabel>À lire ensuite</CardLabel>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            {config.relatedIntro.title}
          </h2>
          <p className="mt-4 text-base leading-7 text-zinc-400">
            {config.relatedIntro.body}
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {config.relatedLinks.map((link) => (
            <AnalyticsActionLink
              action={getPublicActionForHref(link.href)}
              calculatorType={getCalculatorAnalyticsType(link.href)}
              destinationPathname={link.href}
              key={link.href}
              href={link.href}
              pathname={config.canonicalPath}
              source={ANALYTICS_SOURCES.seo}
              className="group rounded-[1rem] border border-border bg-card px-5 py-5 transition-colors hover:border-app-border-hover hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20"
            >
              <span className="text-base font-semibold text-white">
                {link.label}
              </span>
              <span className="mt-2 block text-sm leading-6 text-muted-foreground">
                {link.description}
              </span>
              <span className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-zinc-200 transition-colors group-hover:text-white">
                Lire {link.label}
                <ArrowRight
                  aria-hidden="true"
                  className="size-4 transition-transform duration-200 ease-out group-hover:translate-x-0.5"
                />
              </span>
            </AnalyticsActionLink>
          ))}
        </div>
      </div>
    </section>
  );
}

type PreviewMetric = {
  label: string;
  value: string;
};

type PreviewRow = {
  label: string;
  value: string;
  widthClassName: string;
};

type SeoPreview = {
  body: string;
  eyebrow: string;
  heading: string;
  label: string;
  title: string;
} & (
  | {
      kind: 'bars' | 'status';
      metrics: ReadonlyArray<PreviewMetric>;
      rows: ReadonlyArray<PreviewRow>;
    }
  | {
      kind: 'flow';
      steps: ReadonlyArray<string>;
    }
  | {
      kind: 'split';
      columns: ReadonlyArray<{
        label: string;
        items: ReadonlyArray<{ label: string; value: string }>;
      }>;
    }
  | {
      kind: 'table';
      rows: ReadonlyArray<{
        criterion: string;
        excel: string;
        patriviz: string;
      }>;
    }
);

function getPreviewForPath(path: string): SeoPreview {
  if (path === APP_ROUTES.excelAlternativeWealthTracking) {
    return {
      body: 'Le comparatif met en face la souplesse du tableur et la structure Patriviz, avec les limites de chaque approche.',
      eyebrow: 'Comparatif produit',
      heading: 'Excel reste souple, Patriviz structure le suivi récurrent',
      kind: 'table',
      label: 'Excel / Sheets vs Patriviz',
      title: 'Un choix selon le niveau de maintenance acceptable',
      rows: [
        {
          criterion: 'Personnalisation',
          excel: 'Très élevée',
          patriviz: 'Structure prédéfinie',
        },
        {
          criterion: 'Formules',
          excel: 'À créer et maintenir',
          patriviz: 'Calculs intégrés',
        },
        {
          criterion: 'Historique',
          excel: 'À organiser',
          patriviz: 'Structuré par comptes et dates',
        },
        {
          criterion: 'Multi-comptes',
          excel: 'À modéliser',
          patriviz: 'Prévu nativement',
        },
        {
          criterion: 'Graphiques',
          excel: 'À construire',
          patriviz: 'Générés automatiquement',
        },
        {
          criterion: 'Import CSV',
          excel: 'À concevoir',
          patriviz: 'Flux guidé',
        },
        {
          criterion: 'Coût',
          excel: 'Souvent gratuit',
          patriviz: 'Gratuit puis plans payants',
        },
      ],
    };
  }

  if (path === APP_ROUTES.manualWealthTracking) {
    return {
      body: 'Le suivi manuel devient plus simple quand chaque mise à jour suit toujours la même séquence.',
      eyebrow: 'Flux de saisie',
      heading: 'Compte, opérations, valorisation : une routine courte',
      kind: 'flow',
      label: 'Routine mensuelle',
      title: 'Un parcours manuel sans synchronisation bancaire',
      steps: [
        'Créer ou vérifier les enveloppes à suivre.',
        'Ajouter les positions, supports ou soldes de départ.',
        'Enregistrer les opérations importantes du mois.',
        'Mettre à jour les valorisations et relire les écarts.',
      ],
    };
  }

  if (path === APP_ROUTES.noBankConnectionWealthTracking) {
    return {
      body: 'La donnée ne vient pas d’une synchronisation permanente : elle entre uniquement quand vous décidez de la saisir ou de l’importer.',
      eyebrow: 'Parcours sans connexion',
      heading: 'Aucune lecture automatique de vos espaces financiers',
      kind: 'flow',
      label: 'Origine des données',
      title: 'Banque ou courtier non connecté',
      steps: [
        'Banque, courtier ou assureur : aucune connexion automatique.',
        'Utilisateur : saisie volontaire ou fichier CSV choisi.',
        'Patriviz : prévisualisation, contrôles puis lecture consolidée.',
      ],
    };
  }

  if (path === APP_ROUTES.portfolioCsvImport) {
    return {
      body: 'L’aperçu met l’accent sur les statuts de lignes avant application, pas sur une promesse de compatibilité avec tous les courtiers.',
      eyebrow: 'Prévisualisation CSV',
      heading: 'Contrôler les lignes avant de les appliquer',
      kind: 'status',
      label: 'Prévisualisation CSV',
      title: 'Lignes prêtes, à résoudre ou en erreur',
      metrics: [
        { label: 'Prêtes', value: '24' },
        { label: 'À résoudre', value: '2' },
        { label: 'Erreurs', value: '1' },
      ],
      rows: [
        {
          label: 'Valorisations',
          value: '18 lignes',
          widthClassName: 'w-[72%]',
        },
        { label: 'Opérations', value: '7 lignes', widthClassName: 'w-[44%]' },
        { label: 'Supports', value: '2 lignes', widthClassName: 'w-[24%]' },
      ],
    };
  }

  if (path === APP_ROUTES.capitalGainsTracking) {
    return {
      body: 'La séparation visuelle évite de lire une plus-value latente comme un gain déjà encaissé ou comme une performance annuelle.',
      eyebrow: 'Lecture des gains',
      heading: 'Latent, réalisé et performance restent séparés',
      kind: 'split',
      label: 'Plus-values',
      title: 'Latent, réalisé et performance séparés',
      columns: [
        {
          label: 'Positions encore détenues',
          items: [
            { label: 'Valeur actuelle', value: '68 000 €' },
            { label: 'Base de coût', value: '55 600 €' },
            { label: 'Plus-value latente', value: '+12 400 €' },
          ],
        },
        {
          label: 'Mouvements déjà sortis',
          items: [
            { label: 'Ventes calculables', value: '7' },
            { label: 'Résultat réalisé', value: '+1 850 €' },
            { label: 'Performance 2026', value: '+5,8 %' },
          ],
        },
      ],
    };
  }

  if (path === APP_ROUTES.peaTracking) {
    return {
      body: 'Le PEA est présenté comme une enveloppe avec ses positions, ses liquidités suivies et ses indicateurs, sans confondre les familles de calculs.',
      eyebrow: 'Vue PEA',
      heading: 'Positions, liquidités suivies et indicateurs du PEA',
      kind: 'bars',
      label: 'PEA fictif',
      title: 'Positions et valorisations suivies',
      metrics: [
        { label: 'Valeur suivie', value: '42 800 €' },
        { label: 'Liquidités', value: '1 250 €' },
        { label: 'Positions', value: '6' },
      ],
      rows: [
        { label: 'ETF Monde', value: '24 600 €', widthClassName: 'w-[76%]' },
        { label: 'Action Europe', value: '9 800 €', widthClassName: 'w-[42%]' },
        { label: 'Liquidités', value: '1 250 €', widthClassName: 'w-[18%]' },
      ],
    };
  }

  if (path === APP_ROUTES.stockPortfolioTracking) {
    return {
      body: 'L’aperçu regroupe les lignes boursières par enveloppe pour lire actions, ETF, liquidités, ventes et performance sans mélanger PEA et CTO.',
      eyebrow: 'Vue portefeuille',
      heading: 'Actions, ETF, liquidités et opérations dans une même lecture',
      kind: 'split',
      label: 'Portefeuille fictif',
      title: 'PEA et CTO suivis séparément',
      columns: [
        {
          label: 'Positions encore détenues',
          items: [
            { label: 'ETF Monde', value: '24 600 €' },
            { label: 'Action US', value: '18 400 €' },
            { label: 'Liquidités suivies', value: '3 300 €' },
          ],
        },
        {
          label: 'Lecture de période',
          items: [
            { label: 'Ventes calculables', value: '7' },
            { label: 'Dividendes', value: '+420 €' },
            { label: 'Performance 2026', value: '+5,8 %' },
          ],
        },
      ],
    };
  }

  if (path === APP_ROUTES.ctoTracking) {
    return {
      body: 'Le CTO montre surtout l’enveloppe, les positions, les opérations et les liquidités suivies, puis leur contribution à la consolidation.',
      eyebrow: 'Vue CTO',
      heading: 'Positions et opérations dans le patrimoine global',
      kind: 'bars',
      label: 'CTO fictif',
      title: 'Compte-titres suivi séparément',
      metrics: [
        { label: 'Valeur suivie', value: '50 300 €' },
        { label: 'Liquidités', value: '2 050 €' },
        { label: 'Opérations', value: '31' },
      ],
      rows: [
        { label: 'Action US', value: '18 400 €', widthClassName: 'w-[70%]' },
        { label: 'ETF Europe', value: '15 100 €', widthClassName: 'w-[58%]' },
        { label: 'Liquidités', value: '2 050 €', widthClassName: 'w-[22%]' },
      ],
    };
  }

  if (path === APP_ROUTES.assuranceVieTracking) {
    return {
      body: 'L’aperçu sépare les contrats et les supports pour éviter de réduire l’assurance-vie à une seule ligne consolidée.',
      eyebrow: 'Vue contrats',
      heading: 'Plusieurs contrats, plusieurs supports, une vue globale',
      kind: 'bars',
      label: 'Contrats fictifs',
      title: 'Contrats et supports suivis séparément',
      metrics: [
        { label: 'Contrats', value: '3' },
        { label: 'Fonds euros', value: '31 200 €' },
        { label: 'Unités de compte', value: '48 600 €' },
      ],
      rows: [
        { label: 'Contrat A', value: '38 900 €', widthClassName: 'w-[76%]' },
        { label: 'Contrat B', value: '27 400 €', widthClassName: 'w-[52%]' },
        { label: 'Contrat C', value: '13 500 €', widthClassName: 'w-[28%]' },
      ],
    };
  }

  if (path === APP_ROUTES.wealthDashboard) {
    return {
      body: 'La vue globale met côte à côte la valeur, l’évolution et l’allocation pour expliquer les variations au lieu de n’afficher qu’un solde.',
      eyebrow: 'Dashboard',
      heading: 'Une lecture consolidée, puis des détails par compte',
      kind: 'bars',
      label: 'Tableau de bord',
      title: 'KPI, évolution et allocation',
      metrics: [
        { label: 'Patrimoine brut', value: '331 500 €' },
        { label: 'Flux entrants', value: '+4 000 €' },
        { label: 'Performance 2026', value: '+5,8 %' },
      ],
      rows: [
        { label: 'Actions', value: '42 %', widthClassName: 'w-[42%]' },
        { label: 'Fonds euros', value: '28 %', widthClassName: 'w-[28%]' },
        { label: 'Liquidités', value: '7 %', widthClassName: 'w-[18%]' },
      ],
    };
  }

  return {
    body: 'L’aperçu illustre la consolidation de plusieurs enveloppes avec une séparation entre valeur, liquidités et allocation.',
    eyebrow: 'Vue consolidée',
    heading: 'Une lecture globale avant le détail des comptes',
    kind: 'bars',
    label: 'Tableau de bord',
    title: 'Vue consolidée du patrimoine',
    metrics: [
      { label: 'Patrimoine brut', value: '331 500 €' },
      { label: 'Liquidités', value: '7 000 €' },
      { label: 'Plus-value latente', value: '+42 350 €' },
    ],
    rows: [
      { label: 'Assurance-vie', value: '128 450 €', widthClassName: 'w-[78%]' },
      { label: 'PEA', value: '79 850 €', widthClassName: 'w-[52%]' },
      { label: 'CTO', value: '50 300 €', widthClassName: 'w-[34%]' },
    ],
  };
}

function getBreadcrumbFooterCategory(path: string) {
  if (
    path === APP_ROUTES.wealthDashboard ||
    path === APP_ROUTES.stockPortfolioTracking ||
    path === APP_ROUTES.peaTracking ||
    path === APP_ROUTES.assuranceVieTracking ||
    path === APP_ROUTES.ctoTracking ||
    path === APP_ROUTES.portfolioCsvImport ||
    path === APP_ROUTES.capitalGainsTracking
  ) {
    return {
      label: 'Comptes',
    };
  }

  return {
    label: 'Guides',
  };
}

function getPrimaryAction(path: string) {
  if (path === APP_ROUTES.wealthDashboard) {
    return {
      href: APP_ROUTES.demo,
      label: 'Explorer le tableau de bord',
    };
  }

  if (path === APP_ROUTES.portfolioCsvImport) {
    return {
      href: APP_ROUTES.demo,
      label: 'Voir le fonctionnement des imports',
    };
  }

  if (path === APP_ROUTES.peaTracking) {
    return {
      href: APP_ROUTES.login,
      label: 'Commencer le suivi de mon PEA',
    };
  }

  if (path === APP_ROUTES.stockPortfolioTracking) {
    return {
      href: APP_ROUTES.login,
      label: 'Commencer mon suivi de portefeuille',
    };
  }

  if (path === APP_ROUTES.ctoTracking) {
    return {
      href: APP_ROUTES.login,
      label: 'Commencer le suivi de mon CTO',
    };
  }

  if (path === APP_ROUTES.assuranceVieTracking) {
    return {
      href: APP_ROUTES.login,
      label: 'Ajouter une assurance-vie',
    };
  }

  if (path === APP_ROUTES.excelAlternativeWealthTracking) {
    return {
      href: APP_ROUTES.login,
      label: 'Essayer une alternative à Excel',
    };
  }

  if (path === APP_ROUTES.noBankConnectionWealthTracking) {
    return {
      href: APP_ROUTES.login,
      label: 'Commencer sans connecter mes comptes',
    };
  }

  return {
    href: APP_ROUTES.login,
    label: 'Créer mon suivi gratuitement',
  };
}

function getPublicActionForHref(href: string) {
  if (href === APP_ROUTES.login) {
    return ANALYTICS_PUBLIC_ACTIONS.signupClicked;
  }

  if (getCalculatorAnalyticsType(href)) {
    return ANALYTICS_PUBLIC_ACTIONS.calculatorSelected;
  }

  return ANALYTICS_PUBLIC_ACTIONS.ctaClicked;
}

function getCalculatorAnalyticsType(href: string) {
  if (href === APP_ROUTES.modifiedDietzCalculator) {
    return ANALYTICS_CALCULATOR_TYPES.modifiedDietz;
  }

  if (href === APP_ROUTES.xirrPortfolioCalculator) {
    return ANALYTICS_CALCULATOR_TYPES.tri;
  }

  if (href === APP_ROUTES.twrCalculator) {
    return ANALYTICS_CALCULATOR_TYPES.twr;
  }

  if (href === APP_ROUTES.performancePortfolioCalculator) {
    return ANALYTICS_CALCULATOR_TYPES.portfolioPerformance;
  }

  return undefined;
}

export {
  buildSeoPageMetadata,
  SEO_CLUSTER_ROUTES,
  SEO_PAGES,
} from './seo-page-content';
export type { SeoPageKey } from './seo-page-content';
