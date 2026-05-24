import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

import { Badge } from '@/components/ui/badge';

export type ReliabilitySummaryLevel = 'high' | 'medium' | 'low';

type ReliabilitySummaryCardProps = {
  amountLabel?: string | undefined;
  amountValue?: string | undefined;
  children?: ReactNode;
  className?: string | undefined;
  reliability: ReliabilitySummaryLevel;
  reliabilityLabel: string;
};

/**
 * Compact fiscal reliability summary with an optional explanatory paragraph
 * and highlighted amount.
 *
 * @param props Reliability level, badge label, optional description and amount.
 * @returns A colored reliability summary card.
 */
export function ReliabilitySummaryCard({
  amountLabel,
  amountValue,
  children,
  className,
  reliability,
  reliabilityLabel,
}: ReliabilitySummaryCardProps) {
  const tone = getReliabilityTone(reliability);
  const hasDescription = Boolean(children);
  const hasAmount = Boolean(amountLabel && amountValue);

  return (
    <section
      className={cn(
        'rounded-lg border bg-card/80 px-4 py-4',
        tone.border,
        className,
      )}
    >
      <Badge size="status" variant={tone.badgeVariant}>
        {reliabilityLabel}
      </Badge>
      {hasDescription ? (
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          {children}
        </p>
      ) : null}
      {hasAmount ? (
        <div
          className={cn(
            hasDescription ? 'mt-4 border-t pt-3' : 'mt-3',
            hasDescription ? tone.separator : undefined,
          )}
        >
          <p
            className={cn(
              'text-[0.68rem] font-semibold uppercase tracking-[0.18em]',
              tone.text,
            )}
          >
            {amountLabel}
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-white">
            {amountValue}
          </p>
        </div>
      ) : null}
    </section>
  );
}

function getReliabilityTone(reliability: ReliabilitySummaryLevel) {
  if (reliability === 'high') {
    return {
      badgeVariant: 'reliabilityHigh' as const,
      border: 'border-[var(--app-reliability-high-border)]',
      separator: 'border-[var(--app-reliability-high-border)]',
      text: 'text-[var(--app-reliability-high-label-text)]',
    };
  }

  if (reliability === 'medium') {
    return {
      badgeVariant: 'reliabilityMedium' as const,
      border: 'border-[var(--app-reliability-medium-border)]',
      separator: 'border-[var(--app-reliability-medium-border)]',
      text: 'text-[var(--app-reliability-medium-label-text)]',
    };
  }

  return {
    badgeVariant: 'reliabilityLow' as const,
    border: 'border-[var(--app-reliability-low-border)]',
    separator: 'border-[var(--app-reliability-low-border)]',
    text: 'text-[var(--app-reliability-low-label-text)]',
  };
}
