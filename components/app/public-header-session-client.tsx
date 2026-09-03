'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';

import { SignInLinkButton } from '@/components/auth/sign-in-link-button';
import {
  parsePublicHeaderSessionResponse,
  type PublicHeaderSessionUser,
} from '@/lib/auth/public-header-session';
import { APP_ROUTES } from '@/lib/constants/routes';

import { AuthenticatedPublicHeaderMenu } from './authenticated-public-header-menu';
import { PublicHeader } from './public-header';

type PublicHeaderSessionClientProps = {
  showLandingLinks?: boolean;
};

/**
 * Progressively enhances the anonymous public header from a private session
 * response. Failures deliberately retain the complete anonymous navigation.
 *
 * @param showLandingLinks Whether landing-page section anchors are shown.
 * @returns Stable-height public navigation with optional authenticated menu.
 */
export function PublicHeaderSessionClient({
  showLandingLinks = false,
}: PublicHeaderSessionClientProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<PublicHeaderSessionUser | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let isActive = true;

    async function resolveSession() {
      try {
        const response = await fetch(APP_ROUTES.publicHeaderSession, {
          cache: 'no-store',
          credentials: 'same-origin',
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        });

        if (!response.ok) {
          if (isActive) {
            setUser(null);
          }
          return;
        }

        const session = parsePublicHeaderSessionResponse(await response.json());

        if (!isActive) {
          return;
        }

        if (!session?.authenticated) {
          setUser(null);
          return;
        }

        if (pathname === APP_ROUTES.home) {
          router.replace(APP_ROUTES.dashboard);
          return;
        }

        setUser({
          billingPlan: session.billingPlan,
          email: session.email,
          isAdmin: session.isAdmin,
          name: session.name,
          role: session.role,
        });
      } catch {
        // The anonymous header is the intentional fallback for every fetch,
        // parsing, offline, and aborted-request failure.
        if (isActive && !controller.signal.aborted) {
          setUser(null);
        }
      }
    }

    void resolveSession();

    return () => {
      isActive = false;
      controller.abort();
    };
  }, [pathname, router]);

  return (
    <PublicHeader
      authCta={
        <SignInLinkButton label="Commencer gratuitement" variant="header" />
      }
      homeHref={user ? APP_ROUTES.dashboard : APP_ROUTES.home}
      mobileAuthCta={
        <SignInLinkButton label="Commencer gratuitement" variant="menu" />
      }
      showLandingLinks={showLandingLinks}
      authenticatedMenu={
        user ? <AuthenticatedPublicHeaderMenu user={user} /> : undefined
      }
    />
  );
}
