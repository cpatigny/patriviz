/** @fileoverview Task-by-task comparison preserving tableur flexibility and migration tradeoffs. */
import {
  FREE_START_NOTICE,
  IMPORT_CSV_PLAN_NOTICE,
} from '@/lib/billing/billing-acquisition-copy';
import type { SeoPageConfig } from './seo-page-content';
import { SeoActions, SeoSectionBody } from './seo-shared-sections';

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
        <div className="mt-8 overflow-hidden rounded-2xl border border-border">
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
                    className="px-3 py-5 font-semibold sm:px-6"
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
                  <td className="bg-accent/5 px-3 py-4 leading-6 sm:px-6">
                    {patriviz}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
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
          {config.primarySections.map((section) => (
            <div key={section.title} className="border-t border-border pt-6">
              <h3 className="text-xl font-semibold">{section.title}</h3>
              <SeoSectionBody section={section} />
            </div>
          ))}
        </div>
        <div className="mt-10">
          <SeoActions config={config} />
        </div>
      </section>
    </div>
  );
}
