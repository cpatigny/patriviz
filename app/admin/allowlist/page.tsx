import Link from 'next/link';

import { auth } from '@/auth';
import { requireAdminAccess } from '@/lib/auth/admin';
import { listAllowlistEntries } from '@/lib/auth/allowlist-admin';
import { APP_ROUTES } from '@/lib/constants/routes';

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
    <main className="min-h-screen bg-zinc-50 px-6 py-16">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-8">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-3">
            <p className="text-sm font-medium uppercase tracking-[0.16em] text-zinc-500">
              Administration
            </p>
            <div className="space-y-2">
              <h1 className="text-3xl font-semibold text-zinc-950">
                Comptes autorisés
              </h1>
              <p className="max-w-3xl text-sm leading-6 text-zinc-600">
                Cette vue liste les adresses actuellement présentes dans
                l’allowlist. Seuls les administrateurs peuvent la consulter.
              </p>
            </div>
          </div>
          <div className="rounded-lg border border-zinc-200 bg-white px-4 py-3 shadow-sm">
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-zinc-500">
              Entrées actives
            </p>
            <p className="mt-2 text-2xl font-semibold text-zinc-950">
              {entries.length}
            </p>
          </div>
        </header>

        <section className="rounded-2xl border border-zinc-200 bg-white shadow-sm">
          <div className="flex flex-col gap-4 border-b border-zinc-200 px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-zinc-950">
                Adresses e-mail autorisées
              </h2>
              <p className="mt-1 text-sm leading-6 text-zinc-600">
                Les retraits bloqueront les prochaines connexions, sans couper
                les sessions déjà ouvertes.
              </p>
            </div>
            <Link
              href={APP_ROUTES.dashboard}
              className="inline-flex h-10 items-center justify-center rounded-lg border border-zinc-300 px-4 text-sm font-medium text-zinc-900 transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 focus-visible:ring-offset-2"
            >
              Retour au tableau de bord
            </Link>
          </div>

          {entries.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-zinc-200">
                <thead className="bg-zinc-50">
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
                <tbody className="divide-y divide-zinc-200 bg-white">
                  {entries.map((entry) => (
                    <tr key={entry.id}>
                      <td className="px-6 py-4 text-sm font-medium text-zinc-950">
                        {entry.email}
                      </td>
                      <td className="px-6 py-4 text-sm text-zinc-600">
                        {entry.note ?? 'Aucune note'}
                      </td>
                      <td className="px-6 py-4 text-sm text-zinc-600">
                        {formatAdminDate(entry.createdAt)}
                      </td>
                      <td className="px-6 py-4 text-sm text-zinc-600">
                        {formatAdminDate(entry.updatedAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="px-6 py-10">
              <p className="text-sm leading-6 text-zinc-600">
                Aucune adresse n’est encore présente dans l’allowlist.
              </p>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
