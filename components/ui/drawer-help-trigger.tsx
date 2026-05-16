/**
 * @fileoverview Shared trigger for educational drawer explanations.
 */

'use client';

import { BookOpenText } from 'lucide-react';
import type React from 'react';

import { buttonVariants } from '@/components/ui/button';
import { DrawerTrigger } from '@/components/ui/drawer';
import { cn } from '@/lib/utils';

type DrawerHelpTriggerProps = React.ComponentProps<typeof DrawerTrigger> & {
  icon?: React.ReactNode;
};

/**
 * Renders the highlighted trigger used to open explanatory drawers.
 *
 * @param props Drawer trigger props and an optional custom icon.
 * @returns A consistently styled drawer trigger.
 */
export function DrawerHelpTrigger({
  children,
  className,
  icon,
  ...props
}: DrawerHelpTriggerProps) {
  return (
    <DrawerTrigger
      className={cn(
        buttonVariants({ variant: 'outline', size: 'default' }),
        'w-full justify-start border-transparent bg-app-accent-muted/80 px-3.5 py-2 font-semibold text-app-accent-soft shadow-[0_0_0_1px_hsl(var(--app-accent)/0.25)] hover:border-transparent hover:bg-[rgb(53_215_164_/_0.18)] hover:text-white aria-expanded:border-transparent aria-expanded:bg-[rgb(53_215_164_/_0.18)] aria-expanded:text-white aria-expanded:shadow-[0_0_0_1px_hsl(var(--app-accent)/0.38)] sm:w-auto',
        className,
      )}
      {...props}
    >
      <span className="inline-flex size-5 items-center justify-center text-app-accent-soft transition-colors group-hover/button:text-white">
        {icon ?? <BookOpenText aria-hidden="true" className="size-3.5" />}
      </span>
      {children}
    </DrawerTrigger>
  );
}
