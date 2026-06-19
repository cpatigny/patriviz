/**
 * @fileoverview First-login dashboard onboarding for empty portfolios.
 */

import {
  CheckCircle2,
  Circle,
  FileSpreadsheet,
  PencilLine,
} from 'lucide-react';

import { AddPortfolioAccountDialog } from '@/app/accounts/add-portfolio-account-dialog';
import { ActionArrowLink } from '@/components/ui/action';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { APP_ROUTES } from '@/lib/constants/routes';

const ONBOARDING_STEPS = [
  {
    description:
      'Créez une enveloppe patrimoniale : PEA, assurance-vie, CTO, épargne salariale, livret ou crypto.',
    title: 'Créer un compte',
  },
  {
    description:
      'Ajoutez les lignes suivies dans ce compte : titres, supports, liquidités ou solde selon le type.',
    title: 'Ajouter les supports',
  },
  {
    description:
      'Renseignez un achat, un versement ou une position initiale pour suivre ce qui est réellement détenu.',
    title: 'Compléter les opérations',
  },
  {
    description:
      'Renseignez une première valeur pour voir ce compte dans votre tableau de bord.',
    title: 'Valoriser le compte',
  },
] as const;

const STARTER_PATHS = [
  {
    description:
      'Créez un compte puis ajoutez les lignes et valorisations depuis les formulaires guidés.',
    Icon: PencilLine,
    title: 'Saisie manuelle',
  },
  {
    description:
      'Créez le compte, puis utilisez les modèles CSV Patriviz pour importer supports, opérations ou valorisations.',
    Icon: FileSpreadsheet,
    title: 'Import CSV',
  },
] as const;

export type DashboardSetupStatus = {
  hasAccount: boolean;
  hasOperation: boolean;
  hasPosition: boolean;
  hasValuation: boolean;
};

/**
 * Renders the zero-account dashboard state with one primary setup action.
 *
 * @returns Dashboard onboarding content for a profile without portfolio
 * accounts.
 */
export function DashboardOnboardingSection() {
  return (
    <section className="space-y-5">
      <div className="rounded-[1.5rem] border border-app-accent/45 bg-card px-6 py-7 shadow-lg shadow-black/10 sm:px-8">
        <div className="max-w-3xl space-y-5">
          <div className="space-y-3">
            <CardLabel size="md">Démarrage</CardLabel>
            <h2 className="text-balance text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              Commencez votre suivi
            </h2>
            <p className="max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base">
              Ajoutez votre premier compte, puis indiquez ce qu’il contient et
              sa valeur actuelle. C’est le chemin le plus court pour obtenir un
              tableau de bord utile.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <AddPortfolioAccountDialog />
            <ActionArrowLink href={APP_ROUTES.accounts}>
              Voir la page comptes
            </ActionArrowLink>
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {STARTER_PATHS.map(({ description, Icon, title }) => (
          <Card key={title} className="px-5 py-5">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-app-accent/30 bg-app-accent-muted text-accent">
                <Icon aria-hidden="true" className="h-4.5 w-4.5" />
              </span>
              <div className="space-y-1.5">
                <CardTitle size="lg">{title}</CardTitle>
                <CardDescription>{description}</CardDescription>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {ONBOARDING_STEPS.map(({ description, title }, index) => (
          <Card key={title} className="px-5 py-5">
            <div className="space-y-2">
              <span className="inline-flex w-fit items-center rounded-full bg-app-accent-muted px-2.5 py-1.5 font-mono text-xs font-semibold leading-none text-accent">
                {String(index + 1).padStart(2, '0')}
              </span>
              <div className="space-y-2">
                <CardTitle size="lg">{title}</CardTitle>
                <CardDescription>{description}</CardDescription>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </section>
  );
}

/**
 * Renders a compact setup checklist until the dashboard has valued data.
 *
 * @param props Server-derived setup completion flags.
 * @returns A setup checklist with contextual next action.
 */
export function DashboardSetupChecklistSection({
  setupStatus,
}: {
  setupStatus: DashboardSetupStatus;
}) {
  if (
    setupStatus.hasAccount &&
    setupStatus.hasOperation &&
    setupStatus.hasPosition &&
    setupStatus.hasValuation
  ) {
    return null;
  }

  return (
    <section className="rounded-[1.5rem] border border-border bg-card px-6 py-5">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="max-w-2xl space-y-2">
          <CardLabel>Démarrage</CardLabel>
          <CardTitle size="lg">Terminer les premières étapes</CardTitle>
          <CardDescription>
            Le tableau de bord devient utile dès qu’un compte possède au moins
            une ligne suivie, une opération de départ et une première valeur.
          </CardDescription>
          <CardDescription>
            Si vous voulez seulement suivre la valeur actuelle au départ, vous
            pourrez compléter les achats ou versements ensuite.
          </CardDescription>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap lg:justify-end">
          {setupStatus.hasAccount ? (
            <ActionArrowLink href={APP_ROUTES.accounts}>
              Continuer le démarrage
            </ActionArrowLink>
          ) : (
            <AddPortfolioAccountDialog />
          )}
        </div>
      </div>

      <ol className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <DashboardSetupChecklistItem
          complete={setupStatus.hasAccount}
          title="Compte créé"
          description="Une enveloppe patrimoniale existe."
        />
        <DashboardSetupChecklistItem
          complete={setupStatus.hasPosition}
          title="Ligne suivie"
          description="Un support ou un solde est renseigné."
        />
        <DashboardSetupChecklistItem
          complete={setupStatus.hasOperation}
          title="Opération de départ"
          description="Ajoutez un achat, un versement ou une position initiale."
        />
        <DashboardSetupChecklistItem
          complete={setupStatus.hasValuation}
          title="Valorisation ajoutée"
          description="Une première valeur alimente le tableau de bord."
        />
      </ol>

      {setupStatus.hasValuation ? (
        <div className="mt-4 rounded-xl border border-border/70 bg-muted/20 px-4 py-3">
          <p className="text-sm font-medium text-white">
            Ensuite, affinez la fiscalité
          </p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            Quand le suivi de départ est en place, complétez les paramètres
            fiscaux pour améliorer les estimations nettes.
          </p>
        </div>
      ) : null}
    </section>
  );
}

function DashboardSetupChecklistItem({
  complete,
  description,
  title,
}: {
  complete: boolean;
  description: string;
  title: string;
}) {
  const Icon = complete ? CheckCircle2 : Circle;

  return (
    <li className="rounded-xl border border-border/70 bg-muted/20 px-4 py-3">
      <div className="flex items-start gap-3">
        <Icon
          aria-hidden="true"
          className={
            complete
              ? 'mt-0.5 h-4 w-4 text-emerald-300'
              : 'mt-0.5 h-4 w-4 text-muted-foreground'
          }
        />
        <div className="space-y-1">
          <p className="text-sm font-medium text-white">{title}</p>
          <p className="text-xs leading-5 text-muted-foreground">
            {description}
          </p>
        </div>
      </div>
    </li>
  );
}
