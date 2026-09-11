/** @fileoverview Server-rendered explanations for public performance methods. */
import {
  EditorialSources,
  type EditorialSource,
} from '@/components/seo/editorial-sources';
import { Card, CardTitle } from '@/components/ui/card';
import type { CalculatorPageKey } from './performance-calculator-page';

/** Renders the explanation and limits for the selected public method. */
export function CalculatorEducation({
  pageKey,
  sources,
}: {
  pageKey: CalculatorPageKey;
  sources: readonly EditorialSource[];
}) {
  if (pageKey === 'global') {
    return <GlobalMethodComparisonSection sources={sources} />;
  }

  if (pageKey === 'modifiedDietz') {
    return <ModifiedDietzEducationSection sources={sources} />;
  }

  if (pageKey === 'tri') {
    return <TriEducationSection sources={sources} />;
  }

  return <TwrEducationSection sources={sources} />;
}

function GlobalMethodComparisonSection({
  sources,
}: {
  sources: readonly EditorialSource[];
}) {
  const rows = [
    {
      advantage: 'Lisible avec peu de données.',
      limit: 'Reste une estimation si les mouvements sont très importants.',
      method: 'Modified Dietz',
      need: 'Mesurer la performance du portefeuille sur une période.',
      requiredData: 'Valeur initiale, valeur finale, flux datés.',
    },
    {
      advantage: 'Tient compte du moment où l’argent est investi.',
      limit: 'Peut devenir ambigu si les flux changent plusieurs fois de sens.',
      method: 'TRI/XIRR',
      need: 'Lire le rendement annualisé personnel.',
      requiredData: 'Investissements, retraits, revenus, valeur finale.',
    },
    {
      advantage:
        'Isole la performance du portefeuille des apports et retraits.',
      limit: 'Demande des valorisations autour des flux.',
      method: 'TWR',
      need: 'Neutraliser l’effet des apports et retraits.',
      requiredData: 'Valeurs avant/après flux et fins de sous-périodes.',
    },
  ];

  return (
    <section
      aria-labelledby="calculator-method-title"
      className="border-b border-border"
    >
      <div className="mx-auto w-full max-w-7xl px-6 py-12 lg:px-10 lg:py-16">
        <h2
          id="calculator-method-title"
          className="text-2xl font-semibold tracking-tight sm:text-3xl"
        >
          Quelle méthode utiliser ?
        </h2>
        <div className="mt-6 grid gap-4 lg:grid-cols-3">
          {rows.map((row) => (
            <Card key={row.method} className="px-5 py-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <CardTitle size="lg">{row.method}</CardTitle>
                <span className="rounded-full border border-app-divider-accent-soft bg-app-accent-muted px-3 py-1 text-xs font-medium text-accent">
                  Méthode
                </span>
              </div>
              <p className="mt-4 text-sm font-medium leading-6 text-foreground dark:text-white">
                {row.need}
              </p>
              <dl className="mt-5 grid gap-4 text-sm leading-6">
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-[0.14em] text-accent">
                    Données nécessaires
                  </dt>
                  <dd className="mt-1 text-muted-foreground">
                    {row.requiredData}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-[0.14em] text-accent">
                    Avantage
                  </dt>
                  <dd className="mt-1 text-muted-foreground">
                    {row.advantage}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-[0.14em] text-accent">
                    Limite
                  </dt>
                  <dd className="mt-1 text-muted-foreground">{row.limit}</dd>
                </div>
              </dl>
            </Card>
          ))}
        </div>
        <EditorialSources
          sectionTitle="Quelle méthode utiliser ?"
          sources={sources}
        />
      </div>
    </section>
  );
}

function ModifiedDietzEducationSection({
  sources,
}: {
  sources: readonly EditorialSource[];
}) {
  return (
    <StaticEducationShell
      title="Comprendre Modified Dietz"
      items={[
        'Modified Dietz estime la performance du portefeuille entre deux dates.',
        'Le calcul retire l’effet mécanique des apports et retraits du gain observé.',
        'Chaque mouvement est pondéré selon le temps passé dans la période.',
        'Un apport en début de période pèse plus qu’un apport arrivé juste avant la fin.',
      ]}
      limits={[
        'Le résultat reste une performance sur la période, pas une annualisation automatique.',
        'Le TRI répond à une autre question : le rendement annualisé de votre argent.',
      ]}
      sources={sources}
    />
  );
}

function TriEducationSection({
  sources,
}: {
  sources: readonly EditorialSource[];
}) {
  return (
    <StaticEducationShell
      title="Comprendre le TRI/XIRR"
      items={[
        'Le TRI/XIRR mesure le rendement annualisé de l’argent investi.',
        'Le calcul tient compte de la date exacte de chaque investissement, retrait, revenu et valeur finale.',
        'Les investissements sont traités comme de l’argent qui sort de votre poche.',
        'Les retraits, revenus et la valeur finale sont traités comme de l’argent récupéré.',
        'Dans Excel, la logique correspond à TRI.PAIEMENTS avec des montants datés.',
      ]}
      limits={[
        'Sur une période courte, le taux annualisé peut amplifier fortement le résultat observé.',
        'Avec plusieurs changements de signe, plusieurs TRI peuvent exister.',
      ]}
      sources={sources}
    />
  );
}

function TwrEducationSection({
  sources,
}: {
  sources: readonly EditorialSource[];
}) {
  return (
    <StaticEducationShell
      title="Comprendre le TWR"
      items={[
        'Le TWR mesure la performance du portefeuille en neutralisant les apports et retraits.',
        'La période est découpée à chaque mouvement d’argent externe.',
        'Chaque étape mesure une variation entre deux valorisations réellement connues.',
        'Les rendements des étapes sont ensuite chaînés pour obtenir la performance totale.',
        'Les valeurs autour des flux évitent de confondre marché, frais, arrondis et mouvement d’argent.',
      ]}
      limits={[
        'Sans ces valorisations, il vaut mieux afficher Modified Dietz plutôt qu’un TWR approximatif.',
      ]}
      sources={sources}
    />
  );
}

function StaticEducationShell({
  items,
  limits,
  sources,
  title,
}: {
  items: readonly string[];
  limits: readonly string[];
  sources: readonly EditorialSource[];
  title: string;
}) {
  const [leadItem, ...supportingItems] = items;
  return (
    <section
      aria-labelledby="calculator-method-title"
      className="scroll-mt-24 border-b border-border"
      id="methode"
    >
      <div className="mx-auto grid w-full max-w-7xl gap-8 px-6 py-12 lg:grid-cols-[minmax(0,0.55fr)_minmax(0,1fr)] lg:px-10 lg:py-16">
        <div>
          <h2
            id="calculator-method-title"
            className="text-2xl font-semibold tracking-tight sm:text-3xl"
          >
            {title}
          </h2>
          <p className="mt-4 max-w-prose text-lg leading-8">{leadItem}</p>
        </div>
        <div>
          <h3 className="text-lg font-semibold">Logique du calcul</h3>
          <ul className="mt-4 divide-y divide-border">
            {supportingItems.map((item) => (
              <li key={item} className="py-4 first:pt-0 last:pb-0">
                <p className="max-w-prose text-base leading-7 text-muted-foreground">
                  {item}
                </p>
              </li>
            ))}
          </ul>
          <aside className="mt-8 rounded-xl border border-border bg-muted/50 p-5">
            <h3 className="text-lg font-semibold">Limites de lecture</h3>
            <ul className="mt-3 space-y-3">
              {limits.map((item) => (
                <li
                  key={item}
                  className="text-base leading-7 text-muted-foreground"
                >
                  {item}
                </li>
              ))}
            </ul>
          </aside>
          <EditorialSources sectionTitle={title} sources={sources} />
        </div>
      </div>
    </section>
  );
}
