/**
 * @fileoverview Shared dashboard drawer for portfolio tax estimate details.
 */

import { X } from 'lucide-react';

import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from '@/components/ui/drawer';

export type DashboardTaxDetail = {
  actions?: readonly {
    href: string;
    label: string;
  }[];
  amount?: string | undefined;
  amountLabel?: string | undefined;
  href?: string | null;
  label: string;
  reason: string;
  requirements?: readonly string[];
};

/**
 * Opens a readable side drawer for dashboard tax estimate details.
 *
 * @param props Drawer title, summary, trigger label, and detail rows.
 * @returns Dashboard tax detail drawer.
 */
export function DashboardTaxDetailsDrawer({
  description,
  details,
  title,
  triggerLabel,
}: {
  description: string;
  details: readonly DashboardTaxDetail[];
  title: string;
  triggerLabel: string;
}) {
  return (
    <Drawer direction="right">
      <DrawerTrigger className="font-medium text-white underline underline-offset-4 hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60">
        {triggerLabel}
      </DrawerTrigger>
      <DrawerContent className="w-full max-w-[min(100vw,34rem)] overflow-hidden border-border bg-card text-card-foreground sm:max-w-[34rem]">
        <DrawerHeader className="border-b border-border/70 px-5 py-5 text-left">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-2">
              <DrawerTitle className="text-lg font-semibold text-zinc-100">
                {title}
              </DrawerTitle>
              <DrawerDescription className="leading-6 text-muted-foreground">
                {description}
              </DrawerDescription>
            </div>
            <DrawerClose
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-app-fill text-muted-foreground transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
              aria-label="Fermer le détail fiscal"
            >
              <X aria-hidden="true" className="h-4 w-4" />
            </DrawerClose>
          </div>
        </DrawerHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
          <ul className="space-y-3 text-sm leading-6 text-muted-foreground">
            {details.map((detail) => (
              <li
                className="rounded-lg border border-border/70 bg-muted/10 px-3 py-3"
                key={detail.label}
              >
                <div className="space-y-2">
                  <div>
                    <span className="font-medium text-white">
                      {detail.label}
                    </span>
                    <p className="mt-1 text-sm leading-6">{detail.reason}</p>
                  </div>
                  {detail.requirements && detail.requirements.length > 0 ? (
                    <div className="text-xs leading-5">
                      <span className="font-medium uppercase tracking-[0.14em] text-zinc-100">
                        Données à compléter
                      </span>
                      <ul className="mt-1 list-disc space-y-1 pl-4">
                        {detail.requirements.map((requirement) => (
                          <li key={requirement}>{requirement}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  {getDashboardTaxDetailActions(detail).length > 0 ? (
                    <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
                      {getDashboardTaxDetailActions(detail).map((action) => (
                        <a
                          href={action.href}
                          key={action.href}
                          className="font-medium text-white underline underline-offset-4 hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
                        >
                          {action.label}
                        </a>
                      ))}
                    </div>
                  ) : null}
                </div>
                {detail.amount && detail.amountLabel ? (
                  <p className="mt-3 border-t border-border/60 pt-2 text-xs leading-5 text-muted-foreground">
                    {detail.amountLabel} :{' '}
                    <span className="font-mono font-medium tabular-nums text-zinc-100">
                      {detail.amount}
                    </span>
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      </DrawerContent>
    </Drawer>
  );
}

function getDashboardTaxDetailActions(detail: DashboardTaxDetail) {
  if (detail.actions && detail.actions.length > 0) {
    if (detail.actions.length === 1) {
      return [{ ...detail.actions[0], label: 'Modifier' }];
    }

    return detail.actions;
  }

  return detail.href ? [{ href: detail.href, label: 'Modifier' }] : [];
}
