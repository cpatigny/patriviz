import { PublicHeaderSessionClient } from './public-header-session-client';

type PublicHeaderServerProps = {
  showLandingLinks?: boolean;
};

/**
 * Server-safe public header wrapper. Its initial HTML is anonymous for every
 * visitor; authenticated presentation is isolated behind client enhancement.
 *
 * @param showLandingLinks Whether landing-page section anchors are shown.
 * @returns The anonymous-first public header region.
 */
export function PublicHeaderServer({
  showLandingLinks = false,
}: PublicHeaderServerProps = {}) {
  return <PublicHeaderSessionClient showLandingLinks={showLandingLinks} />;
}
