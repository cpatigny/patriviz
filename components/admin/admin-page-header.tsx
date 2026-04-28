import type { ReactNode } from 'react';

import { CardLabel } from '@/components/ui/card-label';

type AdminPageHeaderProps = {
  actions?: ReactNode;
  description: string;
  eyebrow: string;
  title: string;
};

/**
 * Shared top-level header for admin pages.
 */
export function AdminPageHeader({
  actions,
  description,
  eyebrow,
  title,
}: AdminPageHeaderProps) {
  return (
    <header className="flex flex-col gap-6 border-b border-border pb-6 lg:flex-row lg:items-start lg:justify-between">
      <div className="max-w-3xl space-y-4">
        <div className="space-y-2">
          <CardLabel>{eyebrow}</CardLabel>
          <h1 className="text-balance text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            {title}
          </h1>
        </div>
        <p className="max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base">
          {description}
        </p>
      </div>

      {actions ? (
        <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
          {actions}
        </div>
      ) : null}
    </header>
  );
}
