import { Landmark, Mail, ShieldCheck, Sparkles, UserRound } from 'lucide-react';
import { redirect } from 'next/navigation';

import { AppPage } from '@/components/app/app-page';
import { AppShell } from '@/components/app/app-shell';
import { ActionLink } from '@/components/ui/action';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { getAuthenticatedAppUser } from '@/lib/auth/app-shell-runtime';
import { isAdminRole } from '@/lib/auth/admin';
import { getCurrentProfile } from '@/lib/auth/profile-runtime';
import { USER_ROLE_LABELS } from '@/lib/constants/auth';
import { DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY } from '@/lib/constants/portfolio';
import { APP_ROUTES } from '@/lib/constants/routes';
import { listPrismaActivePortfolioAccountsByProfileId } from '@/lib/portfolio/portfolio-account-repository';
import { listPrismaPortfolioPositionsByAccountIdForProfile } from '@/lib/portfolio/portfolio-position-repository';
import { listPrismaPortfolioTransactionsByAccountIdForProfile } from '@/lib/portfolio/portfolio-transaction-repository';
import { listPrismaPortfolioValuationSnapshotsByAccountIdForProfile } from '@/lib/portfolio/portfolio-valuation-repository';
import {
  calculatePortfolioAccountValuationTimeline,
  calculatePortfolioWealthValuationTimeline,
} from '@/lib/portfolio/portfolio-valuations';

import { WealthEvolutionChart } from './wealth-evolution-chart';

type IdentityCard = {
  description: string;
  icon: typeof UserRound;
  label: string;
  value: string;
};

export default async function DashboardPage() {
  const [user, currentProfile] = await Promise.all([
    getAuthenticatedAppUser(),
    getCurrentProfile(),
  ]);

  if (!currentProfile) {
    redirect(APP_ROUTES.home);
  }

  const accounts = await listPrismaActivePortfolioAccountsByProfileId(
    currentProfile.profile.id,
  );
  const wealthTimeline = calculatePortfolioWealthValuationTimeline(
    await Promise.all(
      accounts.map(async (account) => {
        const [positions, transactions, valuationSnapshots] = await Promise.all(
          [
            listPrismaPortfolioPositionsByAccountIdForProfile(
              currentProfile.profile.id,
              account.id,
            ),
            listPrismaPortfolioTransactionsByAccountIdForProfile(
              currentProfile.profile.id,
              account.id,
            ),
            listPrismaPortfolioValuationSnapshotsByAccountIdForProfile(
              currentProfile.profile.id,
              account.id,
            ),
          ],
        );

        return {
          accountId: account.id,
          accountName: account.name,
          timeline: calculatePortfolioAccountValuationTimeline(
            transactions,
            valuationSnapshots,
            positions,
          ),
        };
      }),
    ),
  );
  const identityCards: IdentityCard[] = [
    {
      description: 'Nom affiché dans la session active.',
      icon: UserRound,
      label: 'Nom',
      value: user.name ?? 'Non renseigné',
    },
    {
      description: 'Adresse utilisée pour l’authentification.',
      icon: Mail,
      label: 'E-mail',
      value: user.email,
    },
    {
      description: 'Rôle appliqué aux accès de cette session.',
      icon: ShieldCheck,
      label: 'Rôle',
      value: USER_ROLE_LABELS[user.role],
    },
  ];

  return (
    <AppShell user={user}>
      <AppPage>
        <header className="flex flex-col gap-6 border-b border-border pb-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-3xl space-y-4">
            <div className="space-y-2">
              <p className="text-accent text-xs font-semibold uppercase tracking-[0.18em]">
                Vue d’ensemble
              </p>
              <h1 className="text-balance text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                Tableau de bord patrimonial
              </h1>
            </div>
            <p className="max-w-2xl text-sm leading-7 text-zinc-400 sm:text-base">
              Suivez l’évolution consolidée de vos comptes et retrouvez les
              accès utiles pour gérer les données qui alimentent vos analyses.
            </p>
          </div>

          <div className="flex items-center">
            <Badge variant="surface" size="pill">
              <Sparkles
                aria-hidden="true"
                className="text-accent h-3.5 w-3.5"
              />
              Session active
            </Badge>
          </div>
        </header>

        <WealthEvolutionChart
          currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
          timeline={wealthTimeline}
        />

        <section className="grid gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.9fr)]">
          <Card>
            <CardHeader
              layout="split"
              className="border-b border-border px-6 py-6"
            >
              <div className="space-y-3">
                <CardLabel>Contrôle d’accès</CardLabel>
                <div className="space-y-2">
                  <CardTitle size="xl">Identité de session</CardTitle>
                  <CardDescription className="max-w-2xl">
                    Les informations ci-dessous sont lues côté serveur à partir
                    de la session Auth.js et du rôle persisté en base.
                  </CardDescription>
                </div>
              </div>
              <Badge>
                <Landmark aria-hidden="true" className="h-3.5 w-3.5" />
                Accès protégé
              </Badge>
            </CardHeader>

            <div className="grid gap-0 divide-y divide-border">
              {identityCards.map(
                ({ description, icon: Icon, label, value }) => (
                  <article
                    key={label}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-6 py-5 transition-colors hover:bg-muted"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-app-fill-strong text-zinc-100">
                        <Icon aria-hidden="true" className="h-4.5 w-4.5" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-white">
                          {label}
                        </p>
                        <p className="text-muted-foreground text-sm">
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
          </Card>

          <section className="flex flex-col gap-4">
            <Card className="px-6 py-6">
              <div className="space-y-4">
                <div className="space-y-2">
                  <CardLabel>Comptes</CardLabel>
                  <CardTitle size="lg">Structurer le patrimoine</CardTitle>
                  <CardDescription>
                    Créez vos premiers comptes PEA, assurance-vie, CTO ou crypto
                    pour organiser les futures positions et valorisations de
                    votre profil.
                  </CardDescription>
                </div>
                <ActionLink href={APP_ROUTES.dashboardAccounts}>
                  Gérer les comptes
                </ActionLink>
              </div>
            </Card>

            <Card className="px-6 py-6">
              <CardLabel>Vérification</CardLabel>
              <CardTitle size="lg" className="mt-3">
                Surface prête pour l’espace privé
              </CardTitle>
              <CardDescription className="mt-3">
                La route est protégée, le cookie de session est reconnu et le
                rôle utilisateur est disponible pour conditionner les accès.
              </CardDescription>
            </Card>

            {isAdminRole(user.role) ? (
              <Card className="px-6 py-6">
                <div className="space-y-4">
                  <div className="space-y-2">
                    <CardLabel>Administration</CardLabel>
                    <CardTitle size="lg">Ouvrir l’administration</CardTitle>
                    <CardDescription>
                      Accédez au centre d’administration pour consulter les
                      comptes persistés et gérer les accès autorisés.
                    </CardDescription>
                  </div>
                  <ActionLink href={APP_ROUTES.admin}>
                    Ouvrir l’administration
                  </ActionLink>
                </div>
              </Card>
            ) : null}
          </section>
        </section>
      </AppPage>
    </AppShell>
  );
}
