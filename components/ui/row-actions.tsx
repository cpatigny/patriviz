'use client';

/**
 * @fileoverview Shared compact row-action controls for dense data tables and
 * mobile stacked rows.
 */

import type { ComponentProps, ReactNode } from 'react';

import { Ellipsis } from 'lucide-react';

import { cn } from '@/lib/utils';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from './dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from './tooltip';

const inlineButtonVariants = {
  default:
    'bg-muted text-zinc-200 hover:bg-muted/80 hover:text-white focus-visible:ring-white/20',
  destructive:
    'bg-app-danger-surface text-app-danger-text hover:bg-app-danger-surface-hover hover:text-app-danger-text-hover focus-visible:ring-red-500/30',
  negative:
    'bg-red-500/10 text-red-300 hover:bg-red-500/18 hover:text-red-200 focus-visible:ring-red-500/30',
  positive:
    'bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/18 hover:text-emerald-200 focus-visible:ring-emerald-500/30',
} as const;

type InlineRowActionButtonVariant = keyof typeof inlineButtonVariants;

/**
 * Inline row-action button group used by mobile row layouts.
 *
 * @param props Button children and optional className override.
 * @returns A compact flex row for icon-only row actions.
 */
export function InlineRowActionGroup({
  className,
  ...props
}: ComponentProps<'div'>) {
  return (
    <div className={cn('flex items-center gap-1.5', className)} {...props} />
  );
}

/**
 * Icon-only row action button with optional tooltip support.
 *
 * @param props Button label, icon, click handler, variant, and tooltip copy.
 * @returns A compact accessible icon button for row actions.
 */
export function InlineRowActionButton({
  children,
  className,
  label,
  tooltip = false,
  variant = 'default',
  ...props
}: Omit<ComponentProps<'button'>, 'aria-label'> & {
  label: string;
  tooltip?: boolean | string | undefined;
  variant?: InlineRowActionButtonVariant | undefined;
}) {
  const button = (
    <button
      type="button"
      className={cn(
        'inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md transition-colors disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 [&_svg]:h-3.5 [&_svg]:w-3.5',
        inlineButtonVariants[variant],
        className,
      )}
      aria-label={label}
      {...props}
    >
      {children}
    </button>
  );

  if (!tooltip) {
    return button;
  }

  return (
    <Tooltip>
      <TooltipTrigger render={button} />
      <TooltipContent>{tooltip === true ? label : tooltip}</TooltipContent>
    </Tooltip>
  );
}

/**
 * Ellipsis-triggered dropdown menu for row actions.
 *
 * @param props Accessible label, children menu items, and optional class names.
 * @returns A compact row actions dropdown aligned to the row end.
 */
export function RowActionsMenu({
  children,
  className,
  label,
}: {
  children: ReactNode;
  className?: string | undefined;
  label: string;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          'inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-zinc-400 transition-colors hover:bg-muted hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20',
          className,
        )}
        aria-label={label}
      >
        <Ellipsis aria-hidden="true" className="h-4 w-4" />
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="min-w-40" keepMounted>
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * Shared row-actions dropdown item with consistent icon sizing.
 *
 * @param props Item label, icon, click handler, and visual variant.
 * @returns A row action menu item.
 */
export function RowActionsMenuItem({
  children,
  icon,
  ...props
}: ComponentProps<typeof DropdownMenuItem> & {
  icon: ReactNode;
}) {
  return (
    <DropdownMenuItem {...props}>
      <span className="flex shrink-0 items-center justify-center [&_svg]:h-4 [&_svg]:w-4">
        {icon}
      </span>
      <span>{children}</span>
    </DropdownMenuItem>
  );
}
