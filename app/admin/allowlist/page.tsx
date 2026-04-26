import {
  ArrowLeft,
  CalendarClock,
  FileText,
  Sparkles,
  ShieldCheck,
  UserRoundCheck,
} from 'lucide-react';

import { auth } from '@/auth';
import { ActionLink } from '@/components/ui/action';
import { requireAdminAccess } from '@/lib/auth/admin';
import { listAllowlistEntries } from '@/lib/auth/allowlist-admin-repository';
import { APP_ROUTES } from '@/lib/constants/routes';

import { AddAllowlistEntryForm } from './add-allowlist-entry-form';

function formatAdminDate(date: Date) {
  return new Intl.DateTimeFormat('fr-FR', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export default async function AdminAllowlistPage() {
  const session = await auth();
  await requireAdminAccess(session?.user?.email);
  const entries = await listAllowlistEntries();

  return (
    <main className="min-h-screen bg-app-page text-white">
      <div className="mx-auto flex min-h-screen w-full max-w-7xl flex-col gap-8 px-6 py-6 lg:gap-10 lg:px-10 lg:py-10">
        <header className="flex flex-col gap-6 border-b border-app-border pb-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-3xl space-y-4">
            <div className="space-y-2">
              <p className="text-app-accent text-xs font-semibold uppercase tracking-[0.18em]">
                Administration
              </p>
              <h1 className="text-balance text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                Comptes autorisés
              </h1>
            </div>
            <p className="max-w-2xl text-sm leading-7 text-zinc-400 sm:text-base">
              Cette vue centralise les adresses actuellement autorisées à
              accéder à Patriviz. Elle permet déjà d’ajouter un compte, avant
              l’ajout du retrait depuis l’interface.
            </p>
          </div>

          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-app-border-strong bg-app-fill-soft px-3 py-2 text-xs font-medium uppercase tracking-[0.14em] text-zinc-300">
              <ShieldCheck
                aria-hidden="true"
                className="text-app-accent h-3.5 w-3.5"
              />
              Accès administrateur
            </div>
            <ActionLink
              href={APP_ROUTES.dashboard}
              iconStart={<ArrowLeft aria-hidden="true" className="h-4 w-4" />}
            >
              Retour au tableau de bord
            </ActionLink>
          </div>
        </header>

        <section className="grid gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.9fr)]">
          <section className="overflow-hidden rounded-[24px] border border-app-border bg-app-panel shadow-[0_28px_70px_rgba(0,0,0,0.28)]">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-app-border px-6 py-6">
              <div className="space-y-3">
                <p className="text-xs font-medium uppercase tracking-[0.14em] text-zinc-500">
                  Accès autorisés
                </p>
                <div className="space-y-2">
                  <h2 className="text-2xl font-semibold tracking-tight text-white">
                    Adresses e-mail autorisées
                  </h2>
                  <p className="max-w-2xl text-sm leading-6 text-zinc-400">
                    Les retraits bloqueront les prochaines connexions, sans
                    couper les sessions déjà ouvertes.
                  </p>
                </div>
              </div>
              <div className="inline-flex items-center gap-2 rounded-full bg-app-accent-muted px-3 py-1 text-xs font-medium text-app-accent-soft">
                <UserRoundCheck aria-hidden="true" className="h-3.5 w-3.5" />
                {entries.length} entrée{entries.length > 1 ? 's' : ''}
              </div>
            </div>

            {entries.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-app-border">
                  <thead className="bg-app-fill-subtle">
                    <tr>
                      <th
                        scope="col"
                        className="px-6 py-3 text-left text-xs font-medium uppercase tracking-[0.14em] text-zinc-500"
                      >
                        E-mail
                      </th>
                      <th
                        scope="col"
                        className="px-6 py-3 text-left text-xs font-medium uppercase tracking-[0.14em] text-zinc-500"
                      >
                        Note
                      </th>
                      <th
                        scope="col"
                        className="px-6 py-3 text-left text-xs font-medium uppercase tracking-[0.14em] text-zinc-500"
                      >
                        Ajouté le
                      </th>
                      <th
                        scope="col"
                        className="px-6 py-3 text-left text-xs font-medium uppercase tracking-[0.14em] text-zinc-500"
                      >
                        Mis à jour
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-app-border bg-transparent">
                    {entries.map((entry) => (
                      <tr
                        key={entry.id}
                        className="transition-colors hover:bg-app-fill-subtle"
                      >
                        <td className="px-6 py-4 text-sm font-medium text-white">
                          {entry.email}
                        </td>
                        <td className="px-6 py-4 text-sm text-zinc-400">
                          {entry.note ?? 'Aucune note'}
                        </td>
                        <td className="px-6 py-4 text-sm text-zinc-400">
                          {formatAdminDate(entry.createdAt)}
                        </td>
                        <td className="px-6 py-4 text-sm text-zinc-400">
                          {formatAdminDate(entry.updatedAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="px-6 py-10">
                <p className="text-sm leading-6 text-zinc-400">
                  Aucune adresse n’est encore présente dans la liste des accès
                  autorisés.
                </p>
              </div>
            )}
          </section>

          <section className="flex flex-col gap-4">
            <article className="rounded-[24px] border border-app-border bg-app-panel-muted px-6 py-6 shadow-[0_28px_70px_rgba(0,0,0,0.22)]">
              <p className="text-app-accent text-xs font-medium uppercase tracking-[0.14em]">
                Ajout
              </p>
              <h2 className="mt-3 text-xl font-semibold tracking-tight text-white">
                Ajouter une adresse
              </h2>
              <p className="mt-3 text-sm leading-6 text-zinc-400">
                Ajoutez une nouvelle adresse à la liste des accès autorisés.
                L’accès s’appliquera aux prochaines connexions de ce compte.
              </p>
              <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-app-accent-muted px-3 py-1 text-xs font-medium text-app-accent-soft">
                <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
                Actif au prochain login
              </div>
              <div className="mt-6">
                <AddAllowlistEntryForm />
              </div>
            </article>

            <article className="rounded-[24px] border border-app-border bg-app-panel px-6 py-6 shadow-[0_28px_70px_rgba(0,0,0,0.22)]">
              <div className="space-y-4">
                <div className="space-y-2">
                  <p className="text-xs font-medium uppercase tracking-[0.14em] text-zinc-500">
                    Repères
                  </p>
                  <h2 className="text-xl font-semibold tracking-tight text-white">
                    Informations exposées
                  </h2>
                </div>

                <div className="grid gap-3">
                  <div className="flex items-start gap-3 rounded-2xl border border-app-border bg-app-fill-subtle px-4 py-4">
                    <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-app-fill-strong text-zinc-100">
                      <FileText aria-hidden="true" className="h-4.5 w-4.5" />
                    </span>
                    <div>
                      <p className="text-sm font-medium text-white">Note</p>
                      <p className="mt-1 text-sm leading-6 text-zinc-400">
                        Une note libre permet de rappeler le contexte d’accès de
                        chaque adresse.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3 rounded-2xl border border-app-border bg-app-fill-subtle px-4 py-4">
                    <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-app-fill-strong text-zinc-100">
                      <CalendarClock
                        aria-hidden="true"
                        className="h-4.5 w-4.5"
                      />
                    </span>
                    <div>
                      <p className="text-sm font-medium text-white">
                        Horodatage
                      </p>
                      <p className="mt-1 text-sm leading-6 text-zinc-400">
                        Les dates d’ajout et de mise à jour aident à relire
                        l’historique de la liste avant toute mutation.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </article>
          </section>
        </section>
      </div>
    </main>
  );
}
