import * as React from 'react';

import { cn } from '@/lib/utils';

const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.ComponentProps<'textarea'>
>(({ className, ...props }, ref) => {
  return (
    <textarea
      ref={ref}
      data-slot="textarea"
      className={cn(
        'flex min-h-28 w-full rounded-xl border border-app-border bg-app-fill-subtle px-4 py-3 text-sm text-white shadow-none outline-none transition-colors placeholder:text-app-text-subtle focus-visible:border-app-border-hover focus-visible:ring-2 focus-visible:ring-app-accent-muted disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    />
  );
});

Textarea.displayName = 'Textarea';

export { Textarea };
