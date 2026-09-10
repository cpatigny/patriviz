import type { ReactNode } from 'react';
import { MessageCircleQuestionMark } from 'lucide-react';
import Link from 'next/link';

import { APP_ROUTES } from '@/lib/constants/routes';

import { PublicHeaderDesktopNavigation } from './public-header-desktop-navigation';
import { getPublicHeaderLinks } from './public-header-links';
import { PublicHeaderMobileMenu } from './public-header-mobile-menu';
import { PatrivizLogo } from './patriviz-logo';
import { ThemeModeSelector } from './theme-mode-selector';

type PublicHeaderProps = {
  authenticatedMenu?: ReactNode;
  authCta?: ReactNode;
  homeHref?: string;
  mobileAuthCta?: ReactNode;
  showLandingLinks?: boolean;
};

/**
 * Public navigation header used before authentication on marketing, support,
 * legal, and status pages.
 *
 * @param authenticatedMenu Optional authenticated navigation injected by the
 * server wrapper when a public page is visited with an active session.
 * @param authCta Optional desktop sign-in control injected by server pages.
 * @param homeHref Destination used by the Patriviz logo link.
 * @param mobileAuthCta Optional mobile sign-in control injected by server
 * pages.
 * @param showLandingLinks Whether landing-page section anchors are shown.
 */
export function PublicHeader({
  authenticatedMenu,
  authCta,
  homeHref = APP_ROUTES.home,
  mobileAuthCta,
  showLandingLinks = false,
}: PublicHeaderProps) {
  const publicNavigationLinks = getPublicHeaderLinks(showLandingLinks);
  const supportLink = showLandingLinks
    ? undefined
    : publicNavigationLinks.find(
        (link) => link.kind === 'support' && link.desktop !== false,
      );

  return (
    <header className="border-b border-border bg-background text-white">
      <div className="mx-auto grid min-h-16 w-full max-w-7xl grid-cols-[2.75rem_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 sm:px-6 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:px-10 2xl:grid-cols-[auto_minmax(0,1fr)_auto] 2xl:gap-4">
        {authenticatedMenu ? null : (
          <div className="flex items-center justify-start 2xl:hidden">
            <PublicHeaderMobileMenu
              authCta={mobileAuthCta}
              links={publicNavigationLinks}
            />
          </div>
        )}
        <Link
          href={homeHref}
          className="col-start-2 row-start-1 inline-flex min-h-11 items-center justify-center justify-self-center transition-colors hover:text-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20 2xl:col-auto 2xl:row-auto 2xl:min-h-0 2xl:shrink-0 2xl:justify-self-auto"
        >
          <PatrivizLogo size="sm" wordmarkClassName="leading-none" />
        </Link>

        {authenticatedMenu ?? (
          <>
            <div className="hidden justify-self-center 2xl:block">
              <PublicHeaderDesktopNavigation links={publicNavigationLinks} />
            </div>
            <div className="col-start-3 row-start-1 flex items-center justify-end gap-3 text-sm text-zinc-300 2xl:col-auto 2xl:row-auto 2xl:gap-4">
              <nav
                aria-label="Navigation publique secondaire"
                className="hidden items-center gap-4 2xl:flex"
              >
                {supportLink ? (
                  <div>
                    <Link
                      href={supportLink.href}
                      className="inline-flex items-center gap-2 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20"
                    >
                      <MessageCircleQuestionMark
                        aria-hidden="true"
                        className="h-4 w-4 opacity-80"
                      />
                      {supportLink.label}
                    </Link>
                  </div>
                ) : null}
                <Link
                  href={APP_ROUTES.login}
                  className="transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20"
                >
                  Se connecter
                </Link>
              </nav>
              <ThemeModeSelector />
              <div className="hidden shrink-0 sm:block">
                {authCta ?? (
                  <Link
                    href={APP_ROUTES.login}
                    className="inline-flex min-h-10 items-center justify-center rounded-xl border border-border bg-background/70 px-4 text-sm font-semibold text-white transition-colors hover:border-app-border-hover hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20"
                  >
                    Commencer gratuitement
                  </Link>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </header>
  );
}
