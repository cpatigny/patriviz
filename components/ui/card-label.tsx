import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '@/lib/utils';

const cardLabelVariants = cva('text-app-accent font-medium uppercase', {
  variants: {
    size: {
      default: 'text-xs tracking-[0.14em]',
      sm: 'text-xs tracking-[0.14em]',
      md: 'text-sm tracking-[0.18em]',
    },
  },
  defaultVariants: {
    size: 'default',
  },
});

/**
 * Shared small accent label used above card titles and card sections.
 */
export function CardLabel({
  className,
  size,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement> &
  VariantProps<typeof cardLabelVariants>) {
  return (
    <p
      data-slot="card-label"
      className={cn(cardLabelVariants({ size }), className)}
      {...props}
    />
  );
}
