import type { ComponentProps } from 'react';

import { appFormControlClassName } from '@/lib/styles/form-controls';
import { cn } from '@/lib/utils';

function Textarea({ className, ref, ...props }: ComponentProps<'textarea'>) {
  return (
    <textarea
      ref={ref}
      data-slot="textarea"
      className={cn(
        `flex min-h-28 w-full rounded-xl border px-4 py-3 text-sm ${appFormControlClassName}`,
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
