'use client';

import { useEffect } from 'react';

import { ErrorScreen } from '@/components/errors/error-screen';

type GlobalAppErrorProps = {
  error: Error & { digest?: string };
  unstable_retry: () => void;
};

const APP_ERROR_CONTENT = {
  description:
    'Désolé, quelque chose s’est mal passé. Revenez à l’accueil ou contactez l’administrateur si le problème persiste.',
  title: 'Une erreur est survenue',
} as const;

export default function Error({ error }: GlobalAppErrorProps) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <ErrorScreen
      title={APP_ERROR_CONTENT.title}
      description={APP_ERROR_CONTENT.description}
    />
  );
}
