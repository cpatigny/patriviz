'use client';

/** @fileoverview Contextual FAQ section for account detail pages. */
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { PORTFOLIO_ACCOUNT_KIND_LABELS } from '@/lib/constants/portfolio';
import type { PortfolioAccountKind } from '@/lib/types/portfolio';
import { getAccountDetailFaqItems } from './account-detail-faq-content';
export { getAccountDetailFaqItems } from './account-detail-faq-content';
type AccountDetailFaqSectionProps = { accountKind: PortfolioAccountKind };

/**
 * Renders the contextual account FAQ.
 *
 * @param props Account kind used to choose FAQ copy.
 * @returns FAQ section for account detail pages.
 */
export function AccountDetailFaqSection({
  accountKind,
}: AccountDetailFaqSectionProps) {
  const items = getAccountDetailFaqItems(accountKind);
  const accountLabel = PORTFOLIO_ACCOUNT_KIND_LABELS[accountKind];

  return (
    <section className="mt-10 border-t border-border pt-8">
      <div className="max-w-3xl space-y-5">
        <div className="space-y-2">
          <h2 className="text-xl font-semibold tracking-normal text-foreground">
            Questions fréquentes
          </h2>
          <p className="text-sm leading-6 text-muted-foreground">
            Comprendre comment Patriviz suit ce {accountLabel} : valeur
            affichée, point de départ et mouvements.
          </p>
        </div>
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
    </section>
  );
}
