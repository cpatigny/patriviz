import { LogIn } from 'lucide-react';
import Link from 'next/link';

import { LOGIN_COPY } from '@/lib/constants/login';
import { APP_ROUTES } from '@/lib/constants/routes';
import { cn } from '@/lib/utils';

type SignInLinkButtonProps = {
  className?: string | undefined;
  label?: string | undefined;
  variant?: 'default' | 'header' | 'menu';
};

/**
 * Links users to the dedicated login page without starting the Google OAuth
 * flow directly.
 *
 * @param className Optional classes applied to the link.
 * @param label Optional visible label.
 * @param variant Visual sizing variant.
 * @returns A public login CTA.
 */
export function SignInLinkButton({
  className,
  label = LOGIN_COPY.signInLink,
  variant = 'default',
}: SignInLinkButtonProps) {
  const isHeader = variant === 'header';
  const isMenu = variant === 'menu';

  return (
    <Link
      href={APP_ROUTES.login}
      className={cn(
        'inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white px-5 text-sm font-semibold text-zinc-950 shadow-[0_0.625rem_1.875rem_rgba(15,23,42,0.16)] transition-colors hover:bg-app-action-primary-hover hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40',
        isHeader ? 'min-h-10 w-auto px-4 shadow-none' : null,
        isMenu
          ? 'justify-start border-border bg-background/70 px-4 text-zinc-200 shadow-none hover:border-app-border-hover hover:bg-muted hover:text-white focus-visible:ring-white/20'
          : null,
        className,
      )}
    >
      <LogIn aria-hidden="true" className="h-4 w-4" />
      <span>{label}</span>
    </Link>
  );
}
