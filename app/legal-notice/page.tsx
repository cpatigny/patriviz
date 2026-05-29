import type { Metadata } from 'next';

import { PublicHeaderServer } from '@/components/app/public-header-server';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';

export const metadata: Metadata = {
  title: 'Mentions légales',
  description: 'Mentions légales de Patriviz.',
  robots: {
    index: false,
    follow: true,
  },
};

/**
 * Public legal notice placeholder until operator identity details are finalized.
 */
export default async function LegalNoticePage() {
  return (
    <>
      <PublicHeaderServer />
      <main className="min-h-screen bg-background text-white">
        <div className="mx-auto w-full max-w-4xl px-6 py-12 lg:px-10 lg:py-16">
          <header className="border-b border-border pb-8">
            <CardLabel>Mentions légales</CardLabel>
            <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Mentions légales
            </h1>
            <p className="text-muted-foreground mt-4 max-w-3xl text-base leading-7">
              Cette page sera complétée avant le lancement public avec les
              informations d’identification de l’éditeur du service.
            </p>
          </header>

          <div className="mt-8 grid gap-4">
            <Card className="px-6 py-6">
              <CardLabel>Éditeur</CardLabel>
              <CardTitle className="mt-3" size="lg">
                Patriviz
              </CardTitle>
              <CardDescription className="mt-4" size="lg">
                Les informations légales complètes de l’éditeur, de
                l’hébergement et du contact seront ajoutées avant la mise en
                production publique.
              </CardDescription>
            </Card>
          </div>
        </div>
      </main>
    </>
  );
}
