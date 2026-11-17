import type { Metadata } from 'next';
import { Activity, UsersRound, Undo2, ListChecks } from 'lucide-react';

import { AppPage } from '@/components/app/app-page';
import { AppShell } from '@/components/app/app-shell';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { ActionArrowLink } from '@/components/ui/action';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { requireAuthenticatedAdminAppUser } from '@/lib/auth/app-shell-runtime';
import { APP_ROUTES } from '@/lib/constants/routes';
import { USER_ROLES } from '@/lib/constants/auth';
import { normalizeEmail } from '@/lib/auth/email';
import { getServerEnv } from '@/lib/config/server-env';

type AdminEntryCard = {
  description: string;
  href: string;
  icon: typeof UsersRound;
  label: string;
  title: string;
};

export const metadata: Metadata = {
  title: 'Administration',
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdminPage() {
  const user = await requireAuthenticatedAdminAppUser();
  const adminEntries: AdminEntryCard[] = [
    ...(user.role === USER_ROLES.owner &&
    normalizeEmail(user.email) === normalizeEmail(getServerEnv().ADMIN_EMAIL)
      ? [
          {
            description:
              'Invitez ou retirez les adresses Google ayant accès à l’application privée.',
            href: APP_ROUTES.adminAllowedEmails,
            icon: ListChecks,
            label: 'Accès',
            title: 'Gérer les adresses autorisées',
          },
        ]
      : []),
    {
      description:
        'Suivez les demandes de rétractation, leurs remboursements et l’envoi des accusés de réception.',
      href: APP_ROUTES.adminWithdrawals,
      icon: Undo2,
      label: 'Facturation',
      title: 'Suivre les rétractations',
    },
    {
      description:
        'Consultez les utilisateurs enregistrés sur Patriviz, leur profil associé, leur rôle et leur statut d’accès.',
      href: APP_ROUTES.adminAccounts,
      icon: UsersRound,
      label: 'Utilisateurs',
      title: 'Gérer les utilisateurs',
    },
    {
      description:
        'Contrôlez la disponibilité applicative, la configuration serveur et la connexion base de données.',
      href: APP_ROUTES.adminOps,
      icon: Activity,
      label: 'Santé',
      title: 'Vérifier la santé de production',
    },
  ];

  return (
    <AppShell user={user}>
      <AppPage>
        <AdminPageHeader
          eyebrow="Administration"
          title="Centre d’administration"
          description="Retrouvez les utilisateurs, le suivi des rétractations et la santé de production."
        />

        <section className="grid gap-4 md:grid-cols-2">
          {adminEntries.map(
            ({ description, href, icon: Icon, label, title }) => (
              <Card
                key={href}
                className="flex h-full flex-col px-6 py-6 transition-colors duration-200 ease-out hover:border-app-border-hover"
              >
                <div className="flex h-full flex-col gap-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-2">
                      <CardLabel>{label}</CardLabel>
                      <CardTitle size="lg">{title}</CardTitle>
                    </div>
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-app-fill-strong text-zinc-100">
                      <Icon aria-hidden="true" className="h-4.5 w-4.5" />
                    </span>
                  </div>
                  <CardDescription className="flex-1">
                    {description}
                  </CardDescription>
                  <ActionArrowLink href={href} className="mt-auto self-start">
                    Ouvrir
                  </ActionArrowLink>
                </div>
              </Card>
            ),
          )}
        </section>
      </AppPage>
    </AppShell>
  );
}
