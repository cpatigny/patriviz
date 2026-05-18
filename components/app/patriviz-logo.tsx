import { cn } from '@/lib/utils';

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
      <svg
        aria-hidden="true"
        className={cn(
          'shrink-0 text-accent',
          sizeClassNames.mark,
          markClassName,
        )}
        fill="none"
        viewBox="0 0 32 32"
        xmlns="http://www.w3.org/2000/svg"
      >
        <rect
          className="fill-current opacity-10"
          height="32"
          rx="8"
          width="32"
          x="0"
          y="0"
        />
        <path
          className="stroke-current opacity-25"
          d="M7.75 24.5V7"
          strokeLinecap="round"
          strokeWidth="2.125"
        />
        <path
          className="stroke-current opacity-35"
          d="M13.5 24.5V11.5"
          strokeLinecap="round"
          strokeWidth="2.125"
        />
        <path
          className="stroke-current opacity-45"
          d="M19.25 24.5V8.75"
          strokeLinecap="round"
          strokeWidth="2.125"
        />
        <path
          className="stroke-current"
          d="M7.5 22.625L13.25 16.875L18.75 20.375L25.875 11"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2.5"
        />
        <circle className="fill-current" cx="7.5" cy="22.625" r="2" />
        <circle className="fill-current" cx="13.25" cy="16.875" r="2" />
        <circle className="fill-current" cx="18.75" cy="20.375" r="2" />
        <circle className="fill-current" cx="25.875" cy="11" r="2" />
      </svg>
      {showWordmark ? (
        <span
          className={cn(
            'font-semibold tracking-tight text-white',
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
