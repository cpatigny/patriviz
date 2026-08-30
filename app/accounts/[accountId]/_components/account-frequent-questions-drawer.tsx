'use client';

/**
 * @fileoverview On-demand account FAQ drawer that reuses the account-kind FAQ
 * selection owned by the legacy FAQ section.
 */

import { useState, type ReactNode } from 'react';
import { CircleHelp, X } from 'lucide-react';

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from '@/components/ui/drawer';
import { PORTFOLIO_ACCOUNT_KIND_LABELS } from '@/lib/constants/portfolio';
import type { PortfolioAccountKind } from '@/lib/types/portfolio';

import { getAccountDetailFaqItems } from './account-detail-faq-section';

export const ACCOUNT_FAQ_TOPICS = {
  fiscality: 'fiscality',
  general: 'general',
  operations: 'operations',
  supports: 'supports',
  valuations: 'valuations',
} as const;

export type AccountFaqTopic =
  (typeof ACCOUNT_FAQ_TOPICS)[keyof typeof ACCOUNT_FAQ_TOPICS];

type AccountFrequentQuestionsDrawerProps = {
  accountKind: PortfolioAccountKind;
  initialTopic?: AccountFaqTopic;
  trigger?: ReactNode;
};

const ACCOUNT_FAQ_TOPIC_LABELS: Record<AccountFaqTopic, string> = {
  fiscality: 'Fiscalité',
  general: 'Général',
  operations: 'Opérations',
  supports: 'Supports',
  valuations: 'Valorisations',
};
const ACCOUNT_FAQ_TOPIC_VALUES = Object.values(
  ACCOUNT_FAQ_TOPICS,
) as AccountFaqTopic[];

/**
 * Opens account-kind-specific explanations without keeping the full FAQ in
 * the page flow.
 *
 * @param props Account kind, optional contextual topic and trigger content.
 * @returns A responsive drawer containing existing FAQ strings unchanged.
 */
export function AccountFrequentQuestionsDrawer({
  accountKind,
  initialTopic = ACCOUNT_FAQ_TOPICS.general,
  trigger,
}: AccountFrequentQuestionsDrawerProps) {
  const [activeTopic, setActiveTopic] = useState(initialTopic);
  const accountLabel = PORTFOLIO_ACCOUNT_KIND_LABELS[accountKind];
  const items = getAccountFaqItemsForTopic(accountKind, activeTopic);

  return (
    <Drawer direction="right">
      <DrawerTrigger
        aria-label={trigger ? undefined : 'Ouvrir les questions fréquentes'}
        className={
          trigger
            ? 'rounded-lg text-sm font-medium text-app-accent-soft underline underline-offset-4 transition hover:text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50'
            : 'inline-flex size-8 items-center justify-center rounded-full border border-border bg-background text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50'
        }
      >
        {trigger ?? <CircleHelp aria-hidden="true" className="size-4" />}
      </DrawerTrigger>
      <DrawerContent className="h-[100dvh] w-full max-w-[min(100vw,42rem)] overflow-hidden border-border bg-card sm:h-full sm:max-w-[42rem]">
        <DrawerHeader className="shrink-0 border-b border-border/70 px-5 py-5 text-left !text-left group-data-[vaul-drawer-direction=bottom]/drawer-content:text-left">
          <div className="flex w-full items-start justify-between gap-4">
            <div className="min-w-0 space-y-3">
              <p
                data-testid="account-faq-active-topic"
                className="text-xs font-medium uppercase tracking-[0.14em] text-accent"
              >
                {ACCOUNT_FAQ_TOPIC_LABELS[activeTopic]}
              </p>
              <DrawerTitle className="text-2xl font-semibold tracking-tight text-foreground">
                Questions fréquentes
              </DrawerTitle>
              <DrawerDescription className="leading-6 text-muted-foreground">
                Comprendre comment Patriviz suit ce {accountLabel} : valeur
                affichée, point de départ et mouvements.
              </DrawerDescription>
            </div>
            <DrawerClose
              aria-label="Fermer les questions fréquentes"
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-border bg-background text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <X aria-hidden="true" className="size-4" />
            </DrawerClose>
          </div>
        </DrawerHeader>
        <nav
          aria-label="Thèmes des questions fréquentes"
          className="flex shrink-0 gap-2 overflow-x-auto border-b border-border/70 px-5 py-3"
        >
          {ACCOUNT_FAQ_TOPIC_VALUES.map((topic) => (
            <button
              key={topic}
              aria-pressed={activeTopic === topic}
              className="shrink-0 rounded-full border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground aria-pressed:border-primary/40 aria-pressed:bg-primary/10 aria-pressed:text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              type="button"
              onClick={() => setActiveTopic(topic)}
            >
              {ACCOUNT_FAQ_TOPIC_LABELS[topic]}
            </button>
          ))}
        </nav>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-3">
          <Accordion className="divide-y divide-border">
            {items.map((item) => (
              <AccordionItem
                key={item.question}
                className="border-b-0"
                value={item.question}
              >
                <AccordionTrigger className="py-4 text-base hover:no-underline">
                  {item.question}
                </AccordionTrigger>
                <AccordionContent className="pb-4 text-sm leading-6 text-muted-foreground">
                  <p>{item.answer}</p>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </DrawerContent>
    </Drawer>
  );
}

/**
 * Groups the already selected FAQ items for contextual entry points while
 * preserving item text and source order. A topic without a matching item
 * falls back to the account's complete FAQ rather than hiding help content.
 */
function getAccountFaqItemsForTopic(
  accountKind: PortfolioAccountKind,
  topic: AccountFaqTopic,
) {
  const items = getAccountDetailFaqItems(accountKind);

  if (topic === ACCOUNT_FAQ_TOPICS.general) {
    return items;
  }

  const matchingItems = items.filter((item) =>
    getAccountFaqTopicMatcher(topic).test(item.question),
  );

  return matchingItems.length > 0 ? matchingItems : items;
}

/**
 * Returns the presentation-only matcher used to focus an FAQ topic.
 */
function getAccountFaqTopicMatcher(topic: Exclude<AccountFaqTopic, 'general'>) {
  switch (topic) {
    case ACCOUNT_FAQ_TOPICS.supports:
      return /support|position initiale|actif/i;
    case ACCOUNT_FAQ_TOPICS.operations:
      return /opération|mouvement|versement|retrait|achat|vente|dépôt|intérêt/i;
    case ACCOUNT_FAQ_TOPICS.valuations:
      return /valorisation|valeur|solde relevé|prix de marché/i;
    case ACCOUNT_FAQ_TOPICS.fiscality:
      return /date d’ouverture|disponibilité/i;
  }
}
