'use client';

/**
 * @fileoverview Drawer explaining position allocation and performance indicators.
 */

import { CircleQuestionMark, X } from 'lucide-react';

import { buttonVariants } from '@/components/ui/button';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from '@/components/ui/drawer';
import { cn } from '@/lib/utils';

const POSITION_INDICATOR_DETAILS = [
  {
    label: 'Poids',
    purpose:
      'Mesure la part de cette position dans la dernière valorisation totale du compte.',
    reading:
      'Un poids de 25 % signifie qu’un quart du compte dépend de cette ligne.',
    caveat:
      'Le chiffre dépend de la dernière valorisation saisie. Si une position n’a pas de valeur récente, le poids peut être absent.',
  },
  {
    label: 'PRU',
    purpose:
      'Prix de revient unitaire moyen des titres encore détenus, calculé à partir des achats et ventes connus.',
    reading:
      'Il sert surtout à comparer le coût moyen d’achat avec la valeur actuelle ou le prix de marché.',
    caveat:
      'Il n’est pas affiché pour les supports suivis uniquement en montant, car il n’y a pas de quantité unitaire fiable.',
  },
  {
    label: 'TWR',
    purpose:
      'Performance du support en neutralisant l’effet des versements et retraits.',
    reading:
      'C’est l’indicateur le plus utile pour comparer deux supports entre eux, même si les montants investis sont différents.',
    caveat:
      'Il demande des valorisations cohérentes dans le temps. Avec trop peu d’historique, le calcul reste vide.',
  },
  {
    label: 'TRI',
    purpose:
      'Rendement annualisé personnel, calculé avec les dates exactes des achats, ventes, revenus et la dernière valorisation.',
    reading:
      'Il répond plutôt à la question : “combien cette position m’a rapporté selon mon calendrier d’investissement ?”.',
    caveat:
      'Il peut différer fortement du TWR si les achats ou ventes ont eu lieu à des moments très différents.',
  },
] as const;

/**
 * Opens a readable side drawer with detailed explanations for position metrics.
 *
 * @returns Drawer trigger and content for position indicator education.
 */
export function PositionIndicatorsHelpDrawer() {
  return (
    <Drawer direction="right">
      <DrawerTrigger
        className={cn(
          buttonVariants({ variant: 'surfaceGhost', size: 'sm' }),
          'text-muted-foreground',
        )}
      >
        <CircleQuestionMark aria-hidden="true" className="size-3.5" />
        Comprendre les indicateurs
      </DrawerTrigger>
      <DrawerContent className="w-full max-w-[min(100vw,42rem)] overflow-hidden border-border bg-card text-card-foreground sm:max-w-[42rem]">
        <DrawerHeader className="border-b border-border/70 px-5 py-5 text-left">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-3">
              <p className="text-accent text-xs font-medium uppercase tracking-[0.14em]">
                Positions
              </p>
              <DrawerTitle className="text-2xl font-semibold tracking-tight text-zinc-100">
                Comprendre les indicateurs
              </DrawerTitle>
              <DrawerDescription className="leading-6 text-muted-foreground">
                Ces calculs aident à lire la composition, le coût de revient et
                la performance d’une position. Ils ne remplacent pas les valeurs
                saisies : ils les interprètent à partir de l’historique
                disponible.
              </DrawerDescription>
            </div>
            <DrawerClose
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-app-fill text-muted-foreground transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
              aria-label="Fermer l’explication des indicateurs"
            >
              <X aria-hidden="true" className="h-4 w-4" />
            </DrawerClose>
          </div>
        </DrawerHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
          <div className="mb-5 rounded-lg border border-border/80 bg-app-fill px-4 py-4 text-sm leading-6 text-muted-foreground">
            <p>
              En pratique, comparez les supports avec le TWR, regardez votre
              expérience personnelle avec le TRI, puis utilisez le PRU et le
              poids pour comprendre le risque et le point d’entrée.
            </p>
          </div>
          <div className="space-y-4">
            {POSITION_INDICATOR_DETAILS.map((detail) => (
              <article
                key={detail.label}
                className="rounded-lg border border-border/80 bg-card/60 px-4 py-4"
              >
                <h3 className="text-lg font-semibold tracking-tight text-zinc-100">
                  {detail.label}
                </h3>
                <dl className="mt-3 space-y-3 text-sm leading-6">
                  <div>
                    <dt className="font-medium text-zinc-200">
                      À quoi ça sert
                    </dt>
                    <dd className="text-muted-foreground">{detail.purpose}</dd>
                  </div>
                  <div>
                    <dt className="font-medium text-zinc-200">
                      Comment le lire
                    </dt>
                    <dd className="text-muted-foreground">{detail.reading}</dd>
                  </div>
                  <div>
                    <dt className="font-medium text-zinc-200">
                      Quand rester prudent
                    </dt>
                    <dd className="text-muted-foreground">{detail.caveat}</dd>
                  </div>
                </dl>
              </article>
            ))}
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
