import type { Metadata } from 'next';
import { Activity, LockKeyhole, UsersRound } from 'lucide-react';

import { AppPage } from '@/components/app/app-page';
import { AppShell } from '@/components/app/app-shell';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { ActionArrowLink } from '@/components/ui/action';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { requireAuthenticatedAdminAppUser } from '@/lib/auth/app-shell-runtime';
import { APP_ROUTES } from '@/lib/constants/routes';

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
    {
      description:
        'Consultez les comptes déjà reliés à Patriviz, le profil associé et leur accès actuel.',
      href: APP_ROUTES.adminAccounts,
      icon: UsersRound,
      label: 'Comptes',
      title: 'Voir les comptes connectés',
    },
    {
      description:
        'Ajoutez ou retirez des adresses autorisées à se connecter à Patriviz.',
      href: APP_ROUTES.adminAllowlist,
      icon: LockKeyhole,
      label: 'Accès',
      title: 'Gérer les accès autorisés',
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
          description="Cette page regroupe les espaces d’administration de Patriviz. Utilisez-la pour naviguer entre les comptes enregistrés et la liste des accès autorisés."
        />

        <section className="grid gap-4 lg:grid-cols-3">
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
