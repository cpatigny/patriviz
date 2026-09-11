/** @fileoverview One fictitious dataset shown as a spreadsheet and a Patriviz summary. */
import { ArrowDown, ArrowRight } from 'lucide-react';
import { LANDING_PREVIEW } from './landing-preview-data';
import { LandingProductPreview } from './landing-product-preview';

const euros = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
});

/** Shows identical account balances and history using the existing homepage example. */
export function SeoExcelPreview() {
  return (
    <section
      aria-labelledby="excel-preview-title"
      className="border-y border-border bg-app-accent-muted/40"
    >
      <div className="mx-auto max-w-7xl px-6 py-12 lg:px-10 lg:py-16">
        <h2
          id="excel-preview-title"
          className="text-balance text-2xl font-semibold tracking-tight sm:text-3xl"
        >
          Les mêmes données. Une autre lecture de votre patrimoine.
        </h2>
        <p className="mt-4 max-w-3xl leading-7 text-muted-foreground">
          Dans le tableur, vous organisez les cellules et les formules. Dans
          Patriviz, les données renseignées alimentent une vue d’ensemble, une
          répartition et un historique.
        </p>
        <div className="mt-8 grid items-start gap-5 lg:grid-cols-[minmax(0,0.8fr)_auto_minmax(0,1.2fr)] lg:gap-4">
          <div className="min-w-0">
            <h3 className="mb-4 text-lg font-semibold">
              Votre suivi dans un tableur
            </h3>
            <div className="overflow-hidden rounded-2xl border border-border bg-background">
              <div className="border-b border-border bg-muted px-4 py-3 text-sm text-muted-foreground">
                Patrimoine · Exemple fictif
              </div>
              <table className="w-full table-fixed border-collapse text-sm">
                <caption className="px-4 py-4 text-left font-medium">
                  Soldes au 15 mai 2025
                </caption>
                <colgroup>
                  <col className="w-3/5" />
                  <col className="w-2/5" />
                </colgroup>
                <thead className="bg-muted text-left">
                  <tr>
                    <th
                      scope="col"
                      className="border-y border-r border-border px-4 py-3 font-medium"
                    >
                      Compte
                    </th>
                    <th
                      scope="col"
                      className="border-y border-border px-4 py-3 text-right font-medium"
                    >
                      Valeur
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {LANDING_PREVIEW.allocation.map((account) => (
                    <tr key={account.label}>
                      <th
                        scope="row"
                        className="border-r border-border px-4 py-3 text-left font-normal"
                      >
                        {account.label}
                      </th>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums">
                        {euros.format(account.value)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t border-border bg-muted font-semibold">
                  <tr>
                    <th
                      scope="row"
                      className="border-r border-border px-4 py-3 text-left"
                    >
                      Total
                    </th>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums">
                      {euros.format(LANDING_PREVIEW.ending)}
                    </td>
                  </tr>
                </tfoot>
              </table>
              <table className="w-full table-fixed border-collapse text-sm">
                <caption className="border-t border-border px-4 py-4 text-left font-medium">
                  Historique du total
                </caption>
                <colgroup>
                  <col className="w-3/5" />
                  <col className="w-2/5" />
                </colgroup>
                <thead className="bg-muted text-left">
                  <tr>
                    <th
                      scope="col"
                      className="border-y border-r border-border px-4 py-3 font-medium"
                    >
                      Date
                    </th>
                    <th
                      scope="col"
                      className="border-y border-border px-4 py-3 text-right font-medium"
                    >
                      Patrimoine
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {LANDING_PREVIEW.points.map((point) => (
                    <tr key={point.date}>
                      <th
                        scope="row"
                        className="border-r border-border px-4 py-2 text-left font-normal text-muted-foreground"
                      >
                        {point.date}
                      </th>
                      <td className="whitespace-nowrap px-4 py-2 text-right font-mono tabular-nums">
                        {euros.format(point.value)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div
            aria-hidden="true"
            className="flex justify-center text-accent lg:pt-48"
          >
            <ArrowRight className="hidden size-6 lg:block" />
            <ArrowDown className="size-6 lg:hidden" />
          </div>
          <div className="min-w-0">
            <h3 className="mb-4 text-lg font-semibold text-accent">
              Votre vue dans Patriviz
            </h3>
            <LandingProductPreview />
          </div>
        </div>
        <p className="mt-6 max-w-3xl text-sm leading-6 text-muted-foreground">
          Exemple fictif, identique des deux côtés. Cette illustration ne
          représente pas un import automatique de fichier Excel : vous pouvez
          saisir vos données ou utiliser les modèles CSV Patriviz avec Essentiel
          ou Pro.
        </p>
      </div>
    </section>
  );
}
