import {
  ArrowLeft,
  BadgeEuro,
  BriefcaseBusiness,
  Building2,
  Landmark,
  Shield,
  WalletCards,
} from 'lucide-react';
import { notFound, redirect } from 'next/navigation';

import { AppPage } from '@/components/app/app-page';
import { AppShell } from '@/components/app/app-shell';
import { ActionLink } from '@/components/ui/action';
import { Badge } from '@/components/ui/badge';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { getAuthenticatedAppUser } from '@/lib/auth/app-shell-runtime';
import { getCurrentProfile } from '@/lib/auth/profile-runtime';
import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_ACCOUNT_KIND_LABELS,
  PORTFOLIO_POSITION_ASSET_TYPE_LABELS,
} from '@/lib/constants/portfolio';
import { APP_ROUTES } from '@/lib/constants/routes';
import { findPrismaPortfolioAccountByIdForProfile } from '@/lib/portfolio/portfolio-account-repository';
import { listPrismaPortfolioPositionsByAccountId } from '@/lib/portfolio/portfolio-position-repository';

import { AddPortfolioPositionDialog } from './add-portfolio-position-dialog';
import { PortfolioPositionRowActions } from './portfolio-position-row-actions';
import { ArchivePortfolioAccountButton } from '../archive-portfolio-account-button';
import { EditPortfolioAccountDialog } from '../edit-portfolio-account-dialog';

const portfolioAccountKindIcons = {
  [PORTFOLIO_ACCOUNT_KINDS.pea]: Landmark,
  [PORTFOLIO_ACCOUNT_KINDS.lifeInsurance]: Shield,
  [PORTFOLIO_ACCOUNT_KINDS.brokerage]: BriefcaseBusiness,
  [PORTFOLIO_ACCOUNT_KINDS.crypto]: WalletCards,
} as const;

type DashboardAccountDetailPageProps = {
  params: Promise<{
    accountId: string;
  }>;
};

export default async function DashboardAccountDetailPage({
  params,
}: DashboardAccountDetailPageProps) {
  const user = await getAuthenticatedAppUser();
  const currentProfile = await getCurrentProfile();

  if (!currentProfile) {
    redirect(APP_ROUTES.home);
  }

  const { accountId } = await params;
  const account = await findPrismaPortfolioAccountByIdForProfile(
    currentProfile.profile.id,
    accountId,
  );

  if (!account) {
    notFound();
  }

  const positions = await listPrismaPortfolioPositionsByAccountId(account.id);
  const AccountIcon = portfolioAccountKindIcons[account.kind];

  return (
    <AppShell user={user}>
      <AppPage>
        <header className="flex flex-col gap-6 border-b border-border pb-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-3xl space-y-4">
            <div className="space-y-3">
              <ActionLink
                href={APP_ROUTES.dashboardAccounts}
                variant="subtle"
                size="compact"
                iconStart={
                  <ArrowLeft
                    aria-hidden="true"
                    className="h-4 w-4 transition-transform duration-200 ease-out group-hover:-translate-x-0.5"
                  />
                }
              >
                Retour aux comptes
              </ActionLink>
              <div className="space-y-2">
                <CardLabel size="md">
                  {PORTFOLIO_ACCOUNT_KIND_LABELS[account.kind]}
                </CardLabel>
                <h1 className="text-balance text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                  {account.name}
                </h1>
              </div>
            </div>
            <p className="max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base">
              Ajoutez les positions déjà détenues dans ce compte pour commencer
              à suivre votre portefeuille.
            </p>
          </div>

          <div className="flex flex-col items-start gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
            <EditPortfolioAccountDialog account={account} />
            <ArchivePortfolioAccountButton accountId={account.id} />
          </div>
        </header>

        <section className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(18rem,0.8fr)]">
          <Card className="px-6 py-6">
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-2">
                  <CardLabel>Compte</CardLabel>
                  <CardTitle size="lg">{account.name}</CardTitle>
                </div>
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-app-fill-strong text-zinc-100">
                  <AccountIcon aria-hidden="true" className="h-4.5 w-4.5" />
                </span>
              </div>

              <div className="space-y-3">
                <div className="flex items-center gap-3 text-sm text-muted-foreground">
                  <Building2 aria-hidden="true" className="h-4 w-4" />
                  <span>
                    {account.institution ?? 'Établissement non renseigné'}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-sm text-muted-foreground">
                  <BadgeEuro aria-hidden="true" className="h-4 w-4" />
                  <span>{account.currency}</span>
                </div>
              </div>
            </div>
          </Card>

          <Card className="px-6 py-6">
            <CardLabel>Usage</CardLabel>
            <CardTitle size="lg" className="mt-3">
              Suivi manuel des positions
            </CardTitle>
            <CardDescription className="mt-3">
              Commencez par renseigner les positions présentes dans ce compte.
              Vous pourrez ensuite y ajouter les mouvements et la valorisation.
            </CardDescription>
          </Card>
        </section>

        <section className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <Badge
              variant="surface"
              size="pill"
              className="normal-case tracking-normal"
            >
              {positions.length} position{positions.length > 1 ? 's' : ''}
            </Badge>
            <AddPortfolioPositionDialog accountId={account.id} />
          </div>

          {positions.length > 0 ? (
            <Card className="overflow-hidden px-0 py-0">
              <Table className="table-fixed">
                <TableHeader className="bg-muted/40">
                  <TableRow className="border-border hover:bg-transparent">
                    <TableHead className="w-[36%] px-6 py-4 text-muted-foreground">
                      Position
                    </TableHead>
                    <TableHead className="w-[12%] px-4 py-4 text-muted-foreground">
                      Type
                    </TableHead>
                    <TableHead className="w-[12%] px-4 py-4 text-muted-foreground">
                      Symbole
                    </TableHead>
                    <TableHead className="w-[9.5rem] px-4 py-4 text-muted-foreground">
                      ISIN
                    </TableHead>
                    <TableHead className="w-[10%] px-6 py-4 text-right text-muted-foreground">
                      Quantité
                    </TableHead>
                    <TableHead className="w-16 px-4 py-4 text-right text-muted-foreground">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {positions.map((position) => (
                    <TableRow key={position.id} className="border-border">
                      <TableCell className="px-6 py-4 whitespace-normal">
                        <div className="space-y-1">
                          <p className="font-medium text-white">
                            {position.label}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell className="px-4 py-4 text-muted-foreground">
                        {
                          PORTFOLIO_POSITION_ASSET_TYPE_LABELS[
                            position.assetType
                          ]
                        }
                      </TableCell>
                      <TableCell className="px-4 py-4 text-muted-foreground">
                        {position.symbol ?? '—'}
                      </TableCell>
                      <TableCell className="px-4 py-4 text-muted-foreground">
                        {position.isin ?? '—'}
                      </TableCell>
                      <TableCell className="px-6 py-4 text-right font-medium text-white">
                        {position.quantity}
                      </TableCell>
                      <TableCell className="px-4 py-4 text-right">
                        <div className="flex justify-end">
                          <PortfolioPositionRowActions
                            accountId={account.id}
                            position={position}
                          />
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          ) : (
            <Card className="px-6 py-8">
              <div className="mx-auto max-w-2xl text-center">
                <CardLabel size="md">Positions</CardLabel>
                <CardTitle size="xl" className="mt-3">
                  Aucune position pour le moment
                </CardTitle>
                <CardDescription size="lg" className="mt-3">
                  Ajoutez une première position pour commencer à suivre le
                  contenu de ce compte d’investissement.
                </CardDescription>
                <div className="mt-6 flex justify-center">
                  <AddPortfolioPositionDialog accountId={account.id} />
                </div>
              </div>
            </Card>
          )}
        </section>
      </AppPage>
    </AppShell>
  );
}
