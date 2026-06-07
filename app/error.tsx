'use client';

import { useEffect } from 'react';
import { RefreshCw } from 'lucide-react';

import { StatusScreen } from '@/components/errors/status-screen';
import { ActionButton, ActionLink } from '@/components/ui/action';
import { APP_ROUTES } from '@/lib/constants/routes';

type GlobalAppErrorProps = {
  error: Error & { digest?: string };
  unstable_retry: () => void;
};

const APP_ERROR_CONTENT = {
  description:
    'Désolé, quelque chose s’est mal passé. Revenez à l’accueil ou contactez l’administrateur si le problème persiste.',
  title: 'Une erreur est survenue',
} as const;

export default function Error({ error, unstable_retry }: GlobalAppErrorProps) {
  useEffect(() => {
    reportClientError(error);
  }, [error]);

  return (
    <StatusScreen
      title={APP_ERROR_CONTENT.title}
      description={APP_ERROR_CONTENT.description}
      actions={
        <>
          <ActionButton
            type="button"
            variant="primary"
            onClick={() => unstable_retry()}
            iconStart={<RefreshCw aria-hidden="true" className="h-4 w-4" />}
          >
            R&eacute;essayer
          </ActionButton>
          <ActionLink
            href={APP_ROUTES.home}
            className="inline-flex justify-center"
          >
            Retour &agrave; l&rsquo;accueil
          </ActionLink>
        </>
      }
    />
  );
}

function reportClientError(error: Error & { digest?: string }) {
  if (typeof window === 'undefined' || !('reportError' in window)) {
    return;
  }

  window.reportError(error);
}
