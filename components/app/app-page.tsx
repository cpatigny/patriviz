import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

type AppPageProps = {
  children: ReactNode;
  className?: string | undefined;
};

/**
 * Shared width and spacing wrapper for protected application pages.
 */
export function AppPage({ children, className }: AppPageProps) {
  return (
    <div
      className={cn(
        'mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-6 sm:px-6 lg:gap-10 lg:px-10 lg:py-10',
        className,
      )}
    >
      {children}
    </div>
  );
}
