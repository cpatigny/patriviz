/** @fileoverview Fictitious account consolidation derived from the public homepage dataset. */
import { ArrowDown, ArrowRight } from 'lucide-react';
import { LANDING_PREVIEW } from './landing-preview-data';

const euros = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
});
const percent = new Intl.NumberFormat('fr-FR', {
  style: 'percent',
  maximumFractionDigits: 1,
});

/** Relates each account to its share of the whole without presenting a return. */
export function SeoWealthPreview() {
  return (
    <section
      aria-labelledby="wealth-preview-title"
      className="border-y border-border bg-app-accent-muted/40"
    >
      <div className="mx-auto max-w-7xl px-6 py-12 lg:px-10 lg:py-16">
        <h2
          id="wealth-preview-title"
          className="text-balance text-2xl font-semibold tracking-tight sm:text-3xl"
        >
          Des comptes séparés, une valeur consolidée
        </h2>
        <p className="mt-4 text-sm leading-6 text-muted-foreground">
          Exemple fictif · trois comptes valorisés au 15 mai 2025
        </p>
        <div className="mt-8 grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1.2fr)] lg:gap-10">
          <dl className="divide-y divide-border rounded-2xl border border-border bg-card px-5">
            {LANDING_PREVIEW.allocation.map((account) => (
              <div
                key={account.label}
                className="flex flex-wrap items-center justify-between gap-3 py-6"
              >
                <dt className="flex items-center gap-3 font-medium">
                  <span
                    aria-hidden="true"
                    className="size-3 shrink-0 rounded-full"
                    style={{ backgroundColor: account.color }}
                  />
                  {account.label}
                </dt>
                <dd className="font-mono text-xl font-semibold tabular-nums">
                  {euros.format(account.value)}
                </dd>
              </div>
            ))}
          </dl>
          <div aria-hidden="true" className="flex justify-center text-accent">
            <ArrowRight className="hidden size-7 lg:block" />
            <ArrowDown className="size-7 lg:hidden" />
          </div>
          <div className="min-w-0">
            <dl>
              <dt className="text-base font-medium">Patrimoine total</dt>
              <dd className="mt-3 font-mono text-4xl font-semibold tabular-nums sm:text-5xl">
                {euros.format(LANDING_PREVIEW.ending)}
              </dd>
            </dl>
            <p className="mt-4 max-w-prose text-sm leading-6 text-muted-foreground">
              Somme des valeurs renseignées, avant fiscalité estimée. Ce total
              ne mesure ni un gain ni un rendement.
            </p>
            <figure className="mt-8" aria-labelledby="wealth-allocation-title">
              <figcaption id="wealth-allocation-title" className="font-medium">
                Le poids de chaque compte dans l’ensemble
              </figcaption>
              <div
                aria-hidden="true"
                className="mt-4 flex h-5 overflow-hidden rounded-lg"
              >
                {LANDING_PREVIEW.allocation.map((account) => (
                  <span
                    key={account.label}
                    style={{
                      backgroundColor: account.color,
                      width: `${(account.value / LANDING_PREVIEW.ending) * 100}%`,
                    }}
                  />
                ))}
              </div>
              <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-3 text-sm">
                {LANDING_PREVIEW.allocation.map((account) => (
                  <li
                    key={account.label}
                    className="inline-flex items-center gap-2"
                  >
                    <span
                      aria-hidden="true"
                      className="size-2 shrink-0 rounded-full"
                      style={{ backgroundColor: account.color }}
                    />
                    {account.label}
                    <span className="font-mono tabular-nums">
                      {percent.format(account.value / LANDING_PREVIEW.ending)}
                    </span>
                  </li>
                ))}
              </ul>
            </figure>
          </div>
        </div>
        <p className="mt-8 max-w-3xl text-sm leading-6 text-muted-foreground">
          Cette répartition décrit l’exemple ; elle ne constitue pas une
          allocation recommandée. Vos indicateurs dépendent des comptes et
          valorisations que vous renseignez.
        </p>
      </div>
    </section>
  );
}
