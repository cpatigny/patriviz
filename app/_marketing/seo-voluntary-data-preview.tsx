/** @fileoverview A clear boundary between user-selected source data and the hosted follow-up. */
import { ArrowDown, ArrowRight } from 'lucide-react';

/** Explains which information is entered and what must be maintained by the user. */
export function SeoVoluntaryDataPreview() {
  return (
    <section
      aria-labelledby="voluntary-data-title"
      className="border-y border-border bg-app-accent-muted/40"
    >
      <div className="mx-auto max-w-7xl px-6 py-12 lg:px-10 lg:py-16">
        <h2
          id="voluntary-data-title"
          className="text-balance text-2xl font-semibold sm:text-3xl"
        >
          Vous choisissez les données, Patriviz les rassemble
        </h2>
        <p className="mt-4 max-w-prose leading-7 text-muted-foreground">
          Un relevé consulté dans votre espace financier reste une source que
          vous relisez. La mise à jour de Patriviz commence lorsque vous
          renseignez les informations utiles.
        </p>
        <div className="mt-8 grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:gap-10">
          <div className="rounded-2xl border border-border bg-card p-6">
            <h3 className="text-xl font-semibold">Ce que vous renseignez</h3>
            <ul className="mt-5 divide-y divide-border text-sm leading-6">
              {[
                'Les comptes et supports que vous voulez suivre',
                'Les montants et leurs dates de valorisation',
                'Les achats, ventes, versements et retraits utiles',
              ].map((item) => (
                <li className="py-4" key={item}>
                  {item}
                </li>
              ))}
            </ul>
            <p className="mt-4 text-sm font-medium text-accent">
              Saisie manuelle ou CSV Patriviz compatible.
            </p>
          </div>
          <div aria-hidden="true" className="flex justify-center text-accent">
            <ArrowRight className="hidden size-7 lg:block" />
            <ArrowDown className="size-7 lg:hidden" />
          </div>
          <div>
            <h3 className="text-xl font-semibold">
              Ce que votre suivi peut montrer
            </h3>
            <dl className="mt-5 divide-y divide-border">
              <div className="py-4">
                <dt className="font-semibold text-accent">
                  Une situation consolidée
                </dt>
                <dd className="mt-2 text-sm leading-6 text-muted-foreground">
                  Les dernières valeurs renseignées de vos comptes et leur
                  répartition.
                </dd>
              </div>
              <div className="py-4">
                <dt className="font-semibold text-accent">
                  Une évolution documentée
                </dt>
                <dd className="mt-2 text-sm leading-6 text-muted-foreground">
                  Un historique et des indicateurs qui dépendent des
                  valorisations et opérations ajoutées.
                </dd>
              </div>
            </dl>
          </div>
        </div>
        <div className="mt-8 grid gap-4 border-t border-border pt-6 sm:grid-cols-2 sm:gap-10">
          <p className="text-sm leading-6">
            <strong className="font-semibold">À chaque revue :</strong> vérifiez
            les soldes, ajoutez les nouvelles opérations et corrigez les écarts.
          </p>
          <p className="text-sm leading-6 text-muted-foreground">
            Sans nouvelle saisie ou import, les données restent à leur dernière
            date renseignée. L’absence de connexion bancaire ne signifie pas que
            les informations ajoutées restent uniquement sur votre appareil.
          </p>
        </div>
      </div>
    </section>
  );
}
