/** @fileoverview Guided reading of the same fictitious product preview used by the homepage. */
import { LandingProductPreview } from './landing-product-preview';

const READING_GUIDE = [
  {
    title: 'La valeur totale',
    body: 'Retrouvez vos comptes réunis à une même date. Ce montant indique ce que vous suivez, pas ce que vous avez gagné.',
  },
  {
    title: 'L’évolution dans le temps',
    body: 'Relisez les valorisations successives. Dans cet exemple, la variation comprend à la fois des apports et des gains.',
  },
  {
    title: 'La répartition',
    body: 'Identifiez le poids de chaque compte. Les montants et les couleurs correspondent à la même situation patrimoniale.',
  },
];

/** Couples a concrete dashboard example with instructions for interpreting it. */
export function SeoDashboardPreview() {
  return (
    <section
      aria-labelledby="dashboard-preview-title"
      className="border-y border-border bg-app-accent-muted/40"
    >
      <div className="mx-auto max-w-7xl px-6 py-12 lg:px-10 lg:py-16">
        <h2
          id="dashboard-preview-title"
          className="text-balance text-2xl font-semibold tracking-tight sm:text-3xl"
        >
          Un aperçu du tableau de bord, expliqué simplement
        </h2>
        <p className="mt-4 max-w-3xl leading-7 text-muted-foreground">
          Commencez par la valeur globale, puis explorez ce qui la compose et ce
          qui la fait évoluer.
        </p>
        <div className="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,0.65fr)_minmax(0,1.35fr)] lg:gap-10">
          <div className="min-w-0 lg:order-2">
            <LandingProductPreview />
          </div>
          <dl className="divide-y divide-border lg:order-1">
            {READING_GUIDE.map((item) => (
              <div key={item.title} className="py-6 first:pt-0">
                <dt className="text-lg font-semibold text-accent">
                  {item.title}
                </dt>
                <dd className="mt-3 text-sm leading-7 text-muted-foreground">
                  {item.body}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
