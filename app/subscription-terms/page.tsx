import type { Metadata } from 'next';

import { PublicHeaderServer } from '@/components/app/public-header-server';
import { LegalMarkdown } from '@/components/legal/legal-markdown';
import { APP_ROUTES } from '@/lib/constants/routes';
import { readCurrentArchivedLegalDocument } from '@/lib/legal/legal-documents';

export const metadata: Metadata = {
  title: 'Conditions générales de vente',
  description:
    'Conditions générales de vente de Patriviz pour les offres payantes, les quotas, le paiement et la résiliation.',
  alternates: {
    canonical: APP_ROUTES.subscriptionTerms,
  },
  robots: {
    index: false,
    follow: true,
  },
};

/**
 * Public subscription terms page rendered from the current archived legal document.
 */
export default async function SubscriptionTermsPage() {
  const document = readCurrentArchivedLegalDocument('subscription-terms');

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
