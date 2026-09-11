/** @fileoverview Task-by-task comparison preserving tableur flexibility and migration tradeoffs. */
import {
  FREE_START_NOTICE,
  IMPORT_CSV_PLAN_NOTICE,
} from '@/lib/billing/billing-acquisition-copy';
import { EXCEL_START_STEPS, type SeoPageConfig } from './seo-page-content';
import { SeoActions, SeoSectionBody } from './seo-shared-sections';
import { SeoExcelPreview } from './seo-excel-preview';

const COMPARISON = [
  ['Personnalisation', 'Très élevée', 'Structure prédéfinie'],
  ['Formules', 'À créer et maintenir', 'Calculs intégrés'],
  ['Historique', 'À organiser', 'Structuré par comptes et dates'],
  ['Multi-comptes', 'À modéliser', 'Prévu nativement'],
  ['Graphiques', 'À construire', 'Générés à partir des données renseignées'],
  [
    'Import CSV',
    'À adapter à votre fichier',
    `Modèles Patriviz et contrôle des lignes. ${IMPORT_CSV_PLAN_NOTICE}`,
  ],
  ['Coût', 'Selon le tableur et la licence', 'Gratuit puis plans payants'],
] as const;

/**
 * Compares concrete tasks rather than presenting one product as universally better.
 * @param props Preserved editorial configuration for the tableur comparison.
 * @returns A semantic comparison table followed by migration guidance.
 */
export function SeoComparisonLayout({ config }: { config: SeoPageConfig }) {
  const migration = config.primarySections.find(
    (section) => section.label === 'Migration',
  );
  return (
    <div data-seo-layout={config.layout}>
      <section className="mx-auto max-w-7xl px-6 py-10 lg:px-10 lg:py-12">
        <h1 className="max-w-5xl text-balance text-3xl font-semibold leading-tight tracking-tight sm:text-4xl lg:text-5xl">
          {config.hero.title}
        </h1>
        <p className="mt-5 max-w-3xl text-lg leading-8 text-muted-foreground">
          {config.hero.subtitle}
        </p>
        <div className="mt-6">
          <SeoActions config={config} />
          <p className="mt-3 max-w-prose text-sm leading-6 text-muted-foreground">
            {FREE_START_NOTICE} Démarrez en saisie manuelle.{' '}
            {IMPORT_CSV_PLAN_NOTICE}
          </p>
        </div>
      </section>
      <SeoExcelPreview />
      <section
        aria-labelledby="excel-comparison-title"
        className="mx-auto max-w-7xl px-6 py-12 lg:px-10 lg:py-16"
      >
        <h2
          id="excel-comparison-title"
          className="text-2xl font-semibold tracking-tight sm:text-3xl"
        >
          Ce qui change au quotidien
        </h2>
        <p className="mt-4 max-w-prose leading-7 text-muted-foreground">
          La liberté du tableur ou un cadre prêt pour le suivi : comparez selon
          vos usages.
        </p>
        <div className="mt-8 hidden overflow-hidden rounded-2xl border border-border md:block">
          <table className="w-full table-fixed border-collapse text-sm sm:text-base">
            <caption className="sr-only">
              Comparer les usages : Excel et Patriviz
            </caption>
            <thead className="bg-card text-left">
              <tr>
                {['Usage', 'Excel / Sheets', 'Patriviz'].map((heading) => (
                  <th
                    key={heading}
                    scope="col"
                    className={
                      heading === 'Patriviz'
                        ? 'bg-app-accent-muted px-6 py-5 font-semibold text-accent'
                        : 'px-6 py-5 font-semibold'
                    }
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {COMPARISON.map(([task, excel, patriviz]) => (
                <tr key={task}>
                  <th
                    scope="row"
                    aria-label={task}
                    className="px-3 py-4 text-left font-medium hyphens-manual sm:px-6"
                  >
                    {task === 'Personnalisation'
                      ? 'Personnali\u00adsation'
                      : task}
                  </th>
                  <td className="px-3 py-4 leading-6 text-muted-foreground sm:px-6">
                    {excel}
                  </td>
                  <td className="bg-app-accent-muted/50 px-3 py-4 leading-6 sm:px-6">
                    {patriviz}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <dl
          aria-label="Comparatif Excel et Patriviz sur mobile"
          className="mt-8 divide-y divide-border border-y border-border md:hidden"
        >
          {COMPARISON.map(([task, excel, patriviz]) => (
            <div key={task} className="py-5">
              <dt className="mb-3 font-semibold">{task}</dt>
              <dd className="grid grid-cols-2 gap-4 text-sm leading-6">
                <div>
                  <span className="mb-1 block font-medium">Excel / Sheets</span>
                  <p className="text-muted-foreground">{excel}</p>
                </div>
                <div>
                  <span className="mb-1 block font-semibold text-accent">
                    Patriviz
                  </span>
                  <p>{patriviz}</p>
                </div>
              </dd>
            </div>
          ))}
        </dl>
        <ul className="mt-6 grid gap-3 text-sm leading-6 text-muted-foreground sm:grid-cols-3">
          {config.highlights.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>
      <section className="mx-auto max-w-7xl px-6 pb-14 lg:px-10">
        <h2 className="text-2xl font-semibold sm:text-3xl">
          {config.sectionIntro.title}
        </h2>
        <p className="mt-4 max-w-prose leading-7 text-muted-foreground">
          {config.sectionIntro.body}
        </p>
        <div className="mt-8 grid gap-x-12 gap-y-8 lg:grid-cols-2">
          {config.primarySections
            .filter(
              (section) =>
                section.label === 'Excel' || section.label === 'Patriviz',
            )
            .map((section) => (
              <div key={section.title} className="border-t border-border pt-6">
                <h3 className="text-xl font-semibold">{section.title}</h3>
                <SeoSectionBody section={section} />
              </div>
            ))}
        </div>
      </section>
      <section
        aria-labelledby="excel-start-title"
        className="border-y border-border bg-app-accent-muted/50"
      >
        <div className="mx-auto max-w-7xl px-6 py-12 lg:px-10 lg:py-16">
          <h2
            id="excel-start-title"
            className="text-balance text-2xl font-semibold tracking-tight sm:text-3xl"
          >
            {migration?.title}
          </h2>
          <p className="mt-4 max-w-prose leading-7 text-muted-foreground">
            {migration?.body}
          </p>
          <ol
            aria-label="Passer d’Excel à Patriviz"
            className="mt-8 grid gap-8 lg:grid-cols-3"
          >
            {EXCEL_START_STEPS.map((step, index) => (
              <li key={step.title} className="border-t border-accent/30 pt-5">
                <span
                  aria-hidden="true"
                  className="text-3xl font-semibold tabular-nums text-accent"
                >
                  {index + 1}
                </span>
                <h3 className="mt-4 text-lg font-semibold">{step.title}</h3>
                <p className="mt-3 text-sm leading-7 text-muted-foreground">
                  {step.body}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>
      {config.primarySections
        .filter((section) => section.label === 'Limites')
        .map((section) => (
          <section
            key={section.title}
            className="mx-auto grid max-w-7xl gap-4 px-6 py-12 lg:grid-cols-[0.6fr_1fr] lg:gap-12 lg:px-10"
          >
            <h2 className="text-2xl font-semibold">{section.title}</h2>
            <p className="max-w-prose leading-7 text-muted-foreground">
              {section.body}
            </p>
          </section>
        ))}
    </div>
  );
}

/** Offers the first step after the FAQ, with the same destinations and eligibility notice. */
export function SeoComparisonClosing({ config }: { config: SeoPageConfig }) {
  return (
    <section
      aria-labelledby="excel-closing-title"
      className="border-b border-border bg-app-accent-muted/50"
    >
      <div className="mx-auto max-w-7xl px-6 py-12 lg:px-10 lg:py-16">
        <h2
          id="excel-closing-title"
          className="text-balance text-2xl font-semibold tracking-tight sm:text-3xl"
        >
          Votre premier compte, une première vue d’ensemble.
        </h2>
        <p className="mb-6 mt-4 max-w-prose leading-7 text-muted-foreground">
          {FREE_START_NOTICE} Commencez en saisie manuelle, après création de
          votre compte. {IMPORT_CSV_PLAN_NOTICE}
        </p>
        <SeoActions config={config} />
      </div>
    </section>
  );
}
