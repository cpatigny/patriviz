import Link from 'next/link';

import { auth } from '@/auth';
import { SignOutButton } from '@/components/auth-buttons';
import { isAdminRole } from '@/lib/auth/admin';
import { getPersistedUserRole } from '@/lib/auth/user-role';
import { USER_ROLE_LABELS } from '@/lib/constants/auth';
import { APP_ROUTES } from '@/lib/constants/routes';

export default async function DashboardPage() {
  const session = await auth();
  const role = await getPersistedUserRole(session?.user?.email);

  return (
    <main className="min-h-screen bg-zinc-50 px-6 py-16">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-8">
        <header className="flex items-start justify-between gap-6">
          <div className="space-y-3">
            <p className="text-sm font-medium uppercase tracking-[0.16em] text-zinc-500">
              Tableau de bord
            </p>
            <h1 className="text-3xl font-semibold text-zinc-950">
              La session authentifiée fonctionne
            </h1>
            <p className="max-w-2xl text-sm leading-6 text-zinc-600">
              Cette page est protégée par Auth.js via le proxy Next.js. Si vous
              la voyez, le cookie de session, la route d&apos;authentification
              et la persistance de session en base fonctionnent correctement.
            </p>
          </div>
          <SignOutButton />
        </header>

        <section className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-zinc-500">
              Nom
            </p>
            <p className="mt-2 text-base font-medium text-zinc-950">
              {session?.user?.name ?? 'Non renseigné'}
            </p>
          </div>
          <div className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-zinc-500">
              Email
            </p>
            <p className="mt-2 text-base font-medium text-zinc-950">
              {session?.user?.email ?? 'Non renseigné'}
            </p>
          </div>
          <div className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-zinc-500">
              Rôle
            </p>
            <p className="mt-2 text-base font-medium text-zinc-950">
              {USER_ROLE_LABELS[role]}
            </p>
          </div>
        </section>

        {isAdminRole(role) ? (
          <section className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-2">
                <p className="text-xs font-medium uppercase tracking-[0.14em] text-zinc-500">
                  Administration
                </p>
                <div>
                  <h2 className="text-lg font-semibold text-zinc-950">
                    Gérer l’allowlist
                  </h2>
                  <p className="mt-1 text-sm leading-6 text-zinc-600">
                    Consultez les adresses autorisées avant d’ajouter ou retirer
                    des accès.
                  </p>
                </div>
              </div>
              <Link
                href={APP_ROUTES.adminAllowlist}
                className="inline-flex h-10 items-center justify-center rounded-lg border border-zinc-300 px-4 text-sm font-medium text-zinc-900 transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 focus-visible:ring-offset-2"
              >
                Ouvrir la page admin
              </Link>
            </div>
          </section>
        ) : null}
      </div>
    </main>
  );
}
