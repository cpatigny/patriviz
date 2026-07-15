import { getOptionalAuthenticatedAppUser } from '@/lib/auth/app-shell-runtime';
import { APP_ROUTES } from '@/lib/constants/routes';
import { SignInLinkButton } from '@/components/auth/sign-in-link-button';

import { AuthenticatedPublicHeaderMenu } from './authenticated-public-header-menu';
import { PublicHeader } from './public-header';

type PublicHeaderServerProps = {
  showLandingLinks?: boolean;
};

/**
 * Server wrapper for the public header that upgrades the navigation to the
 * authenticated app menu when a public page is visited with an active session.
 *
 * @param showLandingLinks Whether landing-page section anchors are shown.
 * @returns The public header with optional authenticated navigation.
 */
export async function PublicHeaderServer({
  showLandingLinks = false,
}: PublicHeaderServerProps = {}) {
  const user = await getOptionalAuthenticatedAppUser();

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
