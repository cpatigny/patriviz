/** @fileoverview Distinct visual explanations of existing illustrative gain figures. */
const euros = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
});
const EXAMPLE = {
  value: 68000,
  cost: 55600,
  realized: 1850,
  annualPerformance: 5.8,
};

/** Keeps latent, realized and percentage measures separate, never summing them. */
export function SeoGainsPreview() {
  return (
    <section
      aria-labelledby="gains-preview-title"
      className="mt-10 border-y border-border bg-app-accent-muted/40 px-5 py-8 sm:px-8"
    >
      <h2
        id="gains-preview-title"
        className="text-balance text-2xl font-semibold sm:text-3xl"
      >
        Trois chiffres, trois questions différentes
      </h2>
      <p className="mt-3 text-sm text-muted-foreground">
        Exemple fictif · ces indicateurs ne s’additionnent pas.
      </p>
      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-12">
        <div>
          <h3 className="text-lg font-semibold">
            Sur les positions encore détenues
          </h3>
          <dl className="mt-5 divide-y divide-border">
            <div className="flex flex-wrap justify-between gap-3 py-4">
              <dt className="text-muted-foreground">Valeur actuelle</dt>
              <dd className="font-mono text-xl">
                {euros.format(EXAMPLE.value)}
              </dd>
            </div>
            <div className="flex flex-wrap justify-between gap-3 py-4">
              <dt className="text-muted-foreground">
                Coût d’achat reconstitué
              </dt>
              <dd className="font-mono text-xl">
                −{euros.format(EXAMPLE.cost)}
              </dd>
            </div>
            <div className="py-5">
              <dt>Plus-value latente</dt>
              <dd className="mt-3 font-mono text-4xl font-semibold text-accent">
                +{euros.format(EXAMPLE.value - EXAMPLE.cost)}
              </dd>
            </div>
          </dl>
          <p className="text-sm leading-6 text-muted-foreground">
            Une différence de valeur sur ce que vous détenez encore, pas un gain
            encaissé.
          </p>
        </div>
        <dl className="divide-y divide-border border-y border-border">
          <div className="py-6">
            <dt className="text-lg font-semibold">
              Sur les positions déjà vendues
            </dt>
            <dd>
              <p className="mt-3 text-sm text-muted-foreground">
                Résultat réalisé
              </p>
              <p className="mt-2 font-mono text-3xl font-semibold text-app-reliability-medium-text">
                +{euros.format(EXAMPLE.realized)}
              </p>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">
                Un résultat distinct, calculable lorsque les données des ventes
                sont suffisantes.
              </p>
            </dd>
          </div>
          <div className="py-6">
            <dt className="text-lg font-semibold">Sur une période annuelle</dt>
            <dd>
              <p className="mt-3 text-sm text-muted-foreground">
                Performance annuelle
              </p>
              <p className="mt-2 font-mono text-3xl font-semibold">
                {new Intl.NumberFormat('fr-FR', {
                  style: 'percent',
                  maximumFractionDigits: 1,
                }).format(EXAMPLE.annualPerformance / 100)}
              </p>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">
                Une mesure de rendement qui tient compte des apports et
                retraits, exprimée en pourcentage.
              </p>
            </dd>
          </div>
        </dl>
      </div>
      <p className="mt-6 max-w-prose text-sm leading-6 text-muted-foreground">
        Les données nécessaires à chaque indicateur sont différentes. Cet
        exemple ne constitue pas un calcul fiscal officiel.
      </p>
    </section>
  );
}
