import { cn } from '@/lib/utils';

import { PatrivizLogoMark } from './patriviz-logo-mark';

type PatrivizLogoProps = {
  className?: string;
  markClassName?: string;
  showWordmark?: boolean;
  size?: 'sm' | 'md' | 'lg';
  wordmarkClassName?: string;
};

const logoSizeClassNames = {
  sm: {
    mark: 'h-6 w-6',
    wordmark: 'text-base',
  },
  md: {
    mark: 'h-7 w-7',
    wordmark: 'text-lg',
  },
  lg: {
    mark: 'h-9 w-9',
    wordmark: 'text-xl',
  },
} as const;

/**
 * Shared Patriviz brand mark and wordmark for public and authenticated app
 * surfaces.
 *
 * @param className Optional wrapper classes.
 * @param markClassName Optional SVG mark classes.
 * @param showWordmark Whether the Patriviz wordmark should be rendered.
 * @param size Visual scale used by the mark and wordmark.
 * @param wordmarkClassName Optional wordmark text classes.
 * @returns The Patriviz logo as an inline SVG mark with optional wordmark.
 */
export function PatrivizLogo({
  className,
  markClassName,
  showWordmark = true,
  size = 'md',
  wordmarkClassName,
}: PatrivizLogoProps) {
  const sizeClassNames = logoSizeClassNames[size];

  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <PatrivizLogoMark
        aria-hidden="true"
        className={cn(
          'shrink-0 text-accent',
          sizeClassNames.mark,
          markClassName,
        )}
      />
      {showWordmark ? (
        <span
          className={cn(
            'font-semibold tracking-tight text-foreground',
            sizeClassNames.wordmark,
            wordmarkClassName,
          )}
        >
          Patriviz
        </span>
      ) : null}
    </span>
  );
}
