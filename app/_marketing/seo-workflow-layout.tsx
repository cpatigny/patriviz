/** @fileoverview Process-first composition: voluntary input, maintenance and tradeoffs. */
import { APP_ROUTES } from '@/lib/constants/routes';
import type { SeoPageConfig } from './seo-page-content';
import {
  SeoActions,
  SeoSectionBody,
  SeoStartNotice,
} from './seo-shared-sections';
import { SeoVoluntaryDataPreview } from './seo-voluntary-data-preview';
import { SeoManualPreview } from './seo-manual-preview';

/**
 * Presents the user-controlled sequence before detailed effort and limitations.
 * @param props Preserved editorial configuration for a manual tracking method.
 * @returns An ordered process and its maintenance tradeoffs.
 */
export function SeoWorkflowLayout({ config }: { config: SeoPageConfig }) {
  const manual = config.canonicalPath === APP_ROUTES.manualWealthTracking;
  const procedure = manual ? config.primarySections[0] : undefined;
  const maintenanceIntro = manual
    ? config.sectionIntro
    : {
        title: 'Le contrôle a une contrepartie',
        body: 'Vous choisissez ce qui entre dans votre suivi. Vous restez aussi responsable de sa mise à jour.',
      };
  const steps = procedure?.items ?? [
    'Choisir les comptes et données à suivre.',
    'Saisir les informations ou choisir un CSV Patriviz.',
    'Vérifier les données et relire la vue consolidée.',
  ];
  return (
    <div data-seo-layout={config.layout}>
      <section className="mx-auto grid max-w-7xl gap-10 px-6 py-10 lg:grid-cols-[1fr_1fr] lg:px-10 lg:py-12">
        <div>
          <h1 className="text-balance text-3xl font-semibold leading-tight tracking-tight sm:text-4xl lg:text-5xl">
            {config.hero.title}
          </h1>
          <p className="mt-5 text-lg leading-8 text-muted-foreground">
            {config.hero.subtitle}
          </p>
          <div className="mt-6">
            <SeoActions config={config} accent />
            <SeoStartNotice />
          </div>
          <ul className="mt-8 space-y-3 border-t border-border pt-6 text-sm leading-6 text-muted-foreground">
            {config.highlights.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
        <div className="rounded-2xl border border-border bg-card p-6 sm:p-8">
          <h2 className="text-2xl font-semibold">
            {procedure?.title ?? config.sectionIntro.title}
          </h2>
          <ol
            aria-label="Parcours de suivi"
            className="mt-6 divide-y divide-border"
          >
            {steps.map((step, index) => (
              <li key={step} className="flex gap-5 py-5">
                <span
                  aria-hidden="true"
                  className="font-mono text-2xl text-accent"
                >
                  {index + 1}
                </span>
                <span className="pt-1 leading-7">{step}</span>
              </li>
            ))}
          </ol>
          <p className="mt-4 leading-7 text-muted-foreground">
            {procedure?.body ?? config.sectionIntro.body}
          </p>
        </div>
      </section>
      {manual ? <SeoManualPreview /> : <SeoVoluntaryDataPreview />}
      <section className="border-y border-border">
        <div className="mx-auto grid max-w-7xl gap-10 px-6 py-10 lg:grid-cols-[0.65fr_1fr] lg:px-10">
          <div>
            <h2 className="text-2xl font-semibold">{maintenanceIntro.title}</h2>
            <p className="mt-4 leading-7 text-muted-foreground">
              {maintenanceIntro.body}
            </p>
          </div>
          <div className="space-y-8">
            {config.primarySections.slice(manual ? 1 : 0).map((section) => (
              <div key={section.title}>
                <h3 className="text-xl font-semibold">{section.title}</h3>
                <SeoSectionBody section={section} />
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
