'use client';

/**
 * @fileoverview Drawer explaining position allocation and performance indicators.
 */

import { X } from 'lucide-react';

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { DrawerHelpTrigger } from '@/components/ui/drawer-help-trigger';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from '@/components/ui/drawer';
import { ResponsiveHelp } from '@/components/ui/help';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';

const POSITION_INDICATOR_DETAILS = [
  {
    label: 'Poids',
    fullName: 'Poids dans la poche investie valorisée',
    purpose:
      'Mesure la concentration de cette ligne par rapport aux autres positions valorisées du compte, liquidités exclues.',
    reading:
      'Plus le poids est élevé, plus une variation de cette position influence la valeur investie du compte. C’est un indicateur de répartition et de concentration, pas de performance.',
    example:
      'Si les positions valorisées totalisent 20 000 € et que cette ligne vaut 5 000 €, son poids est de 25 %.',
    caveat:
      'Le chiffre exclut les liquidités et dépend des dernières valorisations saisies. Si une position n’a pas de valeur récente, le poids peut être absent.',
  },
  {
    label: 'PRU',
    fullName: 'Prix de revient unitaire',
    purpose:
      'Indique le coût moyen d’acquisition d’une unité encore détenue, calculé à partir des achats et ventes connus.',
    reading:
      'Il sert à comparer votre prix moyen d’entrée avec la valeur actuelle. Si la valeur actuelle est au-dessus du PRU, la position est en plus-value latente avant fiscalité et frais non modélisés.',
    example:
      'Si vous avez acheté 10 titres à 100 € puis 10 titres à 200 €, le PRU est de 150 € par titre avant frais et ventes partielles.',
    caveat:
      'Il n’est pas affiché pour les supports suivis uniquement en montant, car il n’y a pas de quantité unitaire fiable.',
  },
  {
    label: 'TWR',
    fullName: 'Time Weighted Return',
    purpose:
      'Montre ce que le support a gagné ou perdu, sans tenir compte du moment où vous avez ajouté ou retiré de l’argent.',
    reading:
      'C’est l’indicateur le plus utile pour comparer deux supports entre eux. Si vous avez versé beaucoup d’argent juste avant une hausse ou une baisse, le TWR évite que ce versement donne une image trompeuse de la performance du support.',
    example:
      'Si un support passe de 1 000 € à 1 100 €, puis que vous ajoutez 900 €, sa valeur devient 2 000 €. Le gain du support reste +10 % : le TWR ignore l’apport de 900 €.',
    caveat:
      'Il demande des valorisations cohérentes dans le temps. Avec trop peu d’historique, le calcul reste vide.',
  },
  {
    label: 'TRI',
    fullName: 'Taux de rendement interne annualisé',
    purpose:
      'Mesure votre rendement annualisé personnel en tenant compte des montants investis, des retraits, des revenus, de la dernière valorisation et surtout de leurs dates.',
    reading:
      'Il répond à la question : “à quel taux annuel équivalent mes flux auraient-ils produit la valeur actuelle ?”. Patriviz affiche une lecture depuis le début et, quand une valorisation proche existe, une lecture sur les 12 derniers mois.',
    example:
      'Si vous investissez 1 000 € le 1er janvier et que la position vaut 1 100 € un an plus tard, le TRI est proche de 10 %. Si les 1 000 € ont été investis seulement un mois avant la valorisation, le TRI annualisé devient beaucoup plus élevé.',
    caveat:
      'Il peut différer fortement du TWR si les achats ou ventes ont eu lieu à des moments très différents. Comme il est annualisé, Patriviz ne l’affiche pas avec moins d’un an d’historique. Le TRI 12 mois demande aussi une valorisation proche d’il y a un an.',
  },
] as const;

export type PositionIndicatorLabel =
  (typeof POSITION_INDICATOR_DETAILS)[number]['label'];

type PositionIndicatorsHelpDrawerProps = {
  indicator?: PositionIndicatorLabel;
  triggerVariant?: 'button' | 'icon';
};

/**
 * Opens a readable side drawer with detailed explanations for position metrics.
 *
 * @param props Optional focused indicator and trigger style.
 * @returns Drawer trigger and content for position indicator education.
 */
export function PositionIndicatorsHelpDrawer({
  indicator,
  triggerVariant = 'button',
}: PositionIndicatorsHelpDrawerProps) {
  const isIconTrigger = triggerVariant === 'icon';
  const details = getPositionIndicatorDetails(indicator);
  const drawerTitle = getDrawerTitle(indicator);
  const drawerDescription = getDrawerDescription(indicator, details[0]);

  return (
    <Drawer direction="right">
      {isIconTrigger ? (
        <DrawerTrigger
          aria-label={`Comprendre ${indicator}`}
          className="inline rounded-sm text-[0.68rem] font-medium lowercase text-app-accent-soft underline underline-offset-4 transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
        >
          c’est quoi ?
        </DrawerTrigger>
      ) : (
        <DrawerHelpTrigger>Comprendre les indicateurs</DrawerHelpTrigger>
      )}
      <PositionIndicatorsDrawerContent
        details={details}
        drawerDescription={drawerDescription}
        drawerTitle={drawerTitle}
        framedDetails={!indicator}
      />
    </Drawer>
  );
}

/**
 * Renders compact indicator help with a touch-aware popover/tooltip and a
 * drawer action for the full explanation.
 */
export function PositionIndicatorResponsiveHelp({
  indicator,
}: {
  indicator: PositionIndicatorLabel;
}) {
  const details = getPositionIndicatorDetails(indicator);
  const focusedDetail = details[0];

  if (!focusedDetail) {
    return null;
  }

  return (
    <Drawer direction="right">
      <ResponsiveHelp
        action={
          <DrawerTrigger
            data-slot="help-action"
            className="mt-1 rounded-sm text-left text-xs font-medium text-app-accent-soft underline underline-offset-4 transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
          >
            Voir le détail
          </DrawerTrigger>
        }
        contentClassName="max-w-[18rem]"
        description={focusedDetail.purpose}
        label={indicator}
      />
      <PositionIndicatorsDrawerContent
        details={details}
        drawerDescription={getDrawerDescription(indicator, focusedDetail)}
        drawerTitle={getDrawerTitle(indicator)}
        framedDetails={false}
      />
    </Drawer>
  );
}

function PositionIndicatorsDrawerContent({
  details,
  drawerDescription,
  drawerTitle,
  framedDetails,
}: {
  details: readonly (typeof POSITION_INDICATOR_DETAILS)[number][];
  drawerDescription: string;
  drawerTitle: string;
  framedDetails: boolean;
}) {
  const focusedDetail = details[0];

  if (!focusedDetail) {
    return null;
  }

  return (
    <DrawerContent className="w-full max-w-[min(100vw,42rem)] overflow-hidden border-border bg-card text-card-foreground sm:max-w-[42rem]">
      <DrawerHeader className="border-b border-border/70 px-5 py-5 text-left">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-3">
            <p className="text-accent text-xs font-medium uppercase tracking-[0.14em]">
              Positions
            </p>
            <DrawerTitle className="text-2xl font-semibold tracking-tight text-zinc-100">
              {drawerTitle}
            </DrawerTitle>
            <DrawerDescription className="leading-6 text-muted-foreground">
              {drawerDescription}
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
      <ScrollArea
        className="min-h-0 flex-1 after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:h-8 after:bg-gradient-to-t after:from-card after:to-transparent after:opacity-0 data-[overflow-y-end]:after:opacity-100"
        contentClassName="min-w-0 px-5 py-5"
        viewportClassName="pr-5"
      >
        {framedDetails ? (
          <>
            <PositionIndicatorsSummaryPanel />
            <PositionIndicatorDetailsAccordion details={details} />
          </>
        ) : (
          <PositionIndicatorDetailPanel detail={focusedDetail} framed={false} />
        )}
        <ScrollBar />
      </ScrollArea>
    </DrawerContent>
  );
}

function PositionIndicatorsSummaryPanel() {
  return (
    <div className="mb-5 rounded-lg border border-app-accent/30 bg-app-accent-muted/15 px-4 py-4 text-sm leading-6 text-muted-foreground">
      <p className="font-medium text-zinc-100">
        Lecture rapide des indicateurs
      </p>
      <p className="mt-2">
        Comparez les supports avec le TWR, regardez votre expérience personnelle
        avec le TRI, puis utilisez le PRU et le poids pour comprendre le risque
        et le point d’entrée.
      </p>
    </div>
  );
}

function PositionIndicatorDetailsAccordion({
  details,
}: {
  details: readonly (typeof POSITION_INDICATOR_DETAILS)[number][];
}) {
  return (
    <Accordion
      multiple
      className="gap-3"
      defaultValue={details[0] ? [details[0].label] : undefined}
    >
      {details.map((detail) => (
        <AccordionItem
          key={detail.label}
          className="overflow-hidden rounded-lg border border-border/80 bg-card/60"
          value={detail.label}
        >
          <AccordionTrigger className="px-4 py-3 hover:no-underline">
            <span className="min-w-0">
              <span className="block text-base font-semibold tracking-tight text-zinc-100">
                {detail.label}
              </span>
              <span className="mt-1 block text-sm font-normal text-muted-foreground">
                {detail.fullName}
              </span>
            </span>
          </AccordionTrigger>
          <AccordionContent className="px-4 pb-4">
            <PositionIndicatorDetailBody detail={detail} />
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}

function PositionIndicatorDetailPanel({
  detail,
  framed,
}: {
  detail: (typeof POSITION_INDICATOR_DETAILS)[number];
  framed: boolean;
}) {
  const content = (
    <>
      <div
        className={cn(
          framed ? 'border-b border-border/70 bg-app-fill px-4 py-3' : 'pb-4',
        )}
      >
        <h3 className="text-lg font-semibold tracking-tight text-zinc-100">
          {detail.label}
        </h3>
        <p className="mt-1 text-sm text-muted-foreground">{detail.fullName}</p>
      </div>
      <div className={cn(framed ? 'px-4 py-4' : 'pt-1')}>
        <PositionIndicatorDetailBody detail={detail} />
      </div>
    </>
  );

  if (!framed) {
    return <article>{content}</article>;
  }

  return (
    <article className="overflow-hidden rounded-lg border border-border/80 bg-card/60">
      {content}
    </article>
  );
}

function PositionIndicatorDetailBody({
  detail,
}: {
  detail: (typeof POSITION_INDICATOR_DETAILS)[number];
}) {
  return (
    <dl className="space-y-4 text-sm leading-6">
      <div>
        <dt className="text-accent text-xs font-medium uppercase tracking-[0.14em]">
          À quoi ça sert
        </dt>
        <dd className="mt-1 text-muted-foreground">{detail.purpose}</dd>
      </div>
      <div>
        <dt className="text-accent text-xs font-medium uppercase tracking-[0.14em]">
          Comment le lire
        </dt>
        <dd className="mt-1 text-muted-foreground">{detail.reading}</dd>
      </div>
      <div className="rounded-md border border-app-accent/25 bg-app-accent-muted/12 px-3 py-3">
        <dt className="text-accent text-xs font-medium uppercase tracking-[0.14em]">
          Exemple
        </dt>
        <dd className="mt-1 text-zinc-200">{detail.example}</dd>
      </div>
      <div>
        <dt className="text-accent text-xs font-medium uppercase tracking-[0.14em]">
          Quand rester prudent
        </dt>
        <dd className="mt-1 text-muted-foreground">{detail.caveat}</dd>
      </div>
    </dl>
  );
}

function getPositionIndicatorDetails(
  indicator: PositionIndicatorLabel | undefined,
) {
  if (!indicator) {
    return POSITION_INDICATOR_DETAILS;
  }

  return POSITION_INDICATOR_DETAILS.filter(
    (detail) => detail.label === indicator,
  );
}

function getDrawerTitle(indicator: PositionIndicatorLabel | undefined) {
  return indicator ? `Comprendre ${indicator}` : 'Comprendre les indicateurs';
}

function getDrawerDescription(
  indicator: PositionIndicatorLabel | undefined,
  focusedDetail: (typeof POSITION_INDICATOR_DETAILS)[number] | undefined,
) {
  if (indicator && focusedDetail) {
    return focusedDetail.purpose;
  }

  return 'Ces calculs aident à lire la composition, le coût de revient et la performance d’une position. Ils ne remplacent pas les valeurs saisies : ils les interprètent à partir de l’historique disponible.';
}
