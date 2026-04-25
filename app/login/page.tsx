import { auth } from '@/auth';
import { SignInButton } from '@/components/auth-buttons';
import { AUTH_ERROR_CODES } from '@/lib/constants/routes';

type LoginPageProps = {
  searchParams: Promise<{ error?: string | string[] }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const session = await auth();
  const { error } = await searchParams;
  const errorCode = Array.isArray(error) ? error[0] : error;
  const showAccessDenied = errorCode === AUTH_ERROR_CODES.accessDenied;

  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-6 py-16">
      <section className="w-full max-w-md rounded-lg border border-zinc-200 bg-white p-8 shadow-sm">
        <div className="space-y-3">
          <p className="text-sm font-medium uppercase tracking-[0.16em] text-zinc-500">
            Authentification
          </p>
          <h1 className="text-3xl font-semibold text-zinc-950">
            Se connecter à Patriviz
          </h1>
          <p className="text-sm leading-6 text-zinc-600">
            Utilisez Google pour accéder à l&apos;application privée. Seuls les
            comptes autorisés peuvent se connecter.
          </p>
        </div>

        <div className="mt-8 space-y-4">
          {showAccessDenied ? (
            <p className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              Ce compte Google n&apos;est pas autorisé sur ce site.
            </p>
          ) : null}
          <SignInButton />
          {session?.user ? (
            <p className="text-sm text-zinc-600">
              Connecté en tant que{' '}
              <span className="font-medium text-zinc-950">
                {session.user.email ??
                  session.user.name ??
                  'utilisateur inconnu'}
              </span>
              .
            </p>
          ) : null}
        </div>
      </section>
    </main>
  );
}
