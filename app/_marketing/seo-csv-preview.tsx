/** @fileoverview Read-only illustration of voluntary CSV review before application. */
import { Check, CircleAlert, FileSpreadsheet } from 'lucide-react';

const CSV_STEPS = [
  [
    'Préparer le fichier',
    'Utilisez le modèle Patriviz adapté aux supports, opérations ou valorisations.',
  ],
  [
    'Prévisualiser',
    'Relisez les lignes reconnues et leur statut avant toute application.',
  ],
  [
    'Corriger',
    'Résolvez les informations manquantes et les erreurs signalées.',
  ],
  [
    'Appliquer les lignes prêtes',
    'Seules les lignes prêtes que vous appliquez alimentent votre suivi.',
  ],
] as const;

/** Shows the existing illustrative 24/2/1 preview without simulating an upload. */
export function SeoCsvPreview() {
  return (
    <section
      aria-labelledby="csv-preview-title"
      className="mt-10 rounded-2xl border border-border bg-app-accent-muted/40 p-5 sm:p-8"
    >
      <h2
        id="csv-preview-title"
        className="text-balance text-2xl font-semibold sm:text-3xl"
      >
        Du fichier à votre suivi, avec un contrôle à chaque étape
      </h2>
      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <ol
          className="divide-y divide-border"
          aria-label="Les étapes de l’import CSV"
        >
          {CSV_STEPS.map(([title, body], index) => (
            <li key={title} className="flex gap-4 py-5 first:pt-0 last:pb-0">
              <span
                aria-hidden="true"
                className="font-mono text-2xl text-accent"
              >
                {index + 1}
              </span>
              <div>
                <h3 className="font-semibold">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  {body}
                </p>
              </div>
            </li>
          ))}
        </ol>
        <div className="min-w-0 self-start rounded-xl border border-border bg-card p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <FileSpreadsheet
              aria-hidden="true"
              className="size-5 shrink-0 text-accent"
            />
            <h3 className="font-semibold">
              Exemple fictif de prévisualisation
            </h3>
          </div>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            27 lignes examinées avant application.
          </p>
          <dl className="mt-5 divide-y divide-border">
            <div className="flex items-center justify-between gap-4 py-4">
              <dt className="flex items-center gap-2 text-accent">
                <Check aria-hidden="true" className="size-4" />
                Prêtes
              </dt>
              <dd className="font-mono text-3xl font-semibold text-accent">
                24
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-4">
              <dt className="flex items-center gap-2 text-app-warning-text">
                <CircleAlert aria-hidden="true" className="size-4" />À résoudre
              </dt>
              <dd className="font-mono text-3xl font-semibold text-app-warning-text">
                2
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-4">
              <dt className="flex items-center gap-2 text-app-danger-text">
                <CircleAlert aria-hidden="true" className="size-4" />
                Erreurs
              </dt>
              <dd className="font-mono text-3xl font-semibold text-app-danger-text">
                1
              </dd>
            </div>
          </dl>
          <p className="mt-5 border-t border-border pt-5 text-sm leading-6 text-muted-foreground">
            Les lignes prêtes peuvent être appliquées. Les lignes à résoudre ou
            en erreur ne sont pas écrites tant qu’elles ne sont pas corrigées.
          </p>
        </div>
      </div>
    </section>
  );
}
