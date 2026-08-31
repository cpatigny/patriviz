/**
 * @fileoverview Account SEO composition: an illustrative position table, nearby
 * explanations and progressive onboarding of an existing financial account.
 * The approved PEA composition supplies proportions; existing Manrope, routes,
 * factual copy, analytics contracts and both theme palettes remain authoritative.
 */
import { ArrowRight } from 'lucide-react';

import { AnalyticsTrackedActionLink } from '@/components/analytics/analytics-action';
import { Card } from '@/components/ui/card';
import { ANALYTICS_SOURCES } from '@/lib/analytics/client';
import { APP_ROUTES } from '@/lib/constants/routes';

import type { SeoPageConfig } from './seo-page-content';
import {
  getCalculatorAnalyticsType,
  getPrimaryAction,
  getPublicActionForHref,
} from './seo-shared-sections';

type AccountExample = {
  name: string;
  title: string;
  hero?: Pick<SeoPageConfig['hero'], 'title' | 'subtitle'>;
  onboarding: string;
  supports: readonly [string, string, string];
  explanation?: readonly [
    readonly [string, string],
    readonly [string, string],
    readonly [string, string],
  ];
};

const ACCOUNT_EXAMPLES: Readonly<Record<string, AccountExample>> = {
  [APP_ROUTES.peaTracking]: {
    name: 'PEA',
    title: 'PEA principal',
    hero: {
      title: 'Votre PEA, au-delà du solde.',
      subtitle:
        'Titres, versements et plus-values : suivez votre PEA sans connexion bancaire.',
    },
    onboarding: 'Votre PEA existe déjà ?',
    supports: ['ETF Monde', 'ETF Europe', 'Actions françaises'],
  },
  [APP_ROUTES.ctoTracking]: {
    name: 'CTO',
    title: 'Compte-titres',
    onboarding: 'Votre CTO existe déjà ?',
    supports: ['Actions internationales', 'ETF Europe', 'Actions françaises'],
    explanation: [
      [
        'Des positions dans votre CTO',
        'Actions et ETF restent rattachés au compte-titres. Les liquidités suivies sont ajoutées séparément si vous le souhaitez.',
      ],
      [
        'Achats, ventes et dividendes',
        'Les opérations documentent le coût des titres et les mouvements du compte. Une vente ne se confond pas avec un retrait.',
      ],
      [
        'Des résultats distincts',
        'La plus-value latente concerne les positions détenues. Le résultat des ventes dépend des données disponibles et ne remplace pas une déclaration fiscale.',
      ],
    ],
  },
  [APP_ROUTES.assuranceVieTracking]: {
    name: 'assurance-vie',
    title: 'Contrat d’assurance-vie',
    onboarding: 'Vos contrats existent déjà ?',
    supports: [
      'Fonds euros',
      'Unités de compte actions',
      'Unités de compte obligataires',
    ],
    explanation: [
      [
        'Fonds euros et unités de compte',
        'Les supports restent rattachés à leur contrat. Leurs dernières valorisations renseignées permettent de relire la répartition.',
      ],
      [
        'Versements et arbitrages',
        'Un versement alimente le contrat ; un arbitrage modifie les supports. Le coût reconstitué des supports ne représente pas le total des versements.',
      ],
      [
        'Valeur et fiscalité distinctes',
        'La plus-value latente n’est pas un rachat. La fiscalité estimée du contrat dépend d’autres données et reste une estimation.',
      ],
    ],
  },
  [APP_ROUTES.stockPortfolioTracking]: {
    name: 'portefeuille boursier',
    title: 'Positions boursières',
    onboarding: 'Vos comptes existent déjà ?',
    supports: [
      'ETF Monde · PEA',
      'Actions Europe · CTO',
      'Actions françaises · PEA',
    ],
  },
};

// Literal illustrative values, never sourced from authenticated portfolio data.
const POSITION_VALUES = [
  { value: '18 000 €', gain: '+3 000 €' },
  { value: '8 400 €', gain: '+900 €' },
  { value: '6 000 €', gain: '+500 €' },
] as const;

/**
 * Presents a known account intent without loading financial runtime services.
 * @param props Preserved editorial content for the selected account page.
 * @returns A server-rendered account example and its subject-specific guidance.
 * @throws Error when called with a non-account configuration.
 */
export function SeoAccountLayout({ config }: { config: SeoPageConfig }) {
  const example = ACCOUNT_EXAMPLES[config.canonicalPath];
  const primaryAction = getPrimaryAction(config.canonicalPath);
  const assuranceVie = config.canonicalPath === APP_ROUTES.assuranceVieTracking;
  const explanation = example?.explanation ?? [
    [
      'Ce que vous détenez',
      'Vos supports et leurs dernières valorisations renseignées.',
    ],
    ['Ce que vous avez investi', 'Le coût des titres n’est pas un versement.'],
    [
      'Ce que vous avez gagné',
      'Une plus-value latente n’est ni encaissée ni une performance annuelle.',
    ],
  ];

  if (!example) {
    throw new Error(
      'Account SEO layout requires a registered account example.',
    );
  }

  return (
    <div data-seo-layout={config.layout}>
      <section className="mx-auto max-w-7xl px-6 pb-8 pt-10 text-center lg:px-10 lg:pt-12">
        <h1 className="mx-auto max-w-6xl text-balance text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl lg:text-7xl">
          {example.hero?.title ?? config.hero.title}
        </h1>
        <p className="mx-auto mt-5 max-w-4xl text-pretty text-lg leading-8 text-muted-foreground">
          {example.hero?.subtitle ?? config.hero.subtitle}
        </p>
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <AnalyticsTrackedActionLink
            action={getPublicActionForHref(primaryAction.href)}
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
      </section>

      <section
        aria-label={`Comprendre un exemple de ${example.name}`}
        className="mx-auto grid max-w-7xl gap-8 px-6 lg:grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)] lg:px-10"
      >
        <Card className="min-w-0 self-start overflow-hidden rounded-2xl">
          <div className="grid gap-6 p-5 sm:grid-cols-[1fr_2fr] sm:p-6">
            <div>
              <p className="text-sm text-muted-foreground">
                Exemple fictif · {example.name}
              </p>
              <h2 className="mt-3 text-xl font-semibold">{example.title}</h2>
            </div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">
              <div>
                <dt className="text-sm text-muted-foreground">
                  {assuranceVie ? 'Valeur des supports' : 'Valeur des titres'}
                </dt>
                <dd className="mt-2 whitespace-nowrap font-mono text-xl font-semibold tabular-nums">
                  32 400 €
                </dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">
                  {assuranceVie ? 'Coût des supports' : 'Coût des titres'}
                </dt>
                <dd className="mt-2 whitespace-nowrap font-mono text-xl font-semibold tabular-nums">
                  28 000 €
                </dd>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <dt className="text-sm text-muted-foreground">
                  Plus-value latente
                </dt>
                <dd className="mt-2 whitespace-nowrap font-mono text-xl font-semibold tabular-nums text-accent">
                  +4 400 €
                </dd>
              </div>
            </dl>
          </div>
          <table className="w-full table-fixed border-collapse text-sm sm:text-base">
            <caption className="sr-only">
              Exemple fictif de positions {example.name}
            </caption>
            <thead className="border-y border-border text-left text-xs text-muted-foreground sm:text-sm">
              <tr>
                <th
                  scope="col"
                  className="w-[38%] px-4 py-4 font-medium sm:px-6"
                >
                  Support
                </th>
                <th scope="col" className="px-2 py-4 text-right font-medium">
                  Valeur
                </th>
                <th
                  scope="col"
                  className="px-4 py-4 text-right font-medium sm:px-6"
                >
                  Plus-value latente
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {POSITION_VALUES.map((position, index) => (
                <tr key={example.supports[index]}>
                  <th
                    scope="row"
                    className="px-4 py-5 text-left font-medium sm:px-6"
                  >
                    {example.supports[index]}
                  </th>
                  <td className="whitespace-nowrap px-2 py-5 text-right font-mono tabular-nums">
                    {position.value}
                  </td>
                  <td className="whitespace-nowrap px-4 py-5 text-right font-mono tabular-nums text-accent sm:px-6">
                    {position.gain}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <div className="divide-y divide-border">
          {explanation.map(([title, body], index) => (
            <div
              key={title}
              className={
                index === 0 ? 'pb-5 pt-2' : index === 1 ? 'py-5' : 'pt-5'
              }
            >
              <h3 className="text-xl font-semibold">{title}</h3>
              <p className="mt-3 leading-7 text-muted-foreground">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <section
        aria-labelledby="account-start-heading"
        className="mx-auto max-w-7xl px-6 py-8 lg:px-10"
      >
        <div className="grid gap-8 rounded-2xl border border-accent/20 bg-accent/5 p-6 lg:grid-cols-[1fr_1.7fr] lg:p-8 dark:bg-accent/10">
          <div>
            <h2 id="account-start-heading" className="text-2xl font-semibold">
              {example.onboarding}
            </h2>
            <p className="mt-4 leading-7 text-muted-foreground">
              Commencez par vos positions actuelles. Complétez l’historique à
              votre rythme.
            </p>
          </div>
          <ol className="grid gap-6 sm:grid-cols-3">
            {[
              [
                'Ajouter le compte',
                'Ajoutez votre compte existant dans Patriviz, sans connexion bancaire.',
              ],
              [
                'Renseigner les supports',
                'Indiquez vos supports et les quantités détenues.',
              ],
              [
                'Saisir leur valeur',
                'Renseignez une valorisation datée. Enrichissez ensuite les opérations.',
              ],
            ].map(([title, body], index) => (
              <li key={title}>
                <span
                  className="font-mono text-2xl font-semibold text-accent"
                  aria-hidden="true"
                >
                  {index + 1}
                </span>
                <h3 className="mt-2 font-semibold">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  {body}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 pb-14 pt-6 lg:px-10 lg:pb-16">
        <div className="grid gap-8 border-t border-border pt-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <div>
            <h2 className="text-balance text-2xl font-semibold sm:text-3xl">
              {config.sectionIntro.title}
            </h2>
            <p className="mt-4 leading-7 text-muted-foreground">
              {config.sectionIntro.body}
            </p>
            <p className="mt-4 leading-7 text-muted-foreground">
              Dans cet exemple, la somme des trois lignes donne la valeur des
              {assuranceVie ? ' supports' : ' titres'}. Le coût dépend des
              opérations renseignées et reste distinct des versements sur le
              compte. La différence entre valeur et coût donne la plus-value
              latente.
            </p>
            <ul className="mt-6 grid gap-3 text-sm leading-6 text-muted-foreground">
              {config.highlights.map((highlight) => (
                <li key={highlight}>{highlight}</li>
              ))}
            </ul>
          </div>
          <div className="grid gap-8">
            {config.primarySections.map((section) => (
              <div key={section.title}>
                <h3 className="text-xl font-semibold">{section.title}</h3>
                <p className="mt-3 max-w-prose leading-7 text-muted-foreground">
                  {section.body}
                </p>
                {section.items ? (
                  <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-6 text-muted-foreground">
                    {section.items.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
