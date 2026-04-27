import type { ReactNode } from 'react';

import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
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
 * Shared admin card shell for table-driven read models.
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
    <Card className="overflow-hidden">
      <CardHeader
        layout="split"
        className="border-b border-app-border px-6 py-6"
      >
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
      </CardHeader>

      {children ? (
        children
      ) : (
        <div className="px-6 py-10">
          <p className="text-sm leading-6 text-zinc-400">
            {emptyMessage ?? 'Aucune donnée à afficher.'}
          </p>
        </div>
      )}
    </Card>
  );
}
