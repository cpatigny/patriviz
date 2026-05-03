import {
  AppLoadingHeader,
  AppLoadingShell,
  AppLoadingTable,
} from '@/components/app/app-loading-skeleton';

/**
 * Loading state for the connected accounts administration page while account
 * access data is loaded from persistence.
 */
export default function AdminAccountsLoading() {
  return (
    <AppLoadingShell>
      <AppLoadingHeader eyebrowWidth="w-32" titleWidth="w-72" />
      <AppLoadingTable rows={5} />
    </AppLoadingShell>
  );
}
