import {
  ArrowRight,
  Landmark,
  Mail,
  ShieldCheck,
  Sparkles,
  UserRound,
} from 'lucide-react';

import { auth } from '@/auth';
import { SignOutButton } from '@/components/auth/sign-out-button';
import { ActionLink } from '@/components/ui/action';
import { isAdminRole } from '@/lib/auth/admin';
import { getPersistedUserRole } from '@/lib/auth/user-role';
import { USER_ROLE_LABELS } from '@/lib/constants/auth';
import { APP_ROUTES } from '@/lib/constants/routes';

type IdentityCard = {
  description: string;
  icon: typeof UserRound;
  label: string;
  value: string;
};

export default async function DashboardPage() {
  const session = await auth();
  const role = await getPersistedUserRole(session?.user?.email);
  const identityCards: IdentityCard[] = [
    {
      description: 'Nom affiché dans la session active.',
      icon: UserRound,
      label: 'Nom',
      value: session?.user?.name ?? 'Non renseigné',
    },
    {
      description: 'Adresse utilisée pour l’authentification.',
      icon: Mail,
      label: 'E-mail',
      value: session?.user?.email ?? 'Non renseigné',
    },
    {
      description: 'Rôle appliqué aux accès de cette session.',
      icon: ShieldCheck,
      label: 'Rôle',
      value: USER_ROLE_LABELS[role],
    },
  ];

  return (
    <main className="min-h-screen bg-app-page text-white">
      <div className="mx-auto flex min-h-screen w-full max-w-7xl flex-col gap-8 px-6 py-6 lg:gap-10 lg:px-10 lg:py-10">
        <header className="flex flex-col gap-6 border-b border-app-border pb-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-3xl space-y-4">
            <div className="space-y-2">
              <p className="text-app-accent text-xs font-semibold uppercase tracking-[0.18em]">
                Espace privé
              </p>
              <h1 className="text-balance text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                La session authentifiée fonctionne
              </h1>
            </div>
            <p className="max-w-2xl text-sm leading-7 text-zinc-400 sm:text-base">
              Cette vue confirme que l’authentification, la session persistée et
              la protection des routes fonctionnent correctement avant d’ajouter
              les outils de suivi patrimonial.
            </p>
          </div>

          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-app-border-strong bg-app-fill-soft px-3 py-2 text-xs font-medium uppercase tracking-[0.14em] text-zinc-300">
              <Sparkles
                aria-hidden="true"
                className="text-app-accent h-3.5 w-3.5"
              />
              Session active
            </div>
            <SignOutButton />
          </div>
        </header>

        <section className="grid gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.9fr)]">
          <section className="rounded-[24px] border border-app-border bg-app-panel">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-app-border px-6 py-6">
              <div className="space-y-3">
                <p className="text-app-accent text-xs font-medium uppercase tracking-[0.14em]">
                  Contrôle d’accès
                </p>
                <div className="space-y-2">
                  <h2 className="text-2xl font-semibold tracking-tight text-white">
                    Identité de session
                  </h2>
                  <p className="max-w-2xl text-sm leading-6 text-zinc-400">
                    Les informations ci-dessous sont lues côté serveur à partir
                    de la session Auth.js et du rôle persisté en base.
                  </p>
                </div>
              </div>
              <div className="inline-flex items-center gap-2 rounded-full bg-app-accent-muted px-3 py-1 text-xs font-medium text-app-accent-soft">
                <Landmark aria-hidden="true" className="h-3.5 w-3.5" />
                Accès protégé
              </div>
            </div>

            <div className="grid gap-0 divide-y divide-app-border">
              {identityCards.map(
                ({ description, icon: Icon, label, value }) => (
                  <article
                    key={label}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-6 py-5 transition-colors hover:bg-app-fill-subtle"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-app-fill-strong text-zinc-100">
                        <Icon aria-hidden="true" className="h-4.5 w-4.5" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-white">
                          {label}
                        </p>
                        <p className="text-app-text-muted text-sm">
                          {description}
                        </p>
                      </div>
                    </div>
                    <p className="max-w-[14rem] text-right text-sm font-medium text-white sm:max-w-[20rem]">
                      {value}
                    </p>
                  </article>
                ),
              )}
            </div>
          </section>

          <section className="flex flex-col gap-4">
            <article className="rounded-[24px] border border-app-border bg-app-panel px-6 py-6">
              <p className="text-app-accent text-xs font-medium uppercase tracking-[0.14em]">
                Vérification
              </p>
              <h2 className="mt-3 text-xl font-semibold tracking-tight text-white">
                Surface prête pour l’espace privé
              </h2>
              <p className="mt-3 text-sm leading-6 text-zinc-400">
                La route est protégée, le cookie de session est reconnu et le
                rôle utilisateur est disponible pour conditionner les accès.
              </p>
            </article>

            {isAdminRole(role) ? (
              <article className="rounded-[24px] border border-app-border bg-app-panel px-6 py-6">
                <div className="space-y-4">
                  <div className="space-y-2">
                    <p className="text-app-accent text-xs font-medium uppercase tracking-[0.14em]">
                      Administration
                    </p>
                    <h2 className="text-xl font-semibold tracking-tight text-white">
                      Gérer les comptes autorisés
                    </h2>
                    <p className="text-sm leading-6 text-zinc-400">
                      Accédez à la page d’administration pour consulter la liste
                      des accès autorisés avant d’ajouter ou retirer des accès.
                    </p>
                  </div>
                  <ActionLink
                    href={APP_ROUTES.adminAllowlist}
                    className="focus-visible:ring-offset-app-panel"
                    iconEnd={
                      <ArrowRight
                        aria-hidden="true"
                        className="h-4 w-4 transition-transform duration-200 ease-out group-hover:translate-x-0.5"
                      />
                    }
                  >
                    Ouvrir la page admin
                  </ActionLink>
                </div>
              </article>
            ) : null}
          </section>
        </section>
      </div>
    </main>
  );
}
