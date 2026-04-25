import { signIn, signOut } from '@/auth';
import { AUTH_PROVIDER_IDS } from '@/lib/constants/auth';
import { LOGIN_COPY } from '@/lib/constants/login';
import { APP_ROUTES } from '@/lib/constants/routes';

type AuthButtonProps = {
  className?: string;
};

function GoogleIcon() {
  return (
    <svg
      aria-hidden="true"
      className="h-5 w-5 shrink-0"
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M21.805 12.231c0-.788-.064-1.365-.202-1.962H12.24v3.593h5.494c-.111.893-.708 2.238-2.034 3.141l-.019.12 2.93 2.226.203.02c1.863-1.683 2.991-4.16 2.991-7.138Z"
        fill="#4285F4"
      />
      <path
        d="M12.24 21.75c2.693 0 4.952-.865 6.603-2.36l-3.145-2.366c-.846.576-1.98.979-3.458.979-2.638 0-4.878-1.703-5.677-4.057l-.116.01-3.046 2.311-.04.108c1.641 3.178 5.008 5.375 8.88 5.375Z"
        fill="#34A853"
      />
      <path
        d="M6.563 13.946a5.58 5.58 0 0 1-.333-1.896c0-.663.121-1.307.322-1.896l-.006-.126-3.085-2.347-.101.046A9.59 9.59 0 0 0 2.281 12.05c0 1.515.37 2.947 1.078 4.323l3.204-2.427Z"
        fill="#FBBC05"
      />
      <path
        d="M12.24 6.097c1.864 0 3.117.788 3.835 1.448l2.801-2.679C17.182 3.35 14.933 2.25 12.24 2.25c-3.873 0-7.24 2.197-8.88 5.375l3.192 2.428c.809-2.355 3.048-4.057 5.688-4.057Z"
        fill="#EB4335"
      />
    </svg>
  );
}

/**
 * Starts the Google sign-in flow and returns users to the protected dashboard
 * after Auth.js creates or resumes their session.
 */
export function SignInButton({ className }: AuthButtonProps) {
  return (
    <form
      action={async () => {
        'use server';
        await signIn(AUTH_PROVIDER_IDS.google, {
          redirectTo: APP_ROUTES.dashboard,
        });
      }}
      className="w-full"
    >
      <button
        type="submit"
        className={`inline-flex h-12 cursor-pointer items-center justify-center gap-3 rounded-xl border border-zinc-200 bg-white px-4 text-sm font-semibold text-zinc-950 shadow-[0_10px_30px_rgba(15,23,42,0.08)] transition-colors duration-300 ease-out hover:bg-[#e3e7ec] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 focus-visible:ring-offset-2 active:bg-[#e3e7ec] ${className ?? ''}`}
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-transparent">
          <GoogleIcon />
        </span>
        <span>{LOGIN_COPY.signInButton}</span>
      </button>
    </form>
  );
}

/**
 * Ends the current session and sends the user back to the public login page.
 */
export function SignOutButton({ className }: AuthButtonProps) {
  return (
    <form
      action={async () => {
        'use server';
        await signOut({ redirectTo: APP_ROUTES.login });
      }}
    >
      <button
        type="submit"
        className={`inline-flex h-10 cursor-pointer items-center justify-center rounded-md border border-zinc-300 px-4 text-sm font-medium text-zinc-900 transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 focus-visible:ring-offset-2 ${className ?? ''}`}
      >
        Se déconnecter
      </button>
    </form>
  );
}
