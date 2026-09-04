import type { Metadata } from 'next';

import { PublicHeaderServer } from '@/components/app/public-header-server';
import { LegalMarkdown } from '@/components/legal/legal-markdown';
import { APP_ROUTES } from '@/lib/constants/routes';
import { readCurrentArchivedLegalDocument } from '@/lib/legal/legal-documents';

export const metadata: Metadata = {
  title: 'Politique de confidentialité',
  description:
    'Politique de confidentialité de Patriviz pour les données de portefeuille, les comptes utilisateurs et les journaux opérationnels.',
  alternates: {
    canonical: APP_ROUTES.privacy,
  },
  robots: {
    index: false,
    follow: true,
  },
};

/**
 * Public privacy policy page rendered from the current archived legal document.
 */
export default async function PrivacyPolicyPage() {
  const document = readCurrentArchivedLegalDocument('privacy');

  return (
    <>
      <PublicHeaderServer />
      <main className="min-h-screen bg-background text-white">
        <div className="mx-auto w-full max-w-4xl px-6 py-12 lg:px-10 lg:py-16">
          <LegalMarkdown
            content={document.content}
            version={document.version}
          />
        </div>
      </main>
    </>
  );
}
