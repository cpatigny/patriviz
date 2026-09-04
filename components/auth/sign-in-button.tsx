import { signIn } from '@/auth';
import { AUTH_PROVIDER_IDS } from '@/lib/constants/auth';
import { LOGIN_COPY } from '@/lib/constants/login';
import { APP_ROUTES } from '@/lib/constants/routes';
import { cn } from '@/lib/utils';

import { Button } from '../ui/button';

type SignInButtonProps = {
  buttonClassName?: string | undefined;
  className?: string | undefined;
  label?: string | undefined;
  redirectTo?: string | undefined;
  variant?: 'default' | 'compact' | 'header' | 'menu';
};

export function GoogleIcon() {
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
 *
 * @param buttonClassName Optional classes applied to the submit button.
 * @param className Optional classes applied to the form wrapper.
 * @param label Optional button label.
 * @param redirectTo Protected app route where Auth.js should return users.
 * @param variant Visual sizing variant.
 */
export function SignInButton({
  buttonClassName,
  className,
  label = LOGIN_COPY.signInButton,
  redirectTo = APP_ROUTES.dashboard,
  variant = 'default',
}: SignInButtonProps) {
  const isCompact = variant === 'compact';
  const isHeader = variant === 'header';
  const isMenu = variant === 'menu';

  return (
    <form
      action={async () => {
        'use server';
        await signIn(
          AUTH_PROVIDER_IDS.google,
          {
            redirectTo,
          },
          {
            prompt: 'select_account',
          },
        );
      }}
      className={cn('w-full', isCompact ? 'md:w-auto' : null, className)}
    >
      <Button
        type="submit"
        variant="outline"
        className={cn(
          'auth-provider-button w-full justify-center rounded-xl border-zinc-200 bg-white text-sm font-semibold text-zinc-950 shadow-[0_0.625rem_1.875rem_rgba(15,23,42,0.08)] transition-colors duration-300 ease-out hover:text-zinc-950 focus-visible:ring-zinc-400 dark:border-zinc-200 dark:bg-white dark:text-zinc-950 dark:hover:text-zinc-950',
          isCompact || isHeader ? 'h-10 px-4 md:w-auto' : 'h-12 px-4',
          isHeader ? 'border-0 dark:border-0' : null,
          isMenu ? 'min-h-12 justify-start px-4' : null,
          buttonClassName,
        )}
      >
        <span
          className={cn(
            'flex shrink-0 items-center justify-center rounded-full bg-transparent',
            isCompact || isHeader ? 'h-5 w-5' : 'h-8 w-8',
          )}
        >
          <GoogleIcon />
        </span>
        <span>{label}</span>
      </Button>
    </form>
  );
}
