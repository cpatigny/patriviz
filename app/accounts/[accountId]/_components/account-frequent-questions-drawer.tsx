'use client';

/**
 * @fileoverview On-demand, account-specific FAQ drawer with nonempty topics.
 */

import { useEffect, useRef, useState, type ReactNode } from 'react';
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
import {
  ACCOUNT_FAQ_TOPICS,
  getAccountFaqTopicItemIndexes,
  type AccountFaqTopic,
} from './account-frequent-questions-topics';

type AccountFrequentQuestionsDrawerProps = {
  accountKind: PortfolioAccountKind;
  initialTopic?: AccountFaqTopic;
  trigger?: ReactNode;
  headerAction?: boolean;
};

const ACCOUNT_FAQ_TOPIC_LABELS: Record<AccountFaqTopic, string> = {
  fiscality: 'Fiscalité',
  general: 'Toutes les questions',
  operations: 'Opérations',
  supports: 'Supports',
  valuations: 'Valorisations',
};
const ACCOUNT_FAQ_TOPIC_VALUES: AccountFaqTopic[] = [
  'general',
  'operations',
  'supports',
  'valuations',
  'fiscality',
];

/**
 * Opens account-kind-specific explanations without keeping the full FAQ in
 * the page flow.
 *
 * @param props Account kind, optional contextual topic and trigger content.
 * @returns A responsive drawer containing contextual account guidance.
 */
export function AccountFrequentQuestionsDrawer({
  accountKind,
  initialTopic = ACCOUNT_FAQ_TOPICS.general,
  trigger,
  headerAction = false,
}: AccountFrequentQuestionsDrawerProps) {
  const [open, setOpen] = useState(false);
  const availableTopics = ACCOUNT_FAQ_TOPIC_VALUES.filter(
    (topic) => getAccountFaqItemsForTopic(accountKind, topic).length > 0,
  );
  const entryTopic = availableTopics.includes(initialTopic)
    ? initialTopic
    : ACCOUNT_FAQ_TOPICS.general;
  const [activeTopic, setActiveTopic] = useState(entryTopic);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const wasOpenRef = useRef(false);
  const accountLabel = PORTFOLIO_ACCOUNT_KIND_LABELS[accountKind];
  const items = getAccountFaqItemsForTopic(accountKind, activeTopic);

  useEffect(() => {
    if (wasOpenRef.current && !open) {
      triggerRef.current?.focus();
    }

    wasOpenRef.current = open;
  }, [open]);

  return (
    <Drawer
      autoFocus
      direction="right"
      open={open}
      onOpenChange={(nextOpen) => {
        if (nextOpen) {
          setActiveTopic(entryTopic);
        }

        setOpen(nextOpen);
      }}
    >
      <DrawerTrigger
        aria-label={
          trigger
            ? undefined
            : `Ouvrir les questions fréquentes${headerAction ? ' — Aide' : ''}`
        }
        className={
          headerAction
            ? 'inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border bg-secondary px-3 text-sm font-medium text-foreground transition hover:bg-app-fill-hover focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:size-8 sm:rounded-full sm:bg-background sm:px-0 sm:text-muted-foreground'
            : trigger
              ? 'rounded-lg text-sm font-medium text-app-accent-soft underline underline-offset-4 transition hover:text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50'
              : 'inline-flex size-8 items-center justify-center rounded-full border border-border bg-background text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50'
        }
        ref={triggerRef}
      >
        {trigger ?? (
          <CircleHelp
            aria-hidden="true"
            className={headerAction ? 'hidden size-4 sm:block' : 'size-4'}
          />
        )}
        {headerAction ? <span className="sm:hidden">Aide</span> : null}
      </DrawerTrigger>
      <DrawerContent className="h-[100dvh] overflow-hidden border-border bg-card data-[vaul-drawer-direction=right]:!w-full data-[vaul-drawer-direction=right]:!max-w-full data-[vaul-drawer-direction=right]:!rounded-none sm:h-full sm:data-[vaul-drawer-direction=right]:!w-full sm:data-[vaul-drawer-direction=right]:!max-w-[42rem] sm:data-[vaul-drawer-direction=right]:!rounded-l-[1.5rem]">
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
          {availableTopics.map((topic) => (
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
                <AccordionTrigger
                  className="py-4 text-base hover:no-underline"
                  data-testid="account-faq-question"
                >
                  {item.question}
                </AccordionTrigger>
                <AccordionContent className="pb-4 text-sm leading-6 text-muted-foreground">
                  <p>{item.answer}</p>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
          {items.length === 0 ? (
            <p className="py-4 text-sm leading-6 text-muted-foreground">
              Aucune question fréquente existante ne concerne directement ce
              thème.
            </p>
          ) : null}
        </div>
      </DrawerContent>
    </Drawer>
  );
}

/**
 * Selects questions for a contextual entry point in source order.
 * Empty topics are omitted from navigation and fall back to all questions on open.
 */
function getAccountFaqItemsForTopic(
  accountKind: PortfolioAccountKind,
  topic: AccountFaqTopic,
) {
  const items = getAccountDetailFaqItems(accountKind);

  if (topic === ACCOUNT_FAQ_TOPICS.general) {
    return items;
  }

  return getAccountFaqTopicItemIndexes(accountKind, topic)
    .map((itemIndex) => items[itemIndex])
    .filter((item) => item !== undefined);
}
