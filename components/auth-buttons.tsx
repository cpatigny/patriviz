import { signIn, signOut } from '@/auth';
import { AUTH_PROVIDER_IDS } from '@/lib/constants/auth';
import { APP_ROUTES } from '@/lib/constants/routes';

/**
 * Starts the Google sign-in flow and returns users to the protected dashboard
 * after Auth.js creates or resumes their session.
 */
export function SignInButton() {
  return (
    <form
      action={async () => {
        'use server';
        await signIn(AUTH_PROVIDER_IDS.google, {
          redirectTo: APP_ROUTES.dashboard,
        });
      }}
    >
      <button
        type="submit"
        className="inline-flex h-11 items-center justify-center rounded-md bg-zinc-950 px-4 text-sm font-medium text-white transition-colors hover:bg-zinc-800"
      >
        Se connecter avec Google
      </button>
    </form>
  );
}

/**
 * Ends the current session and sends the user back to the public login page.
 */
export function SignOutButton() {
  return (
    <form
      action={async () => {
        'use server';
        await signOut({ redirectTo: APP_ROUTES.login });
      }}
    >
      <button
        type="submit"
        className="inline-flex h-10 items-center justify-center rounded-md border border-zinc-300 px-4 text-sm font-medium text-zinc-900 transition-colors hover:bg-zinc-100"
      >
        Se déconnecter
      </button>
    </form>
  );
}
