import type { ReactNode } from 'react';

import { CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';

type AdminTableCardProps = {
  actions?: ReactNode;
  children?: ReactNode;
  description: string;
  emptyMessage?: string;
  eyebrow: string;
  title: string;
};

/**
 * Shared admin section header for table-driven read models. The actual desktop
 * table and mobile responsive list own their visual surface directly.
 */
export function AdminTableCard({
  actions,
  children,
  description,
  emptyMessage,
  eyebrow,
  title,
}: AdminTableCardProps) {
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-3">
          <CardLabel>{eyebrow}</CardLabel>
          <div className="space-y-2">
            <CardTitle size="xl">{title}</CardTitle>
            <CardDescription className="max-w-2xl">
              {description}
            </CardDescription>
          </div>
        </div>

        {actions ? (
          <div className="flex w-full flex-col items-start gap-3 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
            {actions}
          </div>
        ) : null}
      </div>

      {children ? (
        children
      ) : (
        <div className="rounded-[1.5rem] border border-border bg-card px-6 py-10">
          <p className="text-sm leading-6 text-zinc-400">
            {emptyMessage ?? 'Aucune donnée à afficher.'}
          </p>
        </div>
      )}
    </section>
  );
}
