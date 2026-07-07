/**
 * @fileoverview Shared SEO landing-page rendering helpers for public Patriviz
 * acquisition pages.
 */

import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2 } from 'lucide-react';

import { PublicHeaderServer } from '@/components/app/public-header-server';
import { AnalyticsPageView } from '@/components/analytics/analytics-page-view';
import { ActionLink } from '@/components/ui/action';
import { Badge } from '@/components/ui/badge';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { JsonLdScript } from '@/components/seo/json-ld-script';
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
  const jsonLd = buildSeoPageJsonLd(config);

  return (
    <>
      <AnalyticsPageView
        event="seo_page_viewed"
        pathname={config.canonicalPath}
        source="seo"
      />
      <PublicHeaderServer />
      <main className="min-h-screen bg-background text-white">
        <JsonLdScript data={jsonLd} />
        <SeoPageLayout config={config} />
      </main>
    </>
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
  className = 'pt-6 pb-10 lg:py-14',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`mx-auto w-full max-w-7xl px-6 lg:px-10 ${className}`}>
      {children}
    </div>
  );
}

function HeroCopy({
  align = 'start',
  config,
}: {
  align?: 'center' | 'start';
  config: SeoPageConfig;
}) {
  const centeredClassName = align === 'center' ? 'mx-auto' : '';

  return (
    <div>
      <Badge
        variant="surface"
        size="pill"
        className="border-white/12 px-4 text-sm font-medium normal-case tracking-normal text-zinc-200"
      >
        {config.hero.eyebrow}
      </Badge>
      <h1
        className={`mt-6 max-w-4xl text-balance text-4xl font-semibold leading-tight tracking-tight text-white sm:text-5xl lg:text-6xl ${centeredClassName}`}
      >
        {config.hero.title}
      </h1>
      <p
        className={`mt-5 max-w-3xl text-pretty text-lg leading-8 text-zinc-300 ${centeredClassName}`}
      >
        {config.hero.subtitle}
      </p>
    </div>
  );
}

function HeroActions({ config }: { config: SeoPageConfig }) {
  return (
    <div className="mt-8 flex flex-col gap-3 sm:flex-row">
      <ActionLink
        href={APP_ROUTES.home}
        variant="primary"
        iconEnd={<ArrowRight aria-hidden="true" className="h-4 w-4" />}
      >
        Découvrir Patriviz
      </ActionLink>
      <ActionLink href={config.secondaryAction.href} variant="surface">
        {config.secondaryAction.label}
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
          <div className="mt-4 grid gap-10 sm:mt-8 lg:grid-cols-[minmax(0,0.92fr)_minmax(20rem,0.48fr)] lg:items-end">
            <div>
              <HeroCopy config={config} />
              <HeroActions config={config} />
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
          <div className="mt-4 sm:mt-8">
            <Badge
              variant="surface"
              size="pill"
              className="border-white/12 px-4 text-sm font-medium normal-case tracking-normal text-zinc-200"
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
              <HeroActions config={config} />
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
        <PageShell className="pt-6 pb-10 lg:py-16">
          <div className="mx-auto mt-4 max-w-4xl text-center sm:mt-8">
            <HeroCopy align="center" config={config} />
            <div className="mx-auto mt-8 flex max-w-xl flex-col justify-center gap-3 sm:flex-row">
              <HeroActions config={config} />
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
          <div className="mt-4 grid gap-10 sm:mt-8 lg:grid-cols-[minmax(0,0.82fr)_minmax(20rem,0.58fr)] lg:items-center">
            <div>
              <HeroCopy config={config} />
              <HeroActions config={config} />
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

export { buildSeoPageMetadata, SEO_PAGES } from './seo-page-content';
export type { SeoPageKey } from './seo-page-content';
