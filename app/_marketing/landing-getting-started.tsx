import Link from 'next/link';
import { AnalyticsActionLink } from '@/components/analytics/analytics-action';
import {
  ANALYTICS_PUBLIC_ACTIONS,
  ANALYTICS_SOURCES,
} from '@/lib/analytics/client';
import { APP_ROUTES } from '@/lib/constants/routes';

const useCaseLinks = [
  {
    href: APP_ROUTES.wealthTracking,
    title: 'Suivi de patrimoine',
  },
  {
    href: APP_ROUTES.manualWealthTracking,
    title: 'Suivi de patrimoine manuel',
  },
  {
    href: APP_ROUTES.noBankConnectionWealthTracking,
    title: 'Sans connexion bancaire',
  },
  {
    href: APP_ROUTES.excelAlternativeWealthTracking,
    title: 'Alternative à Excel',
  },
  {
    href: APP_ROUTES.stockPortfolioTracking,
    title: 'Suivi portefeuille bourse',
  },
] as const;

/** Shows a progressive start, with optional history and contextual public guides. */
export function LandingGettingStarted(): React.JSX.Element {
  return (
    <section
      id="usages"
      className="scroll-mt-24 border-y border-border bg-card"
    >
      <div className="mx-auto max-w-7xl px-6 py-16 lg:px-10 lg:py-20">
        <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
          <div>
            <h2 className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
              Pas besoin de reconstruire des années d’historique.
            </h2>
            <p className="mt-5 text-lg leading-8 text-muted-foreground">
              Commencez là où vous en êtes. Vous décidez ensuite jusqu’où aller
              dans le détail.
            </p>
          </div>
          <ol
            aria-label="Démarrer progressivement"
            className="divide-y divide-border"
          >
            <li className="pb-6">
              <h3 className="text-lg font-semibold">
                1. Ajoutez un premier compte
              </h3>
              <p className="mt-2 leading-7 text-muted-foreground">
                Décrivez un PEA, un CTO, une assurance-vie ou une autre
                enveloppe que vous possédez déjà. Patriviz n’ouvre ni ne
                connecte de compte financier.
              </p>
            </li>
            <li className="py-6">
              <h3 className="text-lg font-semibold">
                2. Renseignez sa situation actuelle
              </h3>
              <p className="mt-2 leading-7 text-muted-foreground">
                Ajoutez les supports et les valeurs dont vous disposez. Vous
                obtenez un premier point de repère, sans prétendre reconstituer
                la performance passée.
              </p>
            </li>
            <li className="pt-6">
              <h3 className="text-lg font-semibold">
                3. Enrichissez à votre rythme
              </h3>
              <p className="mt-2 leading-7 text-muted-foreground">
                Complétez les opérations et les valorisations si elles sont
                utiles à votre suivi. L’historique reste facultatif au démarrage
                et les imports CSV Patriviz peuvent faciliter la saisie.
              </p>
              <Link
                href={APP_ROUTES.portfolioCsvImport}
                className="mt-2 inline-block py-2 font-semibold text-accent underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Préparer un import CSV
              </Link>
            </li>
          </ol>
        </div>
        <nav
          aria-label="Guides pour votre suivi"
          className="mt-12 border-t border-border pt-8"
        >
          <p className="text-sm text-muted-foreground">
            Pour choisir votre façon de suivre
          </p>
          <ul className="mt-3 flex flex-wrap gap-x-7 gap-y-2">
            {useCaseLinks.map(({ href, title }) => (
              <li key={href}>
                <AnalyticsActionLink
                  action={ANALYTICS_PUBLIC_ACTIONS.ctaClicked}
                  destinationPathname={href}
                  href={href}
                  pathname={APP_ROUTES.home}
                  source={ANALYTICS_SOURCES.landing}
                  className="inline-block py-2 text-sm font-semibold text-foreground underline decoration-border underline-offset-4 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {title}
                </AnalyticsActionLink>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </section>
  );
}
