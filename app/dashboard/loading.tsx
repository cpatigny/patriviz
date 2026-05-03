import {
  AppLoadingCardGrid,
  AppLoadingHeader,
  AppLoadingShell,
} from '@/components/app/app-loading-skeleton';

/**
 * Loading state for the authenticated dashboard while session-backed data is
 * being resolved.
 */
export default function DashboardLoading() {
  return (
    <AppLoadingShell>
      <AppLoadingHeader eyebrowWidth="w-24" titleWidth="w-80" action />
      <section className="grid gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.9fr)]">
        <AppLoadingCardGrid count={1} columnsClassName="" />
        <AppLoadingCardGrid count={2} columnsClassName="" />
      </section>
    </AppLoadingShell>
  );
}
