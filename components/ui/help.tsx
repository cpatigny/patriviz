'use client';

/**
 * @fileoverview Shared help triggers for compact contextual explanations.
 */

import { CircleHelp } from 'lucide-react';
import {
  useEffect,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react';

import { cn } from '@/lib/utils';
import { getBrowserMediaQuery } from '@/lib/browser/browser-apis';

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
  'inline-flex size-4 items-center justify-center rounded-full align-middle leading-none text-muted-foreground transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60';

type HelpTriggerProps = {
  action?: ReactNode;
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
  action,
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
          className={cn(helpTriggerClassName, className)}
        >
          <CircleHelp aria-hidden="true" className="size-3.5" />
        </TooltipTrigger>
        <TooltipContent
          align={align}
          side={side}
          className={cn(
            'max-w-[16rem] flex-col items-start text-left normal-case tracking-normal [&_[data-slot=help-action]]:text-background [&_[data-slot=help-action]]:underline [&_[data-slot=help-action]]:underline-offset-4 [&_[data-slot=help-action]]:hover:text-background/80 [&_[data-slot=help-action]]:hover:no-underline',
            contentClassName,
          )}
        >
          <span>{description}</span>
          {action}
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
  action,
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
        {action ? <div className="flex justify-start">{action}</div> : null}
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
  action,
  className,
  contentClassName,
  description,
  label,
  popoverClassName,
  tooltipClassName,
}: ResponsiveHelpProps) {
  const helpMode = useResponsiveHelpMode();

  if (helpMode === 'tooltip') {
    return (
      <HelpTooltip
        action={action}
        className={cn(className, tooltipClassName)}
        description={description}
        label={label}
        {...(contentClassName ? { contentClassName } : {})}
      />
    );
  }

  return (
    <HelpPopover
      action={action}
      className={cn(className, popoverClassName)}
      description={description}
      label={label}
      {...(contentClassName ? { contentClassName } : {})}
    />
  );
}

function useResponsiveHelpMode() {
  const [mode, setMode] = useState<'popover' | 'tooltip'>('tooltip');

  useEffect(() => {
    const mediaQuery = getBrowserMediaQuery(
      '(hover: hover) and (pointer: fine)',
    );

    if (!mediaQuery) {
      return;
    }

    const updateMode = () => {
      setMode(mediaQuery.matches ? 'tooltip' : 'popover');
    };

    updateMode();
    mediaQuery.addEventListener('change', updateMode);

    return () => {
      mediaQuery.removeEventListener('change', updateMode);
    };
  }, []);

  return mode;
}
