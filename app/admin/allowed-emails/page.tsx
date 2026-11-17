import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { AppPage } from '@/components/app/app-page';
import { AppShell } from '@/components/app/app-shell';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { listAllowedGoogleEmails } from '@/lib/auth/allowed-google-email-repository';
import { normalizeEmail } from '@/lib/auth/email';
import { requireAuthenticatedAdminAppUser } from '@/lib/auth/app-shell-runtime';
import { getServerEnv } from '@/lib/config/server-env';
import { USER_ROLES } from '@/lib/constants/auth';
import { APP_ROUTES } from '@/lib/constants/routes';
import { AllowedEmailsClient } from './allowed-emails-client';

export const metadata: Metadata = {
  title: 'Adresses autorisées',
  robots: { index: false, follow: false },
};

/** Renders the owner-only invitation management page. */
export default async function AllowedEmailsPage() {
  const user = await requireAuthenticatedAdminAppUser();
  const ownerEmail = getServerEnv().ADMIN_EMAIL;
  if (!ownerEmail) throw new Error('Owner email is not configured.');
  if (
    user.role !== USER_ROLES.owner ||
    normalizeEmail(user.email) !== normalizeEmail(ownerEmail)
  )
    redirect(APP_ROUTES.dashboard);
  const entries = await listAllowedGoogleEmails(ownerEmail);

  return (
    <AppShell user={user}>
      <AppPage>
        <AdminPageHeader
          eyebrow="Administration"
          title="Adresses Google autorisées"
          description="Seules ces adresses peuvent accéder à Patriviz. Retirer une adresse ferme immédiatement ses sessions."
        />
        <AllowedEmailsClient entries={entries} />
      </AppPage>
    </AppShell>
  );
}
