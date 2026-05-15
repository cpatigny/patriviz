/**
 * @fileoverview Shared dashboard placeholder for metrics that need account
 * data before they can display a value.
 */

import { Minus } from 'lucide-react';

/**
 * Renders a quiet visual placeholder for empty dashboard values.
 *
 * @param props Optional class names for local sizing and alignment.
 * @returns Accessible visual placeholder without visible explanatory text.
 */
export function DashboardEmptyValue({ className }: { className?: string }) {
  return (
    <span
      aria-label="Valeur à renseigner"
      className={['inline-flex items-center text-muted-foreground', className]
        .filter(Boolean)
        .join(' ')}
      role="img"
    >
      <Minus aria-hidden="true" className="h-6 w-6 stroke-[1.75]" />
    </span>
  );
}
