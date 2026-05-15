import type { LabelHTMLAttributes, ReactNode } from 'react';

import { cn } from '@/lib/utils';

type FormFieldLabelProps = LabelHTMLAttributes<HTMLLabelElement> & {
  children: ReactNode;
  optional?: boolean;
  required?: boolean;
};

/**
 * Shared form label with consistent required and optional field markers.
 */
export function FormFieldLabel({
  children,
  className,
  optional = false,
  required = false,
  ...props
}: FormFieldLabelProps) {
  return (
    <label
      className={cn(
        'inline-flex items-center gap-1.5 text-sm font-medium text-white',
        className,
      )}
      {...props}
    >
      <span>{children}</span>
      {required ? (
        <>
          <span aria-hidden="true" className="text-app-required">
            *
          </span>
          <span className="sr-only"> (requis)</span>
        </>
      ) : null}
      {optional ? (
        <span className="text-xs font-normal text-muted-foreground">
          (optionnel)
        </span>
      ) : null}
    </label>
  );
}
