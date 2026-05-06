import {
  AppLoadingHeader,
  AppLoadingShell,
} from '@/components/app/app-loading-skeleton';
import { AdminTableLoadingSkeleton } from '@/components/admin/admin-loading-skeleton';

/**
 * Loading state for the allowlist administration page while database-backed
 * entries are being fetched.
 */
export default function AdminAllowlistLoading() {
  return (
    <AppLoadingShell>
      <AppLoadingHeader eyebrowWidth="w-32" titleWidth="w-72" />
      <AdminTableLoadingSkeleton
        actionWidths={['w-24', 'w-44']}
        columnWidths={['28%', '30%', '15%', '15%', '12%']}
        desktopShowFromClassName="min-[61.25rem]:block"
        mobileHideFromClassName="min-[61.25rem]:hidden"
      />
    </AppLoadingShell>
  );
}
