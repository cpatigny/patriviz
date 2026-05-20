import { cn } from '@/lib/utils';

function Skeleton({ className, ...props }: React.ComponentProps<'span'>) {
  return (
    <span
      data-slot="skeleton"
      className={cn('skeleton-shimmer block rounded-md', className)}
      {...props}
    />
  );
}

export { Skeleton };
