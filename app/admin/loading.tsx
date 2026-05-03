import {
  AppLoadingCardGrid,
  AppLoadingHeader,
  AppLoadingShell,
} from '@/components/app/app-loading-skeleton';

/**
 * Loading state for the admin hub while admin access is verified.
 */
export default function AdminLoading() {
  return (
    <AppLoadingShell>
      <AppLoadingHeader eyebrowWidth="w-32" titleWidth="w-80" />
      <AppLoadingCardGrid count={2} columnsClassName="lg:grid-cols-2" />
    </AppLoadingShell>
  );
}
