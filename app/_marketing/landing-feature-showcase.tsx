import Link from 'next/link';
import { ArrowRight, CheckCircle2 } from 'lucide-react';

import { DASHBOARD_ANALYSES } from '@/app/dashboard/_components/dashboard-analysis';
import { demoAccounts } from '@/app/demo/demo-accounts';
import {
  demoDashboardAllocationData,
  demoDashboardKpiData,
} from '@/app/demo/demo-dashboard-data';
import { APP_ROUTES, getDemoAccountRoute } from '@/lib/constants/routes';

const euros = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
});

const pea = (() => {
  const account = demoAccounts.find((item) => item.id === 'demo-pea');
  if (!account) throw new Error('The fictional PEA must exist in the demo.');
  return account;
})();

const showcases = [
  {
    title: 'Une vue d’ensemble pour situer votre patrimoine',
    description:
      'Retrouvez la valeur de vos comptes, les liquidités et les plus-values au même endroit. La courbe et les indicateurs donnent un premier repère avant d’entrer dans le détail.',
    action: 'Explorer le tableau de bord',
    href: APP_ROUTES.demo,
    Preview: OverviewPreview,
  },
  {
    title: 'Tous vos comptes dans un seul registre',
    description:
      'PEA, assurance-vie, CTO ou épargne bancaire : parcourez vos enveloppes avec leur dernière valeur connue et leur plus-value latente lorsqu’elle peut être calculée.',
    action: 'Parcourir les comptes',
    href: APP_ROUTES.demoAccounts,
    Preview: AccountsPreview,
  },
  {
    title: 'Chaque compte garde son histoire',
    description:
      'Ouvrez une enveloppe pour retrouver ses supports, ses opérations et ses valorisations. Le détail explique ce qui compose la valeur affichée dans la synthèse.',
    action: 'Ouvrir le PEA fictif',
    href: getDemoAccountRoute(pea.id),
    Preview: AccountDetailPreview,
  },
  {
    title: 'Des analyses pour aller plus loin',
    description:
      'Passez de la performance à l’allocation, aux plus-values, aux flux et à la fiscalité estimée. Chaque analyse précise ce que les données permettent réellement de calculer.',
    action: 'Explorer l’allocation',
    href: `${APP_ROUTES.demo}?analysis=${DASHBOARD_ANALYSES.allocation}`,
    Preview: AnalysisPreview,
  },
] as const;

/** Shows the public demo's actual fictional data without fetching private records. */
export function LandingFeatureShowcase(): React.JSX.Element {
  return (
    <section
      className="border-t border-border"
      aria-labelledby="landing-features-title"
    >
      <div className="mx-auto w-full max-w-7xl px-6 py-16 lg:px-10 lg:py-24">
        <div className="max-w-3xl">
          <h2
            id="landing-features-title"
            className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl"
          >
            Patriviz en situation
          </h2>
          <p className="mt-4 text-base leading-7 text-muted-foreground">
            Quatre vues d’un même patrimoine fictif. Chaque aperçu mène à la
            démo publique, où vous pouvez parcourir l’interface librement.
          </p>
        </div>

        <div className="mt-12 space-y-16 sm:space-y-20">
          {showcases.map(
            ({ title, description, action, href, Preview }, index) => (
              <article
                key={href}
                className="grid min-w-0 items-center gap-8 border-t border-border pt-10 lg:grid-cols-2 lg:gap-16"
              >
                <div className={index % 2 ? 'lg:order-2' : undefined}>
                  <h3 className="max-w-xl text-balance text-2xl font-semibold tracking-tight sm:text-3xl">
                    {title}
                  </h3>
                  <p className="mt-4 max-w-xl text-base leading-7 text-muted-foreground">
                    {description}
                  </p>
                  <Link
                    href={href}
                    className="mt-6 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-accent underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {action}
                    <ArrowRight aria-hidden="true" className="size-4" />
                  </Link>
                </div>
                <div aria-hidden="true" className="min-w-0">
                  <Preview />
                </div>
              </article>
            ),
          )}
        </div>
        <div className="mt-16 flex flex-col items-start gap-6 border-t border-border pt-10 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h3 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Explorez les chiffres à votre rythme
            </h3>
            <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">
              La démo est ouverte sans compte et utilise uniquement des données
              fictives.
            </p>
          </div>
          <Link
            href={APP_ROUTES.demo}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-accent-foreground hover:bg-accent/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            Ouvrir la démo
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}

function PreviewFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-w-0 overflow-hidden rounded-2xl border border-border bg-card p-5 text-card-foreground sm:p-7">
      {children}
    </div>
  );
}

function PreviewHeader({ title }: { title: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-border pb-4">
      <span className="text-sm font-semibold">{title}</span>
      <span className="text-xs text-muted-foreground">Démo</span>
    </div>
  );
}

function OverviewPreview() {
  const kpi = demoDashboardKpiData;
  return (
    <PreviewFrame>
      <PreviewHeader title="Vue d’ensemble" />
      <div className="grid gap-4 py-5 sm:grid-cols-2">
        <div>
          <p className="text-xs text-muted-foreground">Patrimoine brut</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-foreground">
            {euros.format(Number(kpi.currentWealth.totalValue))}
          </p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">
            Après fiscalité estimée
          </p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-foreground">
            {euros.format(
              kpi.taxEstimateSummary
                .estimatedAfterTaxValueForEstimableAccountsCents / 100,
            )}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2 border-t border-border pt-4 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5 text-accent">
          <CheckCircle2 className="size-3.5" />
          {kpi.currentWealth.valuedAccountsCount} comptes valorisés
        </span>
        <span>·</span>
        <span>
          Liquidités : {euros.format(Number(kpi.currentWealth.cashBalance))}
        </span>
      </div>
    </PreviewFrame>
  );
}

function AccountsPreview() {
  return (
    <PreviewFrame>
      <PreviewHeader title="Vos comptes" />
      <div className="divide-y divide-border">
        {demoAccounts.slice(0, 3).map((account) => (
          <div
            key={account.id}
            className="flex min-w-0 items-center justify-between gap-4 py-4"
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{account.name}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {account.kind}
              </p>
            </div>
            <p className="shrink-0 font-mono text-sm font-semibold tabular-nums">
              {euros.format(account.value)}
            </p>
          </div>
        ))}
      </div>
      <p className="border-t border-border pt-4 text-xs text-muted-foreground">
        {demoAccounts.length} comptes fictifs regroupés par catégorie
      </p>
    </PreviewFrame>
  );
}

function AccountDetailPreview() {
  return (
    <PreviewFrame>
      <PreviewHeader title={pea.name} />
      <div className="py-5">
        <p className="text-xs text-muted-foreground">Dernière valorisation</p>
        <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
          {euros.format(pea.value)}
        </p>
      </div>
      <p className="border-t border-border pt-4 text-xs font-medium text-muted-foreground">
        Composition du compte
      </p>
      <div className="mt-2 divide-y divide-border">
        {pea.positions.map((position) => (
          <div
            key={position.name}
            className="flex min-w-0 justify-between gap-3 py-2 text-sm"
          >
            <span className="min-w-0 truncate">{position.name}</span>
            <span className="shrink-0 font-mono tabular-nums">
              {euros.format(position.value)}
            </span>
          </div>
        ))}
      </div>
    </PreviewFrame>
  );
}

function AnalysisPreview() {
  const rows = demoDashboardAllocationData.accountTypeAllocation.rows;
  return (
    <PreviewFrame>
      <PreviewHeader title="Allocation" />
      <p className="py-4 text-xs text-muted-foreground">
        Répartition du patrimoine par type de compte
      </p>
      <div className="space-y-4">
        {rows.map((row) => (
          <div key={row.label}>
            <div className="flex justify-between gap-4 text-xs">
              <span>{row.label}</span>
              <span className="font-mono tabular-nums">{row.percentage} %</span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full"
                style={{
                  backgroundColor: row.color,
                  width: `${row.percentage}%`,
                }}
              />
            </div>
          </div>
        ))}
      </div>
    </PreviewFrame>
  );
}
