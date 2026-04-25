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
              NextAuth is connected to Prisma and ready for provider testing.
            </h1>
            <p className="max-w-2xl text-base leading-7 text-zinc-600">
              The homepage reads the server session, the login route triggers
              Google sign-in, and the dashboard is protected through Next.js
              proxy.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {session?.user ? <SignOutButton /> : <SignInButton />}
            <Link
              href={session?.user ? APP_ROUTES.dashboard : APP_ROUTES.login}
              className="inline-flex h-10 items-center justify-center rounded-md border border-zinc-300 px-4 text-sm font-medium text-zinc-900 transition-colors hover:bg-zinc-100"
            >
              {session?.user ? 'Open dashboard' : 'Open login'}
            </Link>
          </div>
        </section>

        <HeroContent
          isAuthenticated={Boolean(session?.user)}
          currentUserLabel={
            session?.user?.email ?? session?.user?.name ?? 'No active session'
          }
        />
      </div>
    </main>
  );
}
