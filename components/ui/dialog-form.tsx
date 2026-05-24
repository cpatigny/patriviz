/**
 * @fileoverview Shared dialog form composition helpers for product dialogs.
 */

import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

import { buttonVariants } from './button';
import {
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from './dialog';
import { CardLabel } from './card-label';

/**
 * Shared header for dialogs that present a form workflow.
 *
 * @param props Dialog label, title, description, and optional class overrides.
 * @returns A dialog header with the Patriviz form-dialog typography.
 */
export function DialogFormHeader({
  className,
  description,
  descriptionClassName,
  label,
  title,
}: {
  className?: string | undefined;
  description: ReactNode;
  descriptionClassName?: string | undefined;
  label: ReactNode;
  title: ReactNode;
}) {
  return (
    <DialogHeader className={className}>
      <CardLabel>{label}</CardLabel>
      <DialogTitle className="text-xl font-semibold tracking-tight text-white">
        {title}
      </DialogTitle>
      <DialogDescription
        className={cn(
          'text-sm leading-6 text-muted-foreground',
          descriptionClassName,
        )}
      >
        {description}
      </DialogDescription>
    </DialogHeader>
  );
}

/**
 * Shared primary trigger for form dialogs.
 *
 * @param props Base dialog trigger props plus optional className overrides.
 * @returns A Base UI dialog trigger with the app's primary CTA styling.
 */
export function PrimaryDialogTrigger({
  className,
  ...props
}: React.ComponentProps<typeof DialogTrigger>) {
  return (
    <DialogTrigger
      className={cn(
        buttonVariants({ size: 'lg' }),
        'rounded-xl border-[var(--app-action-primary-border)] bg-[var(--app-action-primary-surface)] py-[0.6875rem] text-[var(--app-action-primary-text)] hover:bg-app-action-primary-hover hover:text-[var(--app-action-primary-text)] focus-visible:ring-[var(--app-action-primary-ring)]',
        className,
      )}
      {...props}
    />
  );
}

/**
 * Shared secondary trigger for form dialogs.
 *
 * @param props Base dialog trigger props plus optional className overrides.
 * @returns A Base UI dialog trigger with the app's secondary CTA styling.
 */
export function SecondaryDialogTrigger({
  className,
  ...props
}: React.ComponentProps<typeof DialogTrigger>) {
  return (
    <DialogTrigger
      className={cn(
        buttonVariants({ variant: 'outline', size: 'lg' }),
        'rounded-xl border-app-border bg-card/80 py-[0.6875rem] text-white hover:border-app-border-hover hover:bg-card focus-visible:ring-white/20',
        className,
      )}
      {...props}
    />
  );
}
