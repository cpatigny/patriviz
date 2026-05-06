import {
  AppLoadingHeader,
  AppLoadingShell,
} from '@/components/app/app-loading-skeleton';
import { AdminTableLoadingSkeleton } from '@/components/admin/admin-loading-skeleton';

/**
 * Loading state for the connected accounts administration page while account
 * access data is loaded from persistence.
 */
export default function AdminAccountsLoading() {
  return (
    <AppLoadingShell>
      <AppLoadingHeader eyebrowWidth="w-32" titleWidth="w-72" />
      <AdminTableLoadingSkeleton
        columnWidths={['34%', '18%', '28%', '20%']}
        desktopShowFromClassName="min-[68.75rem]:block"
        mobileHideFromClassName="min-[68.75rem]:hidden"
      />
    </AppLoadingShell>
  );
}
