import {
  AppLoadingHeader,
  AppLoadingShell,
  AppLoadingTable,
} from '@/components/app/app-loading-skeleton';

/**
 * Loading state for the allowlist administration page while database-backed
 * entries are being fetched.
 */
export default function AdminAllowlistLoading() {
  return (
    <AppLoadingShell>
      <AppLoadingHeader eyebrowWidth="w-32" titleWidth="w-72" />
      <AppLoadingTable rows={5} />
    </AppLoadingShell>
  );
}
