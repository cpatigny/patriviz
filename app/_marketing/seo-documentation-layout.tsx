/** @fileoverview Answer-first reading surface with real anchors and nearby examples. */
import { APP_ROUTES } from '@/lib/constants/routes';
import { IMPORT_CSV_PLAN_NOTICE } from '@/lib/billing/billing-acquisition-copy';
import type { SeoPageConfig } from './seo-page-content';
import {
  SeoActions,
  SeoEditorialAttribution,
  SeoSectionBody,
} from './seo-shared-sections';

/**
 * Keeps all subject content in a navigable article; signup follows the explanation.
 * @param props Preserved editorial configuration for CSV or capital-gains documentation.
 * @returns An answer-first article with linked sections and contextual examples.
 */
export function SeoDocumentationLayout({ config }: { config: SeoPageConfig }) {
  const csv = config.canonicalPath === APP_ROUTES.portfolioCsvImport;
  return (
    <div
      data-seo-layout={config.layout}
      className="mx-auto max-w-7xl px-6 py-10 lg:px-10 lg:py-12"
    >
      <header className="max-w-4xl">
        <h1 className="text-balance text-3xl font-semibold leading-tight tracking-tight sm:text-4xl lg:text-5xl">
          {config.hero.title}
        </h1>
        <p className="mt-5 text-lg leading-8 text-muted-foreground">
          {config.hero.subtitle}
        </p>
        {csv ? (
          <p className="mt-4 text-sm leading-6 text-muted-foreground">
            <strong className="font-semibold text-foreground">
              {IMPORT_CSV_PLAN_NOTICE}
            </strong>{' '}
            Le plan Gratuit permet de commencer avec un compte en saisie
            manuelle.
          </p>
        ) : null}
        <SeoEditorialAttribution config={config} />
      </header>
      <div className="mt-10 grid items-start gap-10 lg:grid-cols-[minmax(0,0.45fr)_minmax(0,1fr)]">
        <nav
          aria-label="Dans ce guide"
          className="border-y border-border py-5 lg:sticky lg:top-24"
        >
          <p className="mb-3 font-semibold">Dans ce guide</p>
          <ul className="space-y-1">
            {config.primarySections.map((section, index) => (
              <li key={section.title}>
                <a
                  href={`#guide-section-${index + 1}`}
                  className="block rounded-lg px-2 py-3 text-sm leading-6 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {section.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <article aria-label={config.hero.title} className="min-w-0 max-w-prose">
          <h2 className="text-2xl font-semibold">
            {config.sectionIntro.title}
          </h2>
          <p className="mt-4 leading-7 text-muted-foreground">
            {config.sectionIntro.body}
          </p>
          <ul className="mt-5 list-disc space-y-2 pl-5 leading-7 text-muted-foreground">
            {config.highlights.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          {config.primarySections.map((section, index) => (
            <section
              id={`guide-section-${index + 1}`}
              key={section.title}
              className="mt-10 scroll-mt-24 border-t border-border pt-8"
            >
              <h2 className="text-2xl font-semibold">{section.title}</h2>
              <SeoSectionBody section={section} />
              {csv && index === 2 ? (
                <aside className="mt-6 rounded-xl border border-border bg-card p-5">
                  <p className="font-semibold">
                    Exemple fictif de prévisualisation
                  </p>
                  <dl className="mt-4 grid grid-cols-3 gap-3 text-sm">
                    {[
                      ['Prêtes', '24'],
                      ['À résoudre', '2'],
                      ['Erreurs', '1'],
                    ].map(([label, count]) => (
                      <div key={label}>
                        <dt className="text-muted-foreground">{label}</dt>
                        <dd className="mt-2 font-mono text-2xl">{count}</dd>
                      </div>
                    ))}
                  </dl>
                  <p className="mt-4 text-sm leading-6 text-muted-foreground">
                    Les lignes prêtes peuvent être appliquées. Les lignes à
                    résoudre ou en erreur ne sont pas écrites tant qu’elles ne
                    sont pas corrigées.
                  </p>
                </aside>
              ) : null}
              {!csv && index === 3 ? (
                <p className="mt-5 text-sm text-muted-foreground">
                  Exemple fictif, sans valeur de conseil financier ou fiscal.
                </p>
              ) : null}
            </section>
          ))}
          <div className="mt-10 border-t border-border pt-8">
            <SeoActions config={config} />
          </div>
        </article>
      </div>
    </div>
  );
}
