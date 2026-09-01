import Link from 'next/link';
import { ArrowRight, Equal, Plus } from 'lucide-react';
import { AnalyticsActionLink } from '@/components/analytics/analytics-action';
import {
  ANALYTICS_PUBLIC_ACTIONS,
  ANALYTICS_SOURCES,
} from '@/lib/analytics/client';
import { APP_ROUTES } from '@/lib/constants/routes';
import { LANDING_PREVIEW } from './landing-preview-data';

const euros = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
});
const pea = LANDING_PREVIEW.allocation.find(
  (account) => account.label === 'PEA',
);
if (!pea) {
  throw new Error('The landing example must include its PEA account.');
}
const peaValue = pea.value;
const supportValue = 74600;
const cashValue = peaValue - supportValue;
const variation = LANDING_PREVIEW.ending - LANDING_PREVIEW.opening;
const linkStyle =
  'inline-flex items-center gap-2 py-2 font-semibold text-accent underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

/** Connects the consolidated change to its external flows and a concrete account. */
export function LandingProofSections(): React.JSX.Element {
  return (
    <>
      <section
        id="fonctionnalites"
        aria-labelledby="reconciliation-title"
        className="mx-auto w-full max-w-[96rem] scroll-mt-24 px-6 pb-8 sm:px-8 lg:px-10"
      >
        <div className="grid gap-8 rounded-2xl border border-border bg-card px-6 py-9 sm:p-10 lg:grid-cols-[0.9fr_1.8fr] lg:gap-16">
          <div>
            <h2
              id="reconciliation-title"
              className="text-balance text-3xl font-semibold leading-tight tracking-tight sm:text-4xl"
            >
              Votre patrimoine augmente. Mais grâce à quoi ?
            </h2>
            <p className="mt-5 text-lg leading-7 text-muted-foreground">
              Distinguez vos apports de vos gains.
            </p>
          </div>
          <div className="min-w-0">
            <p className="text-sm text-muted-foreground">
              Même exemple fictif · {LANDING_PREVIEW.period}
            </p>
            <div className="mt-6 grid items-start gap-4 lg:grid-cols-[1fr_auto_1fr_auto_1fr]">
              <dl>
                <dt className="font-semibold text-accent">Variation</dt>
                <dd className="mt-2 font-mono text-2xl font-semibold tabular-nums text-accent">
                  +
                  {euros.format(
                    LANDING_PREVIEW.ending - LANDING_PREVIEW.opening,
                  )}
                </dd>
                <dd className="mt-3 text-sm leading-6 text-muted-foreground">
                  La différence entre la valeur finale et la valeur initiale.
                </dd>
                <dd
                  aria-hidden="true"
                  className="mt-5 h-2 rounded-full bg-accent"
                />
              </dl>
              <p className="text-sm font-medium text-muted-foreground lg:hidden">
                Cette variation se compose de :
              </p>
              <div
                aria-hidden="true"
                className="hidden pt-10 text-muted-foreground lg:block"
              >
                <Equal className="size-5" />
              </div>
              <dl>
                <dt className="font-semibold text-[var(--app-reliability-medium-text)]">
                  Apports nets externes
                </dt>
                <dd className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[var(--app-reliability-medium-text)]">
                  +{euros.format(LANDING_PREVIEW.externalAdditions)}
                </dd>
                <dd className="mt-3 text-sm leading-6 text-muted-foreground">
                  L’argent ajouté au patrimoine, moins les retraits.
                </dd>
                <dd
                  aria-hidden="true"
                  className="mt-5 h-2 overflow-hidden rounded-full bg-muted"
                >
                  <span
                    className="block h-full rounded-full bg-[var(--app-reliability-medium-text)]"
                    style={{
                      width: `${(LANDING_PREVIEW.externalAdditions / variation) * 100}%`,
                    }}
                  />
                </dd>
              </dl>
              <div
                aria-hidden="true"
                className="hidden pt-10 text-muted-foreground lg:block"
              >
                <Plus className="size-5" />
              </div>
              <dl>
                <dt className="font-semibold text-app-warning-text">Gains</dt>
                <dd className="mt-2 font-mono text-2xl font-semibold tabular-nums text-app-warning-text">
                  +{euros.format(LANDING_PREVIEW.gain)}
                </dd>
                <dd className="mt-3 text-sm leading-6 text-muted-foreground">
                  L’évolution restante, une fois les apports retirés.
                </dd>
                <dd
                  aria-hidden="true"
                  className="mt-5 h-2 overflow-hidden rounded-full bg-muted"
                >
                  <span
                    className="block h-full rounded-full bg-app-warning-text"
                    style={{
                      width: `${(LANDING_PREVIEW.gain / variation) * 100}%`,
                    }}
                  />
                </dd>
              </dl>
            </div>
            <p className="mt-6 border-t border-border pt-5 text-sm leading-6 text-muted-foreground">
              Un transfert entre vos comptes ne constitue pas un apport net au
              patrimoine consolidé. Une hausse de patrimoine n’est pas, à elle
              seule, un taux de performance.
            </p>
            <Link href={APP_ROUTES.calculationMethod} className={linkStyle}>
              Comprendre les calculs{' '}
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="account-story-title"
        className="mx-auto max-w-7xl px-6 py-16 lg:px-10 lg:py-24"
      >
        <div className="grid items-start gap-10 lg:grid-cols-[1.25fr_0.85fr] lg:gap-16">
          <div className="min-w-0">
            <h2
              id="account-story-title"
              className="max-w-xl text-balance text-3xl font-semibold tracking-tight sm:text-4xl"
            >
              Derrière un total, retrouvez ce que vous détenez.
            </h2>
            <div className="mt-8 rounded-2xl border border-border bg-card p-5 sm:p-7">
              <table className="w-full text-left text-sm">
                <caption className="pb-6 text-left">
                  <span className="block text-lg font-semibold text-foreground">
                    PEA fictif · situation au 15 mai 2025
                  </span>
                  <span className="mt-2 block text-sm text-muted-foreground">
                    Un des trois comptes de la synthèse ci-dessus.
                  </span>
                </caption>
                <thead className="border-b border-border text-muted-foreground">
                  <tr>
                    <th scope="col" className="pb-3 font-medium">
                      Support ou liquidités
                    </th>
                    <th scope="col" className="pb-3 text-right font-medium">
                      Valeur
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  <tr>
                    <th scope="row" className="py-5 font-medium">
                      ETF actions
                    </th>
                    <td className="py-5 text-right font-mono tabular-nums">
                      {euros.format(supportValue)}
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" className="py-5 font-medium">
                      Liquidités
                    </th>
                    <td className="py-5 text-right font-mono tabular-nums">
                      {euros.format(cashValue)}
                    </td>
                  </tr>
                </tbody>
                <tfoot className="border-t border-border">
                  <tr>
                    <th scope="row" className="pt-5">
                      Valeur du compte
                    </th>
                    <td className="pt-5 text-right font-mono text-lg font-semibold tabular-nums">
                      {euros.format(peaValue)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
          <div className="space-y-7 lg:pt-3">
            <div>
              <h3 className="text-lg font-semibold">
                Les supports disent ce que vous détenez.
              </h3>
              <p className="mt-2 leading-7 text-muted-foreground">
                Ici, un ETF et des liquidités composent la valeur du PEA. Les
                autres enveloppes restent distinctes, sans perdre la vue
                d’ensemble.
              </p>
            </div>
            <div>
              <h3 className="text-lg font-semibold">
                Les opérations racontent le parcours.
              </h3>
              <p className="mt-2 leading-7 text-muted-foreground">
                Versements, achats, ventes : renseignez les mouvements utiles
                pour relier votre situation actuelle à son historique.
              </p>
            </div>
            <div>
              <h3 className="text-lg font-semibold">
                Les valorisations donnent les repères.
              </h3>
              <p className="mt-2 leading-7 text-muted-foreground">
                Ajoutez une valeur à une date choisie. Performance, plus-values
                et fiscalité estimée dépendent des données disponibles ; ce ne
                sont pas des conseils en investissement.
              </p>
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-2">
              <Link href={APP_ROUTES.peaTracking} className={linkStyle}>
                Le guide du PEA{' '}
                <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
              <AnalyticsActionLink
                action={ANALYTICS_PUBLIC_ACTIONS.ctaClicked}
                destinationPathname={APP_ROUTES.demo}
                href={APP_ROUTES.demo}
                pathname={APP_ROUTES.home}
                source={ANALYTICS_SOURCES.landing}
                className={linkStyle}
              >
                Voir la démo{' '}
                <ArrowRight aria-hidden="true" className="size-4" />
              </AnalyticsActionLink>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
