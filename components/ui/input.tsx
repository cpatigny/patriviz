import * as React from 'react';

import { cn } from '@/lib/utils';

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<'input'>>(
  ({ className, type = 'text', ...props }, ref) => {
    return (
      <input
        ref={ref}
        type={type}
        data-slot="input"
        className={cn(
          'flex h-11 w-full rounded-xl border border-app-border bg-app-fill-subtle px-4 text-sm text-white shadow-none outline-none transition-colors placeholder:text-app-text-subtle focus-visible:border-app-border-hover focus-visible:ring-2 focus-visible:ring-app-accent-muted disabled:cursor-not-allowed disabled:opacity-50',
          className,
        )}
        {...props}
      />
    );
  },
);

Input.displayName = 'Input';

export { Input };
