'use client';

import { useEffect } from 'react';

import { StatusScreen } from '@/components/errors/status-screen';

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
    <StatusScreen
      title={APP_ERROR_CONTENT.title}
      description={APP_ERROR_CONTENT.description}
    />
  );
}
