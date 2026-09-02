import type { Metadata } from 'next';

import { PublicHeaderServer } from '@/components/app/public-header-server';
import { StatusScreen } from '@/components/errors/status-screen';

export const metadata: Metadata = {
  title: 'Page non trouvée',
  alternates: { canonical: null },
  robots: { index: false, follow: true },
};

const NOT_FOUND_CONTENT = {
  code: '404',
  description:
    'Désolé, la page que vous recherchez n’existe pas ou a été déplacée.',
  title: 'Page non trouvée',
} as const;

export default async function NotFound() {
  return (
    <StatusScreen
      code={NOT_FOUND_CONTENT.code}
      title={NOT_FOUND_CONTENT.title}
      description={NOT_FOUND_CONTENT.description}
      header={<PublicHeaderServer />}
    />
  );
}
