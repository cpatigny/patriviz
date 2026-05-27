/**
 * @fileoverview Shared disclaimer for dashboard fiscal estimate surfaces.
 */

import { cn } from '@/lib/utils';

export const TAX_ESTIMATE_DISCLAIMER =
  'Estimations indicatives, basées sur les données renseignées. Elles ne constituent pas un conseil fiscal.';

/**
 * Renders the shared short disclaimer for fiscal estimate cards.
 *
 * @param props Optional class name for local layout.
 * @returns A secondary text disclaimer for estimated tax values.
 */
export function TaxEstimateDisclaimer({ className }: { className?: string }) {
  return (
    <p className={cn('text-xs leading-5 text-muted-foreground', className)}>
      {TAX_ESTIMATE_DISCLAIMER}
    </p>
  );
}
