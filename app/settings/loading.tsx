import {
  AppLoadingCardGrid,
  AppLoadingHeader,
  AppLoadingShell,
} from '@/components/app/app-loading-skeleton';

/**
 * Loading state for the settings route while session-backed data is resolved.
 */
export default function SettingsLoading() {
  return (
    <AppLoadingShell>
      <AppLoadingHeader eyebrowWidth="w-24" titleWidth="w-72" action />
      <section className="flex max-w-4xl flex-col gap-4">
        <AppLoadingCardGrid count={1} columnsClassName="" />
        <AppLoadingCardGrid count={1} columnsClassName="" />
      </section>
    </AppLoadingShell>
  );
}
