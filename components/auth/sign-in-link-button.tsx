'use client';

import { LogIn } from 'lucide-react';
import Link from 'next/link';

import {
  ANALYTICS_EVENTS,
  ANALYTICS_PUBLIC_ACTIONS,
  ANALYTICS_SOURCES,
  type AnalyticsSource,
  captureAnalyticsEvent,
} from '@/lib/analytics/client';
import { LOGIN_COPY } from '@/lib/constants/login';
import { APP_ROUTES } from '@/lib/constants/routes';
import { cn } from '@/lib/utils';

type SignInLinkButtonProps = {
  className?: string | undefined;
  analyticsPathname?: string | undefined;
  analyticsSource?: AnalyticsSource | undefined;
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
  analyticsPathname = APP_ROUTES.login,
  analyticsSource = ANALYTICS_SOURCES.landing,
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
        'inline-flex items-center gap-2 rounded-xl text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2',
        isMenu
          ? 'min-h-12 w-full justify-start border border-border bg-background/70 px-4 text-zinc-200 shadow-none hover:border-app-border-hover hover:bg-muted hover:text-white focus-visible:ring-white/20'
          : 'min-h-12 w-full justify-center border border-[var(--app-action-primary-border)] bg-[var(--app-action-primary-surface)] px-5 text-[var(--app-action-primary-text)] hover:bg-app-action-primary-hover hover:text-[var(--app-action-primary-text)] active:bg-app-action-primary-hover focus-visible:ring-[var(--app-action-primary-ring)]',
        isHeader && !isMenu ? 'min-h-10 w-auto px-4 shadow-none' : null,
        className,
      )}
      onClick={() => {
        captureAnalyticsEvent(ANALYTICS_EVENTS.signupStarted, {
          pathname: analyticsPathname,
          source: analyticsSource,
        });
        captureAnalyticsEvent(ANALYTICS_EVENTS.publicActionClicked, {
          action: ANALYTICS_PUBLIC_ACTIONS.signupClicked,
          destination_pathname: APP_ROUTES.login,
          pathname: analyticsPathname,
          source: analyticsSource,
        });
      }}
    >
      <LogIn aria-hidden="true" className="h-4 w-4" />
      <span>{label}</span>
    </Link>
  );
}
