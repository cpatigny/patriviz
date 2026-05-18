import Link from 'next/link';

import { APP_ROUTES } from '@/lib/constants/routes';

/**
 * Global website footer with legal links available on public and private
 * Patriviz pages.
 */
export function SiteFooter() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-border bg-background text-muted-foreground">
      <div className="mx-auto flex w-full max-w-7xl flex-col items-center gap-3 px-6 py-6 text-center text-sm sm:flex-row sm:justify-between sm:text-left lg:px-10">
        <p>© {currentYear} Patriviz</p>
        <nav aria-label="Liens légaux">
          <Link
            href={APP_ROUTES.privacy}
            className="font-medium text-zinc-300 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20"
          >
            Politique de confidentialité
          </Link>
        </nav>
      </div>
    </footer>
  );
}
