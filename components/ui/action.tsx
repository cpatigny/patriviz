import type * as React from 'react';
import Link from 'next/link';
import { cva, type VariantProps } from 'class-variance-authority';
import { ArrowLeft, ArrowRight } from 'lucide-react';

import { cn } from '@/lib/utils';

import { Button } from './button';

const actionVariants = cva(
  'group inline-flex items-center justify-center gap-2 rounded-xl border text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
  {
    variants: {
      variant: {
        accent:
          'border-accent bg-accent text-accent-foreground shadow-none hover:bg-app-action-primary-hover hover:text-accent-foreground focus-visible:ring-accent focus-visible:ring-offset-background dark:hover:bg-accent/90',
        accentOutline:
          'border-accent bg-transparent text-accent shadow-none hover:bg-app-accent-muted hover:text-accent focus-visible:ring-accent focus-visible:ring-offset-background',
        primary:
          'border-[var(--app-action-primary-border)] bg-[var(--app-action-primary-surface)] text-[var(--app-action-primary-text)] shadow-none hover:border-[var(--app-action-primary-border)] hover:bg-app-action-primary-hover hover:text-[var(--app-action-primary-text)] focus-visible:ring-[var(--app-action-primary-ring)]',
        surface:
          'border-input bg-secondary text-white shadow-none hover:border-app-border-hover hover:bg-app-fill-hover hover:text-white focus-visible:ring-white/30',
        subtle:
          'border-border bg-transparent text-zinc-200 shadow-none hover:border-app-border-hover hover:bg-muted hover:text-white focus-visible:ring-white/20',
        ghost:
          'border-transparent bg-transparent text-zinc-300 shadow-none hover:border-transparent hover:bg-muted hover:text-white focus-visible:ring-white/20',
        destructive:
          'border-transparent bg-app-danger-surface text-app-danger-text shadow-none hover:bg-app-danger-surface-hover hover:text-app-danger-text-hover focus-visible:ring-red-500/30',
      },
      size: {
        default: 'px-4 py-[0.6875rem]',
        compact: 'px-3.5 py-[0.5625rem]',
      },
    },
    defaultVariants: {
      variant: 'surface',
      size: 'default',
    },
  },
);

type ActionSharedProps = VariantProps<typeof actionVariants> & {
  children: React.ReactNode;
  className?: string | undefined;
  iconEnd?: React.ReactNode | undefined;
  iconStart?: React.ReactNode | undefined;
};

type ActionButtonProps = ActionSharedProps &
  Omit<
    React.ComponentProps<typeof Button>,
    'variant' | 'size' | 'className' | 'children'
  >;

type ActionLinkProps = ActionSharedProps &
  Omit<React.ComponentProps<typeof Link>, 'className' | 'children'>;

type ActionArrowLinkProps = Omit<ActionLinkProps, 'iconEnd'>;
type BackLinkProps = Omit<ActionLinkProps, 'iconStart' | 'variant'>;

const ACTION_ARROW_RIGHT_ICON_CLASS =
  'h-4 w-4 transition-transform duration-200 ease-out group-hover:translate-x-0.5';
const ACTION_ARROW_LEFT_ICON_CLASS =
  'h-4 w-4 transition-transform duration-200 ease-out group-hover:-translate-x-0.5';

function ActionContent({
  children,
  iconEnd,
  iconStart,
}: Pick<ActionSharedProps, 'children' | 'iconEnd' | 'iconStart'>) {
  return (
    <>
      {iconStart ? (
        <span className="flex shrink-0 items-center justify-center">
          {iconStart}
        </span>
      ) : null}
      <span>{children}</span>
      {iconEnd ? (
        <span className="flex shrink-0 items-center justify-center">
          {iconEnd}
        </span>
      ) : null}
    </>
  );
}

/**
 * Shared button for product surfaces that need an explicit in-place action
 * with optional icons.
 */
export function ActionButton({
  children,
  className,
  iconEnd,
  iconStart,
  size,
  variant,
  ...props
}: ActionButtonProps) {
  return (
    <Button
      variant="outline"
      className={cn(actionVariants({ size, variant }), className)}
      {...props}
    >
      <ActionContent iconStart={iconStart} iconEnd={iconEnd}>
        {children}
      </ActionContent>
    </Button>
  );
}

/**
 * Shared link for product surfaces that need a navigation CTA with the same
 * visual language as {@link ActionButton}.
 */
export function ActionLink({
  children,
  className,
  iconEnd,
  iconStart,
  size,
  variant,
  ...props
}: ActionLinkProps) {
  return (
    <Link
      className={cn(actionVariants({ size, variant }), className)}
      {...props}
    >
      <ActionContent iconStart={iconStart} iconEnd={iconEnd}>
        {children}
      </ActionContent>
    </Link>
  );
}

/**
 * Shared forward-navigation CTA with the product action styling and animated
 * right arrow used across cards and empty states.
 */
export function ActionArrowLink({ children, ...props }: ActionArrowLinkProps) {
  return (
    <ActionLink
      iconEnd={
        <ArrowRight
          aria-hidden="true"
          className={ACTION_ARROW_RIGHT_ICON_CLASS}
        />
      }
      {...props}
    >
      {children}
    </ActionLink>
  );
}

/**
 * Shared back-navigation link with a quieter borderless treatment.
 */
export function BackLink({
  children,
  className,
  size = 'compact',
  ...props
}: BackLinkProps) {
  return (
    <ActionLink
      className={cn('px-0 hover:bg-transparent', className)}
      iconStart={
        <ArrowLeft
          aria-hidden="true"
          className={ACTION_ARROW_LEFT_ICON_CLASS}
        />
      }
      size={size}
      variant="ghost"
      {...props}
    >
      {children}
    </ActionLink>
  );
}
