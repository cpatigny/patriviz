import Link from 'next/link';

import { auth } from '@/auth';
import { SignInButton, SignOutButton } from '@/components/auth-buttons';
import { HeroContent } from '@/components/hero-content/hero-content';
import { APP_ROUTES } from '@/lib/constants/routes';

export default async function Home() {
  const session = await auth();

  return (
    <main className="min-h-screen bg-zinc-50 px-6 py-16">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-10">
        <section className="space-y-6">
          <div className="space-y-3">
            <p className="text-sm font-medium uppercase tracking-[0.16em] text-zinc-500">
              Patriviz
            </p>
            <h1 className="max-w-2xl text-4xl font-semibold tracking-tight text-zinc-950">
              Auth.js est connecté à Prisma et prêt pour les tests du
              fournisseur.
            </h1>
            <p className="max-w-2xl text-base leading-7 text-zinc-600">
              La page d&apos;accueil lit la session serveur, la page de
              connexion déclenche la connexion Google et le tableau de bord est
              protégé par le proxy Next.js.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {session?.user ? <SignOutButton /> : <SignInButton />}
            <Link
              href={session?.user ? APP_ROUTES.dashboard : APP_ROUTES.login}
              className="inline-flex h-10 items-center justify-center rounded-md border border-zinc-300 px-4 text-sm font-medium text-zinc-900 transition-colors hover:bg-zinc-100"
            >
              {session?.user
                ? 'Ouvrir le tableau de bord'
                : 'Ouvrir la page de connexion'}
            </Link>
          </div>
        </section>

        <HeroContent
          isAuthenticated={Boolean(session?.user)}
          currentUserLabel={
            session?.user?.email ??
            session?.user?.name ??
            'Aucune session active'
          }
        />
      </div>
    </main>
  );
}
