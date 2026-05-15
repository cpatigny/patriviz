import type { ComponentProps } from 'react';

import { appFormControlClassName } from '@/lib/styles/form-controls';
import { cn } from '@/lib/utils';

function Input({
  className,
  type = 'text',
  ref,
  ...props
}: ComponentProps<'input'>) {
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
}

export { Input };
