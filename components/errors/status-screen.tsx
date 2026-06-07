/**
 * @fileoverview Shared full-page status presentation for app-wide error and
 * not-found states.
 */

import { AlertTriangle, House } from 'lucide-react';
import type { ReactNode } from 'react';

import { PublicHeader } from '@/components/app/public-header';
import { ActionLink } from '@/components/ui/action';
import { APP_ROUTES } from '@/lib/constants/routes';

type StatusScreenProps = {
  actions?: ReactNode | undefined;
  code?: string | undefined;
  description: string;
  header?: ReactNode;
  homeLabel?: string | undefined;
  title: string;
};

function StatusScreenVisual({ code }: { code?: string | undefined }) {
  if (code) {
    return (
      <span className="mb-6 text-8xl font-bold tracking-tight text-white sm:mb-8 sm:text-9xl">
        {code}
      </span>
    );
  }

  return (
    <span className="mb-8 flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[#29100f] text-[#ff4b3e]">
      <AlertTriangle aria-hidden="true" className="h-7 w-7" />
    </span>
  );
}

/**
 * Renders the shared full-screen status layout used by application error
 * states and the global not-found page.
 */
export function StatusScreen({
  actions,
  code,
  description,
  header,
  homeLabel = 'Retour à l’accueil',
  title,
}: StatusScreenProps) {
  return (
    <>
      {header ?? <PublicHeader />}
      <main className="min-h-screen bg-background px-6 py-6 text-white lg:px-10 lg:py-10">
        <div className="mx-auto flex min-h-[calc(100vh-7rem)] w-full max-w-4xl items-center justify-center">
          <div className="flex w-full max-w-xl flex-col items-center text-center">
            <StatusScreenVisual code={code} />

            <div className="space-y-4">
              <h1 className="text-balance text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                {title}
              </h1>
              <p className="mx-auto max-w-lg text-balance text-base leading-7 text-zinc-400 sm:text-lg">
                {description}
              </p>
            </div>

            <div className="mt-10 flex flex-col gap-3 sm:flex-row">
              {actions ?? (
                <ActionLink
                  href={APP_ROUTES.home}
                  variant="primary"
                  className="inline-flex justify-center"
                  iconStart={<House aria-hidden="true" className="h-4 w-4" />}
                >
                  {homeLabel}
                </ActionLink>
              )}
            </div>
          </div>
        </div>
      </main>
    </>
  );
}
