import {
  ArrowLeft,
  ArrowRight,
  BadgeEuro,
  BriefcaseBusiness,
  Building2,
  Landmark,
  Shield,
  WalletCards,
} from 'lucide-react';
import { redirect } from 'next/navigation';

import { ActionLink } from '@/components/ui/action';
import { Badge } from '@/components/ui/badge';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { getCurrentProfile } from '@/lib/auth/profile-runtime';
import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_ACCOUNT_KIND_LABELS,
} from '@/lib/constants/portfolio';
import { APP_ROUTES, getDashboardAccountRoute } from '@/lib/constants/routes';
import { listPrismaPortfolioAccountsByProfileId } from '@/lib/portfolio/portfolio-account-repository';

import { AddPortfolioAccountDialog } from './add-portfolio-account-dialog';

const portfolioAccountKindIcons = {
  [PORTFOLIO_ACCOUNT_KINDS.pea]: Landmark,
  [PORTFOLIO_ACCOUNT_KINDS.lifeInsurance]: Shield,
  [PORTFOLIO_ACCOUNT_KINDS.brokerage]: BriefcaseBusiness,
  [PORTFOLIO_ACCOUNT_KINDS.crypto]: WalletCards,
} as const;

export default async function DashboardAccountsPage() {
  const currentProfile = await getCurrentProfile();

  if (!currentProfile) {
    redirect(APP_ROUTES.home);
  }

  const accounts = await listPrismaPortfolioAccountsByProfileId(
    currentProfile.profile.id,
  );

  return (
    <main className="min-h-screen bg-background text-white">
      <div className="mx-auto flex min-h-screen w-full max-w-7xl flex-col gap-8 px-6 py-6 lg:gap-10 lg:px-10 lg:py-10">
        <header className="flex flex-col gap-6 border-b border-border pb-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-3xl space-y-4">
            <div className="space-y-2">
              <CardLabel size="md">Patrimoine</CardLabel>
              <h1 className="text-balance text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                Comptes d’investissement
              </h1>
            </div>
            <p className="max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base">
              Créez vos comptes patrimoniaux pour organiser votre PEA, votre
              assurance-vie, votre CTO et votre poche crypto avant d’y ajouter
              vos positions et mouvements.
            </p>
          </div>

          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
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
            <AddPortfolioAccountDialog />
          </div>
        </header>

        <section className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <Badge variant="surface" size="pill">
              {accounts.length} compte{accounts.length > 1 ? 's' : ''}
            </Badge>
          </div>

          {accounts.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {accounts.map((account) => {
                const Icon = portfolioAccountKindIcons[account.kind];

                return (
                  <Card key={account.id} className="px-6 py-6">
                    <div className="space-y-5">
                      <div className="flex items-start justify-between gap-4">
                        <div className="space-y-2">
                          <CardLabel>
                            {PORTFOLIO_ACCOUNT_KIND_LABELS[account.kind]}
                          </CardLabel>
                          <CardTitle size="lg">{account.name}</CardTitle>
                        </div>
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-app-fill-strong text-zinc-100">
                          <Icon aria-hidden="true" className="h-4.5 w-4.5" />
                        </span>
                      </div>

                      <div className="space-y-3">
                        <div className="flex items-center gap-3 text-sm text-muted-foreground">
                          <Building2 aria-hidden="true" className="h-4 w-4" />
                          <span>
                            {account.institution ??
                              'Établissement non renseigné'}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 text-sm text-muted-foreground">
                          <BadgeEuro aria-hidden="true" className="h-4 w-4" />
                          <span>{account.currency}</span>
                        </div>
                      </div>

                      <ActionLink
                        href={getDashboardAccountRoute(account.id)}
                        iconEnd={
                          <ArrowRight
                            aria-hidden="true"
                            className="h-4 w-4 transition-transform duration-200 ease-out group-hover:translate-x-0.5"
                          />
                        }
                      >
                        Ouvrir le compte
                      </ActionLink>
                    </div>
                  </Card>
                );
              })}
            </div>
          ) : (
            <Card className="px-6 py-8">
              <div className="mx-auto max-w-2xl text-center">
                <CardLabel size="md">Démarrage</CardLabel>
                <CardTitle size="xl" className="mt-3">
                  Aucun compte créé pour le moment
                </CardTitle>
                <CardDescription size="lg" className="mt-3">
                  Créez votre premier compte d’investissement pour commencer à
                  organiser vos placements entre PEA, assurance-vie, CTO et
                  crypto.
                </CardDescription>
                <div className="mt-6 flex justify-center">
                  <AddPortfolioAccountDialog />
                </div>
              </div>
            </Card>
          )}
        </section>
      </div>
    </main>
  );
}
