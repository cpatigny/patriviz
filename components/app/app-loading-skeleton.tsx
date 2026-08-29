import type { ReactNode } from 'react';

import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

import { AppPage } from './app-page';

const APP_LOADING_CARD_KEYS = [
  'primary-card',
  'secondary-card',
  'tertiary-card',
  'quaternary-card',
] as const;

type AppLoadingShellProps = {
  children: ReactNode;
  pageClassName?: string | undefined;
};

type AppLoadingHeaderProps = {
  action?: boolean;
  eyebrowWidth?: string;
  titleWidth?: string;
};

type AppLoadingCardGridProps = {
  count: number;
  columnsClassName?: string;
};

/**
 * Shared loading frame for protected pages whose page content waits on
 * authentication, profile, or database-backed read models.
 *
 * @param children Route-specific skeleton content.
 * @param pageClassName Optional spacing or width overrides for the page frame.
 * @returns A protected-app shaped loading shell.
 */
export function AppLoadingShell({
  children,
  pageClassName,
}: AppLoadingShellProps) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header
        className="border-b border-border bg-background/85 min-[56rem]:hidden"
        data-slot="app-loading-mobile-header"
      >
        <div className="grid min-h-16 grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] items-center gap-3 px-4 py-3 sm:px-6">
          <Skeleton className="size-10 rounded-xl" />
          <Skeleton className="mx-auto h-6 w-24 rounded-md" />
          <Skeleton className="size-10 rounded-xl" />
        </div>
      </header>
      <aside
        className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-border bg-card/55 px-4 py-5 min-[56rem]:flex"
        data-slot="app-loading-sidebar"
      >
        <Skeleton className="h-8 w-28 rounded-lg" />
        <div className="mt-8 flex-1 space-y-3">
          <Skeleton className="h-11 w-full rounded-lg" />
          <Skeleton className="h-11 w-full rounded-lg" />
          <Skeleton className="h-11 w-full rounded-lg" />
        </div>
        <div className="space-y-3 border-t border-border pt-4">
          {Array.from({ length: 5 }, (_, index) => (
            <Skeleton key={index} className="h-10 w-full rounded-lg" />
          ))}
          <div className="flex items-center gap-3 border-t border-border pt-4">
            <Skeleton className="size-9 rounded-lg" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-4 w-28 rounded-md" />
              <Skeleton className="h-3 w-full rounded-md" />
            </div>
          </div>
        </div>
      </aside>
      <main className="flex-1 min-[56rem]:pl-64">
        <AppPage className={pageClassName}>{children}</AppPage>
      </main>
    </div>
  );
}

/**
 * Shared page title skeleton matching app page headers.
 *
 * @param action Whether to reserve space for a right-aligned header action.
 * @param eyebrowWidth Width class for the eyebrow placeholder.
 * @param titleWidth Width class for the title placeholder.
 * @returns Header-shaped loading UI.
 */
export function AppLoadingHeader({
  action = false,
  eyebrowWidth = 'w-28',
  titleWidth = 'w-72',
}: AppLoadingHeaderProps) {
  return (
    <header className="flex flex-col gap-6 border-b border-border pb-6 lg:flex-row lg:items-start lg:justify-between">
      <div className="max-w-3xl space-y-4">
        <div className="space-y-3">
          <Skeleton className={`h-4 ${eyebrowWidth} rounded-full`} />
          <Skeleton className={`h-10 max-w-full ${titleWidth} rounded-full`} />
        </div>
        <div className="max-w-2xl space-y-2">
          <Skeleton className="h-4 w-full rounded-full" />
          <Skeleton className="h-4 w-4/5 rounded-full" />
        </div>
      </div>

      {action ? (
        <div className="flex items-center">
          <Skeleton className="h-11 w-40 rounded-xl" />
        </div>
      ) : null}
    </header>
  );
}

/**
 * Shared repeated-card skeleton for dashboard and account list surfaces.
 *
 * @param count Number of placeholder cards to render.
 * @param columnsClassName Responsive grid column classes.
 * @returns Grid of loading cards.
 */
export function AppLoadingCardGrid({
  count,
  columnsClassName = 'md:grid-cols-2 xl:grid-cols-3',
}: AppLoadingCardGridProps) {
  return (
    <div className={`grid gap-4 ${columnsClassName}`}>
      {Array.from({ length: count }, (_, index) => (
        <Card
          key={APP_LOADING_CARD_KEYS[index] ?? `loading-card-${index + 1}`}
          className="px-6 py-6"
        >
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-3">
                <Skeleton className="h-4 w-24 rounded-full" />
                <Skeleton className="h-6 w-44 rounded-full" />
              </div>
              <Skeleton className="h-11 w-11 rounded-full" />
            </div>
            <div className="space-y-2">
              <Skeleton className="h-4 w-3/4 rounded-full" />
              <Skeleton className="h-4 w-1/2 rounded-full" />
            </div>
            <Skeleton className="h-11 w-36 rounded-xl" />
          </div>
        </Card>
      ))}
    </div>
  );
}

/**
 * Table-shaped loading block for database-backed lists.
 *
 * @param rows Number of placeholder rows to render.
 * @returns Responsive table/list skeleton.
 */
export function AppLoadingTable({ rows = 4 }: { rows?: number }) {
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-3">
          <Skeleton className="h-4 w-28 rounded-full" />
          <Skeleton className="h-8 w-64 max-w-full rounded-full" />
          <Skeleton className="h-4 w-80 max-w-full rounded-full" />
        </div>
        <Skeleton className="h-10 w-32 rounded-xl" />
      </div>

      <Card className="overflow-hidden">
        <div className="hidden border-b border-border px-6 py-4 min-[47.5rem]:grid min-[47.5rem]:grid-cols-4 min-[47.5rem]:gap-4">
          <Skeleton className="h-4 w-20 rounded-full" />
          <Skeleton className="h-4 w-24 rounded-full" />
          <Skeleton className="h-4 w-20 rounded-full" />
          <Skeleton className="h-4 w-16 rounded-full" />
        </div>
        <div className="divide-y divide-border">
          {Array.from({ length: rows }, (_, index) => (
            <div
              key={`loading-table-row-${index + 1}`}
              className="grid gap-3 px-6 py-4 min-[47.5rem]:grid-cols-4 min-[47.5rem]:items-center"
            >
              <Skeleton className="h-5 w-44 max-w-full rounded-full" />
              <Skeleton className="h-4 w-32 max-w-full rounded-full" />
              <Skeleton className="h-4 w-28 max-w-full rounded-full" />
              <Skeleton className="h-9 w-24 rounded-xl min-[47.5rem]:justify-self-end" />
            </div>
          ))}
        </div>
      </Card>
    </section>
  );
}
