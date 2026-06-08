import type { Metadata } from 'next';
import {
  Activity,
  Database,
  ExternalLink,
  RefreshCcw,
  ServerCog,
  Zap,
} from 'lucide-react';

import { AdminPageHeader } from '@/components/admin/admin-page-header';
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
import { requireAuthenticatedAdminAppUser } from '@/lib/auth/app-shell-runtime';
import { USER_ROLES } from '@/lib/constants/auth';
import {
  type HealthCheckResult,
  type HealthCheckStatus,
  type HealthResponseBody,
} from '@/lib/health/health-checks';
import { runReadinessCheck } from '@/lib/health/health-readiness-runtime';
import { PortfolioAnalyticsRebuildForm } from './portfolio-analytics-rebuild-form';

export const metadata: Metadata = {
  title: 'Santé opérationnelle',
  robots: {
    index: false,
    follow: false,
  },
};

const HEALTH_ENDPOINTS = [
  {
    description: 'Processus applicatif accessible.',
    href: '/api/health/live',
    label: 'Liveness',
  },
  {
    description: 'Configuration serveur et base de données prêtes.',
    href: '/api/health/ready',
    label: 'Readiness',
  },
] as const;

/**
 * Admin-only operational health dashboard for production diagnostics.
 */
export default async function AdminOpsPage() {
  const [user, health] = await Promise.all([
    requireAuthenticatedAdminAppUser(),
    runReadinessCheck(),
  ]);

  return (
    <AppShell user={user}>
      <AppPage>
        <AdminPageHeader
          eyebrow="Administration"
          title="Santé opérationnelle"
          description="Vérifiez rapidement si Patriviz est prêt à servir le trafic de production et retrouvez les endpoints utilisés par la supervision externe."
        />

        <section
          aria-labelledby="admin-ops-summary-title"
          className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.45fr)]"
        >
          <HealthSummaryCard health={health} />
          <HealthEndpointCard />
        </section>

        <section
          aria-labelledby="admin-ops-checks-title"
          className="grid gap-4 md:grid-cols-2"
        >
          <h2 id="admin-ops-checks-title" className="sr-only">
            Contrôles de santé
          </h2>
          {health.checks.map((check) => (
            <HealthCheckCard key={check.name} check={check} />
          ))}
        </section>

        {user.role === USER_ROLES.owner ? (
          <PortfolioAnalyticsRebuildCard />
        ) : null}
      </AppPage>
    </AppShell>
  );
}

function PortfolioAnalyticsRebuildCard() {
  return (
    <section aria-labelledby="portfolio-analytics-rebuild-title">
      <Card className="px-6 py-6">
        <CardHeader className="space-y-3">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-app-fill-strong text-zinc-100">
              <RefreshCcw aria-hidden="true" className="h-4.5 w-4.5" />
            </span>
            <div className="space-y-2">
              <CardLabel>Agrégats portefeuille</CardLabel>
              <CardTitle id="portfolio-analytics-rebuild-title" size="lg">
                Reconstruction des agrégats
              </CardTitle>
            </div>
          </div>
          <CardDescription>
            Reconstruit les résumés matérialisés des comptes et des profils. Les
            pages gardent leur recours à l&apos;historique complet si une
            reconstruction échoue.
          </CardDescription>
        </CardHeader>
        <PortfolioAnalyticsRebuildForm />
      </Card>
    </section>
  );
}

function HealthSummaryCard({ health }: { health: HealthResponseBody }) {
  return (
    <Card className="px-6 py-6">
      <CardHeader layout="split" className="gap-6">
        <div className="space-y-3">
          <CardLabel>Statut global</CardLabel>
          <CardTitle id="admin-ops-summary-title" size="xl">
            {health.status === 'ok'
              ? 'Patriviz est prêt'
              : 'Intervention requise'}
          </CardTitle>
          <CardDescription size="lg">
            Dernier contrôle effectué le{' '}
            {formatHealthTimestamp(health.timestamp)}.
          </CardDescription>
        </div>
        <HealthStatusBadge status={health.status} />
      </CardHeader>
    </Card>
  );
}

function HealthEndpointCard() {
  return (
    <Card className="px-6 py-6">
      <CardHeader className="space-y-3">
        <CardLabel>Endpoints</CardLabel>
        <CardTitle size="lg">Supervision externe</CardTitle>
        <CardDescription>
          La supervision externe doit surveiller le endpoint readiness.
        </CardDescription>
      </CardHeader>

      <div className="mt-5 space-y-3">
        {HEALTH_ENDPOINTS.map(({ description, href, label }) => (
          <div
            key={href}
            className="rounded-2xl border border-border bg-muted px-4 py-4"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-white">{label}</p>
                <p className="text-muted-foreground mt-1 text-sm leading-6">
                  {description}
                </p>
              </div>
              <ActionLink
                href={href}
                size="compact"
                variant="subtle"
                iconEnd={
                  <ExternalLink aria-hidden="true" className="h-4 w-4" />
                }
              >
                Ouvrir
              </ActionLink>
            </div>
            <p className="text-muted-foreground mt-3 font-mono text-xs">
              {href}
            </p>
          </div>
        ))}
      </div>
    </Card>
  );
}

function HealthCheckCard({ check }: { check: HealthCheckResult }) {
  return (
    <Card className="px-6 py-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-app-fill-strong text-zinc-100">
            {renderHealthCheckIcon(check.name)}
          </span>
          <div className="min-w-0 space-y-2">
            <CardLabel>{getHealthCheckLabel(check.name)}</CardLabel>
            <CardTitle size="lg">{getHealthCheckTitle(check)}</CardTitle>
            <CardDescription>
              {getHealthCheckDescription(check)}
            </CardDescription>
          </div>
        </div>
        <HealthStatusBadge status={check.status} />
      </div>
    </Card>
  );
}

function HealthStatusBadge({ status }: { status: HealthCheckStatus }) {
  return status === 'ok' ? (
    <Badge variant="reliabilityHigh" size="status">
      <Activity aria-hidden="true" className="h-3.5 w-3.5" />
      OK
    </Badge>
  ) : (
    <Badge variant="danger" size="status">
      <Activity aria-hidden="true" className="h-3.5 w-3.5" />
      Erreur
    </Badge>
  );
}

function getHealthCheckLabel(name: HealthCheckResult['name']) {
  if (name === 'database') {
    return 'Base de données';
  }

  if (name === 'redis') {
    return 'Redis';
  }

  return 'Configuration';
}

function getHealthCheckTitle(check: HealthCheckResult) {
  if (check.name === 'database') {
    return check.status === 'ok'
      ? 'Connexion disponible'
      : 'Connexion indisponible';
  }

  if (check.name === 'redis') {
    return check.status === 'ok' ? 'Cache disponible' : 'Cache indisponible';
  }

  return check.status === 'ok'
    ? 'Variables serveur valides'
    : 'Variables serveur invalides';
}

function getHealthCheckDescription(check: HealthCheckResult) {
  if (check.name === 'database') {
    return check.status === 'ok'
      ? 'La base répond à une requête minimale.'
      : 'La base ne répond pas ou la configuration empêche la connexion.';
  }

  if (check.name === 'redis') {
    return check.status === 'ok'
      ? 'Redis répond au ping de readiness.'
      : 'Redis ne répond pas ou REDIS_URL empêche la connexion.';
  }

  return check.status === 'ok'
    ? 'Les variables requises au runtime sont présentes et valides.'
    : 'Une variable serveur requise est manquante ou invalide.';
}

function renderHealthCheckIcon(name: HealthCheckResult['name']) {
  if (name === 'database') {
    return <Database aria-hidden="true" className="h-4.5 w-4.5" />;
  }

  if (name === 'redis') {
    return <Zap aria-hidden="true" className="h-4.5 w-4.5" />;
  }

  return <ServerCog aria-hidden="true" className="h-4.5 w-4.5" />;
}

function formatHealthTimestamp(timestamp: string) {
  return new Intl.DateTimeFormat('fr-FR', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Europe/Paris',
  }).format(new Date(timestamp));
}
