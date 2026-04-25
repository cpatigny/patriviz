import { auth } from '@/auth';
import { SignOutButton } from '@/components/auth-buttons';
import { getPersistedUserRole } from '@/lib/auth/user-role';

export default async function DashboardPage() {
  const session = await auth();
  const role = await getPersistedUserRole(session?.user?.email);

  return (
    <main className="min-h-screen bg-zinc-50 px-6 py-16">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-8">
        <header className="flex items-start justify-between gap-6">
          <div className="space-y-3">
            <p className="text-sm font-medium uppercase tracking-[0.16em] text-zinc-500">
              Dashboard
            </p>
            <h1 className="text-3xl font-semibold text-zinc-950">
              Authenticated session is working
            </h1>
            <p className="max-w-2xl text-sm leading-6 text-zinc-600">
              This route is protected by Auth.js through Next.js proxy. If you
              can see this page, the session cookie, route handler, and
              database-backed session flow are wired correctly.
            </p>
          </div>
          <SignOutButton />
        </header>

        <section className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-zinc-500">
              Name
            </p>
            <p className="mt-2 text-base font-medium text-zinc-950">
              {session?.user?.name ?? 'Not provided'}
            </p>
          </div>
          <div className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-zinc-500">
              Email
            </p>
            <p className="mt-2 text-base font-medium text-zinc-950">
              {session?.user?.email ?? 'Not provided'}
            </p>
          </div>
          <div className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-zinc-500">
              Role
            </p>
            <p className="mt-2 text-base font-medium text-zinc-950">{role}</p>
          </div>
        </section>
      </div>
    </main>
  );
}
