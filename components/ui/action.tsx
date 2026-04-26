import type * as React from 'react';
import Link from 'next/link';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '@/lib/utils';

import { Button } from './button';

const actionVariants = cva(
  'group inline-flex items-center justify-center gap-2 rounded-xl border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
  {
    variants: {
      variant: {
        dark: 'h-11 border-app-border-strong bg-app-fill-soft text-white shadow-none hover:border-app-border-hover hover:bg-app-fill-hover hover:text-white focus-visible:ring-white/30',
      },
    },
    defaultVariants: {
      variant: 'dark',
    },
  },
);

type ActionSharedProps = VariantProps<typeof actionVariants> & {
  className?: string;
  children: React.ReactNode;
  iconStart?: React.ReactNode;
  iconEnd?: React.ReactNode;
};

type ActionButtonProps = ActionSharedProps &
  Omit<
    React.ComponentProps<typeof Button>,
    'variant' | 'className' | 'children'
  >;

type ActionLinkProps = ActionSharedProps &
  Omit<React.ComponentProps<typeof Link>, 'className' | 'children'>;

function ActionContent({
  children,
  iconStart,
  iconEnd,
}: Pick<ActionSharedProps, 'children' | 'iconStart' | 'iconEnd'>) {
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
 * Shared secondary button for product surfaces that need an explicit in-place
 * action with optional icons.
 */
export function ActionButton({
  className,
  children,
  iconStart,
  iconEnd,
  variant,
  ...props
}: ActionButtonProps) {
  return (
    <Button
      variant="outline"
      className={cn(actionVariants({ variant }), className)}
      {...props}
    >
      <ActionContent iconStart={iconStart} iconEnd={iconEnd}>
        {children}
      </ActionContent>
    </Button>
  );
}

/**
 * Shared secondary link for product surfaces that need a navigation CTA with
 * the same visual language as {@link ActionButton}.
 */
export function ActionLink({
  className,
  children,
  iconStart,
  iconEnd,
  variant,
  ...props
}: ActionLinkProps) {
  return (
    <Link className={cn(actionVariants({ variant }), className)} {...props}>
      <ActionContent iconStart={iconStart} iconEnd={iconEnd}>
        {children}
      </ActionContent>
    </Link>
  );
}
