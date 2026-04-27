import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '@/lib/utils';

const badgeVariants = cva('inline-flex items-center gap-2 rounded-full', {
  variants: {
    variant: {
      accent: 'bg-app-accent-muted text-app-accent-soft',
      neutral: 'bg-app-fill-subtle text-app-text-muted',
      danger: 'bg-[#241315] text-red-400',
      surface: 'border border-app-border-strong bg-app-fill-soft text-zinc-300',
    },
    size: {
      default: 'px-3 py-1 text-xs font-medium',
      pill: 'px-3 py-2 text-xs font-medium uppercase tracking-[0.14em]',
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
