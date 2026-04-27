import type * as React from 'react';
import Link from 'next/link';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '@/lib/utils';

import { Button } from './button';

const actionVariants = cva(
  'group inline-flex items-center justify-center gap-2 rounded-xl border text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
  {
    variants: {
      variant: {
        surface:
          'border-app-border-strong bg-app-fill-soft text-white shadow-none hover:border-app-border-hover hover:bg-app-fill-hover hover:text-white focus-visible:ring-white/30',
        subtle:
          'border-app-border bg-transparent text-zinc-200 shadow-none hover:border-app-border-hover hover:bg-app-fill-subtle hover:text-white focus-visible:ring-white/20',
        destructive:
          'border-transparent bg-[#2a1719] text-[#f27777] shadow-none hover:bg-[#331b1e] hover:text-[#ff8a8a] focus-visible:ring-red-500/25',
      },
      size: {
        default: 'h-11 px-4',
        compact: 'h-10 px-3.5',
      },
    },
    defaultVariants: {
      variant: 'surface',
      size: 'default',
    },
  },
);

type ActionSharedProps = VariantProps<typeof actionVariants> & {
  className?: string | undefined;
  children: React.ReactNode;
  iconStart?: React.ReactNode | undefined;
  iconEnd?: React.ReactNode | undefined;
};

type ActionButtonProps = ActionSharedProps &
  Omit<
    React.ComponentProps<typeof Button>,
    'variant' | 'size' | 'className' | 'children'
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
 * Shared secondary link for product surfaces that need a navigation CTA with
 * the same visual language as {@link ActionButton}.
 */
export function ActionLink({
  className,
  children,
  iconStart,
  iconEnd,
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
