import { AppLoadingShell } from '@/components/app/app-loading-skeleton';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

/**
 * Loading state for an account detail page while account, positions,
 * operations, and valuations are read from persistence.
 */
export default function AccountDetailLoading() {
  return (
    <AppLoadingShell>
      <header className="flex flex-col gap-6 border-b border-border pb-6 lg:flex-row lg:items-start lg:justify-between">
        <div className="max-w-3xl space-y-4">
          <Skeleton className="h-10 w-36 rounded-xl" />
          <div className="space-y-3">
            <Skeleton className="h-4 w-24 rounded-full" />
            <Skeleton className="h-10 w-72 max-w-full rounded-full" />
            <div className="flex flex-wrap gap-2 pt-1">
              <Skeleton className="h-8 w-44 rounded-full" />
              <Skeleton className="h-8 w-48 rounded-full" />
            </div>
          </div>
          <div className="max-w-2xl space-y-2">
            <Skeleton className="h-4 w-full rounded-full" />
            <Skeleton className="h-4 w-4/5 rounded-full" />
          </div>
        </div>
        <div className="flex flex-col items-start gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
          <Skeleton className="h-10 w-36 rounded-xl" />
          <Skeleton className="h-10 w-28 rounded-xl" />
        </div>
      </header>

      <section className="grid items-stretch gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <Card key={index} className="px-6 py-6">
            {index === 0 ? (
              <div className="space-y-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-2">
                    <Skeleton className="h-4 w-24 rounded-full" />
                    <Skeleton className="h-7 w-44 rounded-full" />
                  </div>
                  <Skeleton className="h-11 w-11 rounded-full" />
                </div>
                <div className="space-y-3">
                  <Skeleton className="h-4 w-52 max-w-full rounded-full" />
                  <Skeleton className="h-4 w-20 rounded-full" />
                  <Skeleton className="h-4 w-40 rounded-full" />
                </div>
              </div>
            ) : index === 1 ? (
              <div className="space-y-4">
                <Skeleton className="h-4 w-36 rounded-full" />
                <Skeleton className="h-8 w-44 rounded-full" />
                <Skeleton className="h-4 w-full rounded-full" />
                <Skeleton className="h-4 w-4/5 rounded-full" />
                <div className="flex flex-wrap gap-3 pt-1">
                  <Skeleton className="h-4 w-24 rounded-full" />
                  <Skeleton className="h-4 w-28 rounded-full" />
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <Skeleton className="h-4 w-28 rounded-full" />
                <Skeleton className="h-8 w-40 rounded-full" />
                <Skeleton className="h-4 w-3/4 rounded-full" />
                {index === 2 ? (
                  <div className="space-y-2 border-t border-border/70 pt-3">
                    <div className="flex items-start justify-between gap-4">
                      <Skeleton className="h-4 w-36 rounded-full" />
                      <Skeleton className="h-4 w-24 rounded-full" />
                    </div>
                    <Skeleton className="h-4 w-full rounded-full" />
                    <Skeleton className="h-4 w-4/5 rounded-full" />
                    <Skeleton className="h-4 w-2/3 rounded-full" />
                  </div>
                ) : null}
              </div>
            )}
          </Card>
        ))}
      </section>

      <Card className="px-6 py-6">
        <div className="space-y-5">
          <div className="space-y-2">
            <Skeleton className="h-4 w-20 rounded-full" />
            <Skeleton className="h-7 w-64 max-w-full rounded-full" />
            <Skeleton className="h-4 w-full max-w-xl rounded-full" />
            <Skeleton className="h-4 w-4/5 max-w-lg rounded-full" />
          </div>
          <div className="flex flex-wrap gap-2">
            <Skeleton className="h-6 w-44 rounded-full" />
            <Skeleton className="h-6 w-32 rounded-full" />
            <Skeleton className="h-6 w-40 rounded-full" />
          </div>
          <div className="space-y-3">
            {Array.from({ length: 3 }, (_, index) => (
              <div
                key={index}
                className="rounded-xl border border-border/70 bg-muted/20 px-4"
              >
                <div className="flex items-center justify-between gap-4 py-3">
                  <div className="space-y-2">
                    <Skeleton className="h-4 w-48 max-w-full rounded-full" />
                    <Skeleton className="h-3 w-72 max-w-full rounded-full" />
                  </div>
                  <Skeleton className="h-4 w-4 rounded-full" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </Card>

      <section className="flex flex-col gap-6">
        <div
          aria-hidden="true"
          className="flex w-full flex-nowrap justify-start gap-0.5 rounded-lg border border-border bg-card px-0.5 py-1 min-[28.125rem]:gap-1 min-[28.125rem]:rounded-xl min-[28.125rem]:p-1 sm:w-fit sm:gap-1.5 sm:rounded-2xl sm:p-1.5"
        >
          <Skeleton className="h-5 w-[3.8rem] min-[28.125rem]:h-7 min-[28.125rem]:w-[5rem] min-[28.125rem]:rounded-lg sm:h-10 sm:w-[5.8rem] sm:rounded-xl" />
          <Skeleton className="h-5 w-[4.5rem] min-[28.125rem]:h-7 min-[28.125rem]:w-[5.7rem] min-[28.125rem]:rounded-lg sm:h-10 sm:w-[6.8rem] sm:rounded-xl" />
          <Skeleton className="h-5 w-[4.8rem] min-[28.125rem]:h-7 min-[28.125rem]:w-[6.4rem] min-[28.125rem]:rounded-lg sm:h-10 sm:w-[7.2rem] sm:rounded-xl" />
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div
              aria-hidden="true"
              className="flex w-fit flex-nowrap justify-start gap-1 rounded-lg border border-border bg-card p-1"
            >
              <Skeleton className="h-7 w-20 rounded-md" />
              <Skeleton className="h-7 w-24 rounded-md" />
            </div>
            <Skeleton className="h-10 w-40 rounded-xl" />
          </div>

          <Card className="px-5 py-5 sm:px-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-2">
                <Skeleton className="h-4 w-40 rounded-full" />
                <Skeleton className="h-8 w-36 rounded-full" />
                <Skeleton className="h-4 w-32 rounded-full" />
              </div>
              <Skeleton className="h-7 w-36 rounded-full" />
            </div>
            <div className="mt-5 h-[16.25rem] w-full rounded-xl border border-border/70 p-4">
              <div className="flex h-full items-end gap-3">
                <Skeleton className="h-1/3 flex-1 rounded-t-md" />
                <Skeleton className="h-2/5 flex-1 rounded-t-md" />
                <Skeleton className="h-1/2 flex-1 rounded-t-md" />
                <Skeleton className="h-3/5 flex-1 rounded-t-md" />
                <Skeleton className="h-4/5 flex-1 rounded-t-md" />
                <Skeleton className="h-3/4 flex-1 rounded-t-md" />
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
              <Skeleton className="h-4 w-28 rounded-full" />
              <Skeleton className="h-4 w-20 rounded-full" />
              <Skeleton className="h-4 w-24 rounded-full" />
            </div>
          </Card>

          <Card className="px-6 py-6">
            <div className="space-y-3">
              {Array.from({ length: 4 }, (_, index) => (
                <div
                  key={index}
                  className="grid gap-3 rounded-xl border border-border px-4 py-4 md:grid-cols-[minmax(0,1fr)_8rem_8rem]"
                >
                  <Skeleton className="h-5 w-48 max-w-full rounded-full" />
                  <Skeleton className="h-4 w-24 rounded-full" />
                  <Skeleton className="h-4 w-20 rounded-full md:justify-self-end" />
                </div>
              ))}
            </div>
          </Card>
        </div>
      </section>
    </AppLoadingShell>
  );
}
