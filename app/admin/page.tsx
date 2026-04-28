import { ArrowLeft, ArrowRight, LockKeyhole, UsersRound } from 'lucide-react';

import { auth } from '@/auth';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { ActionLink } from '@/components/ui/action';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { requireAdminAccess } from '@/lib/auth/admin-runtime';
import { APP_ROUTES } from '@/lib/constants/routes';

type AdminEntryCard = {
  description: string;
  href: string;
  icon: typeof UsersRound;
  label: string;
  title: string;
};

export default async function AdminPage() {
  const session = await auth();
  await requireAdminAccess(session?.user?.email);

  const adminEntries: AdminEntryCard[] = [
    {
      description:
        'Consultez les identités Google persistées, leur profil Patriviz lié et leur statut d’accès actuel.',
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
  ];

  return (
    <main className="min-h-screen bg-background text-white">
      <div className="mx-auto flex min-h-screen w-full max-w-7xl flex-col gap-8 px-6 py-6 lg:gap-10 lg:px-10 lg:py-10">
        <AdminPageHeader
          eyebrow="Administration"
          title="Centre d’administration"
          description="Ce hub regroupe les surfaces d’administration de Patriviz. Utilisez-le pour naviguer entre les comptes persistés et la liste des accès autorisés."
          actions={
            <ActionLink
              href={APP_ROUTES.dashboard}
              variant="subtle"
              iconStart={
                <ArrowLeft
                  aria-hidden="true"
                  className="h-4 w-4 transition-transform duration-200 ease-out group-hover:-translate-x-0.5"
                />
              }
            >
              Retour au tableau de bord
            </ActionLink>
          }
        />

        <section className="grid gap-4 lg:grid-cols-2">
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
                  <ActionLink
                    href={href}
                    className="mt-auto self-start"
                    iconEnd={
                      <ArrowRight
                        aria-hidden="true"
                        className="h-4 w-4 transition-transform duration-200 ease-out group-hover:translate-x-0.5"
                      />
                    }
                  >
                    Ouvrir
                  </ActionLink>
                </div>
              </Card>
            ),
          )}
        </section>
      </div>
    </main>
  );
}
