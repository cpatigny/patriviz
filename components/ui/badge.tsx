import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '@/lib/utils';

const badgeVariants = cva('inline-flex items-center gap-2 rounded-full', {
  variants: {
    variant: {
      accent: 'bg-app-accent-muted text-app-accent-soft',
      neutral: 'bg-muted text-muted-foreground',
      danger: 'bg-app-danger-icon-surface text-red-400',
      reliabilityHigh:
        'bg-[var(--app-reliability-high-surface)] text-[var(--app-reliability-high-text)]',
      reliabilityMedium:
        'bg-[var(--app-reliability-medium-surface)] text-[var(--app-reliability-medium-text)]',
      reliabilityLow:
        'bg-[var(--app-reliability-low-surface)] text-[var(--app-reliability-low-text)]',
      surface: 'border border-input bg-secondary text-zinc-300',
    },
    size: {
      default: 'px-3 py-1 text-xs font-medium',
      pill: 'px-3 py-2 text-xs font-medium uppercase tracking-[0.14em]',
      status: 'px-2 py-0.5 text-xs font-semibold',
    },
  },
  defaultVariants: {
    variant: 'accent',
    size: 'default',
  },
});

type BadgeProps = React.HTMLAttributes<HTMLDivElement> &
  VariantProps<typeof badgeVariants>;

/**
 * Shared inline badge for small emphasis states such as counts and status
 * pills.
 */
export function Badge({ className, size, variant, ...props }: BadgeProps) {
  return (
    <div
      data-slot="badge"
      className={cn(badgeVariants({ size, variant }), className)}
      {...props}
    />
  );
}
