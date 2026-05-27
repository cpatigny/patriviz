import type { Metadata } from 'next';

import { PublicHeaderServer } from '@/components/app/public-header-server';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';

export const metadata: Metadata = {
  title: 'Conditions d’utilisation',
  description:
    'Conditions d’utilisation de Patriviz, outil de suivi et de visualisation patrimoniale.',
  robots: {
    index: false,
    follow: true,
  },
};

const serviceLimitations = [
  'Patriviz est un outil de suivi et de visualisation patrimoniale.',
  'Les informations, calculs et estimations affichés sont fournis à titre indicatif et ne constituent pas un conseil financier, fiscal, juridique ou patrimonial personnalisé.',
  'Vous restez responsable de vos décisions et pouvez consulter un professionnel qualifié avant toute décision engageante.',
] as const;

/**
 * Public placeholder terms page containing the current service limitation
 * notice until the full terms are finalized.
 */
export default async function TermsPage() {
  return (
    <>
      <PublicHeaderServer />
      <main className="min-h-screen bg-background text-white">
        <div className="mx-auto w-full max-w-4xl px-6 py-12 lg:px-10 lg:py-16">
          <header className="border-b border-border pb-8">
            <CardLabel>Conditions</CardLabel>
            <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Conditions d’utilisation
            </h1>
            <p className="text-muted-foreground mt-4 max-w-3xl text-base leading-7">
              Cette page sera complétée avant le lancement public. Elle précise
              déjà le cadre d’utilisation des informations affichées par
              Patriviz.
            </p>
          </header>

          <div className="mt-8 grid gap-4">
            <Card className="px-6 py-6">
              <CardLabel>Limites du service</CardLabel>
              <CardTitle className="mt-3" size="lg">
                Suivi patrimonial indicatif
              </CardTitle>
              <div className="mt-4 space-y-3">
                {serviceLimitations.map((paragraph) => (
                  <CardDescription key={paragraph} size="lg">
                    {paragraph}
                  </CardDescription>
                ))}
              </div>
            </Card>
          </div>
        </div>
      </main>
    </>
  );
}
