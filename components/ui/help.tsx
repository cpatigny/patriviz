'use client';

/**
 * @fileoverview Shared help triggers for compact contextual explanations.
 */

import { CircleHelp } from 'lucide-react';
import type { ComponentProps } from 'react';

import { cn } from '@/lib/utils';

import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from './popover';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from './tooltip';

const helpTriggerClassName =
  'inline-flex size-5 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60';

type HelpTriggerProps = {
  className?: string;
  contentClassName?: string;
  description: string;
  label: string;
};

type HelpTooltipProps = HelpTriggerProps &
  Pick<ComponentProps<typeof TooltipContent>, 'align' | 'side'>;

/**
 * Renders a compact question-mark trigger backed by a tooltip.
 *
 * @param props Tooltip label, description, and optional placement styling.
 * @returns Tooltip-backed help trigger for pointer and keyboard contexts.
 */
export function HelpTooltip({
  align,
  className,
  contentClassName,
  description,
  label,
  side,
}: HelpTooltipProps) {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger
          aria-label={`${label} : ${description}`}
          className={cn(helpTriggerClassName, 'size-4', className)}
        >
          <CircleHelp aria-hidden="true" className="size-3.5" />
        </TooltipTrigger>
        <TooltipContent
          align={align}
          side={side}
          className={cn(
            'max-w-[16rem] text-center normal-case tracking-normal',
            contentClassName,
          )}
        >
          {description}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

type HelpPopoverProps = HelpTriggerProps &
  Pick<ComponentProps<typeof PopoverContent>, 'align' | 'side'>;

/**
 * Renders a compact question-mark trigger backed by a popover.
 *
 * @param props Popover label, description, and optional placement styling.
 * @returns Popover-backed help trigger for tap-first contexts.
 */
export function HelpPopover({
  align = 'start',
  className,
  contentClassName,
  description,
  label,
  side = 'top',
}: HelpPopoverProps) {
  return (
    <Popover>
      <PopoverTrigger
        render={
          <button
            type="button"
            aria-label={`Aide : ${label}`}
            className={cn(helpTriggerClassName, className)}
          >
            <CircleHelp aria-hidden="true" className="size-3.5" />
          </button>
        }
      />
      <PopoverContent
        align={align}
        side={side}
        className={cn(
          'w-[16rem] rounded-xl border-border bg-card p-3 text-left',
          contentClassName,
        )}
      >
        <PopoverHeader>
          <PopoverTitle>{label}</PopoverTitle>
          <PopoverDescription>{description}</PopoverDescription>
        </PopoverHeader>
      </PopoverContent>
    </Popover>
  );
}

type ResponsiveHelpProps = HelpTriggerProps & {
  popoverClassName?: string;
  tooltipClassName?: string;
};

/**
 * Renders tooltip help for wider pointer-friendly layouts and popover help for
 * smaller tap-first layouts.
 *
 * @param props Shared label, description, and optional trigger styling.
 * @returns Responsive help trigger backed by tooltip and popover variants.
 */
export function ResponsiveHelp({
  className,
  contentClassName,
  description,
  label,
  popoverClassName,
  tooltipClassName,
}: ResponsiveHelpProps) {
  return (
    <>
      <span className="hidden lg:inline-flex">
        <HelpTooltip
          className={cn(className, tooltipClassName)}
          description={description}
          label={label}
          {...(contentClassName ? { contentClassName } : {})}
        />
      </span>
      <span className="inline-flex lg:hidden">
        <HelpPopover
          className={cn(className, popoverClassName)}
          description={description}
          label={label}
          {...(contentClassName ? { contentClassName } : {})}
        />
      </span>
    </>
  );
}
