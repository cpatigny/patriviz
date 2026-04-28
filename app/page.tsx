import {
  ArrowUpRight,
  BriefcaseBusiness,
  ChartColumnIncreasing,
  Landmark,
  WalletCards,
} from 'lucide-react';

import { SignInButton } from '@/components/auth/sign-in-button';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { AUTH_ERROR_CODES } from '@/lib/constants/auth-errors';
import { LOGIN_COPY } from '@/lib/constants/login';

type HomePageProps = {
  searchParams: Promise<{ error?: string | string[] }>;
};

type LoginPanelProps = {
  titleId: string;
  showAccessDenied: boolean;
};

const portfolioSlices = [
  {
    icon: Landmark,
    label: 'PEA',
    metric: 'Actions Europe',
    value: '442 k€',
  },
  {
    icon: WalletCards,
    label: 'Assurance-vie',
    metric: 'Unités de compte',
    value: '699 k€',
  },
  {
    icon: BriefcaseBusiness,
    label: 'CTO',
    metric: 'Titres vifs & ETF',
    value: '534 k€',
  },
  {
    icon: ChartColumnIncreasing,
    label: 'Crypto',
    metric: 'Exposition satellite',
    value: '165 k€',
  },
] as const;

const oversightSignals = [
  {
    detail: 'PEA, assurance-vie, CTO et crypto au même endroit.',
    title: 'Vue d’ensemble',
  },
  {
    detail: 'Une lecture simple de la répartition globale.',
    title: 'Répartition',
  },
  {
    detail: 'Les mouvements importants restent visibles.',
    title: 'Suivi',
  },
] as const;

function LoginPanel({ titleId, showAccessDenied }: LoginPanelProps) {
  return (
    <Card className="w-full px-8 py-8 sm:px-10 sm:py-10">
      <div className="space-y-7">
        <CardHeader className="space-y-3">
          <CardLabel size="md">Authentification</CardLabel>
          <h1
            id={titleId}
            className="text-balance text-3xl font-semibold tracking-tight text-white"
          >
            {LOGIN_COPY.heading}
          </h1>
          <CardDescription size="lg">{LOGIN_COPY.helper}</CardDescription>
        </CardHeader>

        <div className="h-px bg-gradient-to-r from-app-divider-accent-strong via-app-divider-accent-soft to-transparent" />

        {showAccessDenied ? (
          <div
            role="alert"
            className="rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm leading-6 text-red-100"
          >
            {LOGIN_COPY.accessDenied}
          </div>
        ) : null}

        <SignInButton className="w-full justify-center" />

        <p className="text-app-text-muted text-sm leading-6">
          {LOGIN_COPY.consent}
        </p>

        <Card variant="subtle" className="rounded-xl px-4 py-4">
          <CardLabel>Accès</CardLabel>
          <CardDescription className="mt-2">
            Connexion réservée aux comptes approuvés, pour retrouver votre
            espace privé plus facilement.
          </CardDescription>
        </Card>
      </div>
    </Card>
  );
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const { error } = await searchParams;
  const errorCode = Array.isArray(error) ? error[0] : error;
  const showAccessDenied = errorCode === AUTH_ERROR_CODES.accessDenied;

  return (
    <main className="min-h-screen bg-app-page text-white">
      <div className="mx-auto grid min-h-screen w-full max-w-7xl gap-8 px-6 py-6 lg:grid-cols-[minmax(0,1.2fr)_24rem] lg:gap-12 lg:px-10 lg:py-10">
        <section
          aria-labelledby="login-overview-title"
          className="flex min-w-0 flex-col justify-between lg:order-1"
        >
          <div className="space-y-8 lg:space-y-10">
            <header className="flex items-center justify-between border-b border-app-border pb-6">
              <div className="min-w-0">
                <p className="text-app-accent text-xs font-semibold uppercase tracking-[0.18em]">
                  Patriviz
                </p>
                <p className="text-app-text-muted mt-2 max-w-xl text-sm leading-6">
                  {LOGIN_COPY.intro}
                </p>
              </div>
              <div className="hidden rounded-full border border-app-border px-4 py-2 text-xs font-medium uppercase tracking-[0.14em] text-zinc-400 lg:block">
                Plateforme privée
              </div>
            </header>

            <div className="max-w-3xl space-y-5">
              <div className="space-y-3">
                <p className="text-app-accent text-sm font-semibold uppercase tracking-[0.18em]">
                  {LOGIN_COPY.supportedUniverse}
                </p>
                <h2
                  id="login-overview-title"
                  className="max-w-2xl text-balance text-[2.4rem] font-semibold leading-[1.02] tracking-tight text-white sm:text-[2.8rem] lg:text-[3.35rem]"
                >
                  Un patrimoine, une vue.
                </h2>
                <p className="max-w-2xl text-base leading-7 text-zinc-400 sm:text-lg">
                  Patriviz rassemble PEA, assurance-vie, CTO et crypto dans une
                  lecture patrimoniale unique, pensée pour suivre l’allocation,
                  la liquidité et les mouvements importants sans bruit inutile.
                </p>
              </div>
            </div>

            <section
              aria-labelledby="login-panel-title-mobile"
              className="flex items-center justify-center lg:hidden"
            >
              <LoginPanel
                titleId="login-panel-title-mobile"
                showAccessDenied={showAccessDenied}
              />
            </section>

            <Card className="overflow-hidden">
              <CardHeader
                layout="split"
                className="border-b border-app-border px-6 py-6"
              >
                <div>
                  <CardLabel>Synthèse patrimoniale</CardLabel>
                  <CardTitle className="mt-3 text-3xl [font-variant-numeric:tabular-nums]">
                    1,84 M€
                  </CardTitle>
                </div>
                <Badge>
                  +2,4 % sur 30 j
                  <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
                </Badge>
              </CardHeader>

              <div className="grid gap-0 divide-y divide-app-border">
                {portfolioSlices.map(({ icon: Icon, label, metric, value }) => (
                  <div
                    key={label}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-6 py-4 transition-colors hover:bg-app-fill-subtle"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-app-fill-strong text-zinc-100">
                        <Icon aria-hidden="true" className="h-4.5 w-4.5" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-white">
                          {label}
                        </p>
                        <p className="text-app-text-muted truncate text-sm">
                          {metric}
                        </p>
                      </div>
                    </div>
                    <p className="text-sm font-medium text-white [font-variant-numeric:tabular-nums]">
                      {value}
                    </p>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          <div className="mt-8 grid gap-3 lg:mt-10 lg:max-w-3xl lg:grid-cols-3">
            {oversightSignals.map(({ detail, title }) => (
              <Card
                key={title}
                variant="interactive"
                className="rounded-2xl px-4 py-4 hover:-translate-y-0.5"
              >
                <div className="flex items-center gap-3">
                  <span className="bg-app-accent h-2 w-2 shrink-0 rounded-full" />
                  <p className="text-sm font-medium text-white">{title}</p>
                </div>
                <p className="text-app-text-muted mt-3 text-sm leading-6">
                  {detail}
                </p>
              </Card>
            ))}
          </div>
        </section>

        <section
          aria-labelledby="login-panel-title"
          className="order-1 hidden items-center justify-center lg:order-2 lg:flex"
        >
          <LoginPanel
            titleId="login-panel-title"
            showAccessDenied={showAccessDenied}
          />
        </section>
      </div>
    </main>
  );
}
