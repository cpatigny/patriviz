/** @fileoverview Static fictitious valuation update, with all dependent totals derived together. */
import { ArrowDown, ArrowRight } from 'lucide-react';
import { LANDING_PREVIEW } from './landing-preview-data';

const euros = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
});
const UPDATED_ACCOUNT = {
  label: 'Livret',
  previousValue: 12500,
  value: 13000,
  previousDate: '15 avril 2025',
  date: '15 mai 2025',
};
const delta = UPDATED_ACCOUNT.value - UPDATED_ACCOUNT.previousValue;
const previousTotal = LANDING_PREVIEW.ending - delta;

/** Explains an update with labeled read-only values instead of an imitation input form. */
export function SeoManualPreview() {
  return (
    <section
      aria-labelledby="manual-preview-title"
      className="border-y border-border bg-app-accent-muted/40"
    >
      <div className="mx-auto max-w-7xl px-6 py-12 lg:px-10 lg:py-16">
        <h2
          id="manual-preview-title"
          className="text-balance text-2xl font-semibold tracking-tight sm:text-3xl"
        >
          Une nouvelle valorisation, une vue d’ensemble à jour
        </h2>
        <p className="mt-4 max-w-3xl leading-7 text-muted-foreground">
          Lors de votre revue, vous relevez le nouveau solde d’un compte et
          renseignez sa date. Voici comment cette valorisation se retrouve dans
          votre suivi.
        </p>
        <p className="mt-3 text-sm text-muted-foreground">
          Exemple fictif · les autres comptes restent inchangés.
        </p>
        <div className="mt-8 grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:gap-10">
          <div className="rounded-2xl border border-border bg-card p-5 sm:p-6">
            <h3 className="text-lg font-semibold">
              La valeur que vous renseignez
            </h3>
            <dl className="mt-5 divide-y divide-border">
              {[
                ['Compte', UPDATED_ACCOUNT.label],
                ['Date de valorisation', UPDATED_ACCOUNT.date],
                ['Nouveau solde', euros.format(UPDATED_ACCOUNT.value)],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="flex flex-wrap items-baseline justify-between gap-3 py-4"
                >
                  <dt className="text-sm text-muted-foreground">{label}</dt>
                  <dd className="font-medium tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-sm leading-6 text-muted-foreground">
              Dernier solde renseigné :{' '}
              {euros.format(UPDATED_ACCOUNT.previousValue)} au{' '}
              {UPDATED_ACCOUNT.previousDate}.
            </p>
          </div>
          <div aria-hidden="true" className="flex justify-center text-accent">
            <ArrowRight className="hidden size-7 lg:block" />
            <ArrowDown className="size-7 lg:hidden" />
          </div>
          <div>
            <h3 className="text-lg font-semibold">
              Ce que vous retrouvez dans Patriviz
            </h3>
            <dl className="mt-5 divide-y divide-border border-y border-border">
              <div className="flex flex-wrap items-baseline justify-between gap-3 py-5">
                <dt>Valeur du livret</dt>
                <dd className="font-mono text-2xl font-semibold tabular-nums">
                  {euros.format(UPDATED_ACCOUNT.value)}
                </dd>
              </div>
              <div className="py-5">
                <dt className="text-sm">Patrimoine total actualisé</dt>
                <dd className="mt-3 font-mono text-4xl font-semibold tabular-nums">
                  {euros.format(LANDING_PREVIEW.ending)}
                </dd>
              </div>
            </dl>
            <p className="mt-5 text-sm leading-7 text-muted-foreground">
              Le total passe de{' '}
              <span className="font-mono text-foreground">
                {euros.format(previousTotal)}
              </span>{' '}
              à{' '}
              <span className="font-mono text-foreground">
                {euros.format(LANDING_PREVIEW.ending)}
              </span>
              , soit une variation de{' '}
              <span className="font-semibold text-accent">
                +{euros.format(delta)}
              </span>
              . L’historique conserve les deux valorisations.
            </p>
          </div>
        </div>
        <p className="mt-8 max-w-3xl text-sm leading-6 text-muted-foreground">
          Une variation de solde ne suffit pas à calculer une performance.
          Renseignez aussi les versements et retraits pour expliquer ce qui a
          changé.
        </p>
      </div>
    </section>
  );
}
