import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '@/lib/utils';

const cardVariants = cva('rounded-[1.5rem] border border-border', {
  variants: {
    variant: {
      panel: 'bg-card',
      elevated:
        'bg-card shadow-[0_0.75rem_2.5rem_rgb(15_23_42/0.07)] dark:shadow-none',
      subtle: 'bg-muted',
      interactive:
        'bg-card transition-[background-color,border-color] duration-200 ease-out hover:border-app-border-hover hover:bg-muted',
    },
  },
  defaultVariants: {
    variant: 'panel',
  },
});

type CardProps = React.HTMLAttributes<HTMLDivElement> &
  VariantProps<typeof cardVariants>;

const cardHeaderVariants = cva('', {
  variants: {
    layout: {
      default: '',
      split: 'flex flex-wrap items-start justify-between gap-4',
    },
  },
  defaultVariants: {
    layout: 'default',
  },
});

const cardTitleVariants = cva(
  'font-semibold tracking-tight text-foreground dark:text-white',
  {
    variants: {
      size: {
        default: '',
        lg: 'text-xl',
        xl: 'text-2xl',
      },
    },
    defaultVariants: {
      size: 'default',
    },
  },
);

const cardDescriptionVariants = cva('text-muted-foreground', {
  variants: {
    size: {
      default: 'text-sm leading-6',
      lg: 'text-base leading-7',
    },
  },
  defaultVariants: {
    size: 'default',
  },
});

/**
 * Shared dark card surface used across the public entry page and authenticated app
 * screens.
 */
export function Card({ className, variant, ...props }: CardProps) {
  return (
    <div
      data-slot="card"
      className={cn(cardVariants({ variant }), className)}
      {...props}
    />
  );
}

/**
 * Shared header container for card titles, descriptions, and optional actions.
 */
export function CardHeader({
  className,
  layout,
  ...props
}: React.HTMLAttributes<HTMLDivElement> &
  VariantProps<typeof cardHeaderVariants>) {
  return (
    <div
      data-slot="card-header"
      className={cn(cardHeaderVariants({ layout }), className)}
      {...props}
    />
  );
}

/**
 * Shared card title.
 */
export function CardTitle({
  children,
  className,
  size,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement> &
  VariantProps<typeof cardTitleVariants>) {
  return (
    <h2
      data-slot="card-title"
      className={cn(cardTitleVariants({ size }), className)}
      {...props}
    >
      {children}
    </h2>
  );
}

/**
 * Shared descriptive text under card titles.
 */
export function CardDescription({
  className,
  size,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement> &
  VariantProps<typeof cardDescriptionVariants>) {
  return (
    <p
      data-slot="card-description"
      className={cn(cardDescriptionVariants({ size }), className)}
      {...props}
    />
  );
}
