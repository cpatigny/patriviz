import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

/** Reserves chart geometry throughout bundle and data loading. */
export function AccountAnalysisSkeleton() {
  return (
    <section aria-label="Chargement du graphique" aria-busy="true">
      <Card className="px-5 py-5 sm:px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <Skeleton className="h-4 w-40 rounded-full" />
            <Skeleton className="h-8 w-36 rounded-full" />
            <Skeleton className="h-4 w-32 rounded-full" />
          </div>
          <Skeleton className="h-7 w-36 rounded-full" />
        </div>
        <Skeleton className="mt-5 h-[17.5rem] w-full rounded-xl" />
      </Card>
    </section>
  );
}
