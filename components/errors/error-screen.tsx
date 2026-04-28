import { AlertTriangle, House } from 'lucide-react';

import { ActionLink } from '@/components/ui/action';
import { APP_ROUTES } from '@/lib/constants/routes';

type ErrorScreenProps = {
  description: string;
  homeLabel?: string | undefined;
  title: string;
};

/**
 * Shared full-page error presentation for auth-specific and generic app
 * failures.
 */
export function ErrorScreen({
  description,
  homeLabel = 'Retour à l’accueil',
  title,
}: ErrorScreenProps) {
  return (
    <main className="min-h-screen bg-app-page px-6 py-6 text-white lg:px-10 lg:py-10">
      <div className="mx-auto flex min-h-[calc(100vh-3rem)] w-full max-w-4xl items-center justify-center">
        <div className="flex w-full max-w-xl flex-col items-center text-center">
          <span className="mb-8 flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[#29100f] text-[#ff4b3e]">
            <AlertTriangle aria-hidden="true" className="h-7 w-7" />
          </span>

          <div className="space-y-4">
            <h1 className="text-balance text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              {title}
            </h1>
            <p className="mx-auto max-w-lg text-balance text-base leading-7 text-zinc-400 sm:text-lg">
              {description}
            </p>
          </div>

          <div className="mt-10 flex flex-col gap-3 sm:flex-row">
            <ActionLink
              href={APP_ROUTES.home}
              variant="surface"
              className="inline-flex justify-center"
              iconStart={<House aria-hidden="true" className="h-4 w-4" />}
            >
              {homeLabel}
            </ActionLink>
          </div>
        </div>
      </div>
    </main>
  );
}
