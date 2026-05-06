import * as React from 'react';

import { appFormControlClassName } from '@/lib/styles/form-controls';
import { cn } from '@/lib/utils';

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<'input'>>(
  ({ className, type = 'text', ...props }, ref) => {
    return (
      <input
        ref={ref}
        type={type}
        data-slot="input"
        className={cn(
          `flex w-full rounded-xl border px-4 py-[0.6875rem] text-sm ${appFormControlClassName}`,
          className,
        )}
        {...props}
      />
    );
  },
);

Input.displayName = 'Input';

export { Input };
