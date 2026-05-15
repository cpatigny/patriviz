/**
 * @fileoverview Shared horizontal share bar for dashboard metric breakdowns.
 */

import { cn } from '@/lib/utils';

type MetricShareBarTone = 'negative' | 'positive';

type MetricShareBarProps = {
  label: string;
  percentage: number;
  tone?: MetricShareBarTone;
};

/**
 * Renders a thin horizontal bar representing one row's relative share.
 *
 * @param label Accessible description of the represented share.
 * @param percentage Percentage width between 0 and 100.
 * @param tone Visual tone used for positive or negative metric rows.
 * @returns A non-interactive progress-like visual indicator.
 */
export function MetricShareBar({
  label,
  percentage,
  tone = 'positive',
}: MetricShareBarProps) {
  const safePercentage = Math.max(0, Math.min(percentage, 100));

  return (
    <div
      aria-label={label}
      aria-valuemax={100}
      aria-valuemin={0}
      aria-valuenow={safePercentage}
      className="h-1.5 overflow-hidden rounded-full bg-muted"
      role="meter"
    >
      <div
        className={cn(
          'h-full rounded-full',
          tone === 'negative' ? 'bg-destructive/80' : 'bg-accent',
        )}
        style={{ width: `${safePercentage}%` }}
      />
    </div>
  );
}
