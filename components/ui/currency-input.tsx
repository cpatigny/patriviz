/**
 * @fileoverview Shared numeric input for euro-denominated monetary fields.
 */

import * as React from 'react';

import { cn } from '@/lib/utils';

import { Input } from './input';

type CurrencyInputProps = Omit<
  React.ComponentProps<typeof Input>,
  'inputMode' | 'type'
> & {
  currencySymbol?: string;
};

/**
 * Number input for monetary values with a trailing currency symbol.
 *
 * @param currencySymbol - Visible currency symbol shown inside the field.
 * @returns A styled numeric input for currency amounts.
 */
const CurrencyInput = React.forwardRef<HTMLInputElement, CurrencyInputProps>(
  ({ className, currencySymbol = '\u20ac', ...props }, ref) => {
    return (
      <div className="relative">
        <Input
          ref={ref}
          type="number"
          inputMode="decimal"
          className={cn(
            'pr-12 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none',
            className,
          )}
          {...props}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-4 inline-flex items-center text-sm font-medium text-muted-foreground"
        >
          {currencySymbol}
        </span>
      </div>
    );
  },
);

CurrencyInput.displayName = 'CurrencyInput';

export { CurrencyInput };
