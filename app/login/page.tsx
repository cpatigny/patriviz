import {
  ArrowUpRight,
  BriefcaseBusiness,
  ChartColumnIncreasing,
  Landmark,
  WalletCards,
} from 'lucide-react';

import { auth } from '@/auth';
import { SignInButton } from '@/components/auth-buttons';
import { LOGIN_COPY } from '@/lib/constants/login';
import { AUTH_ERROR_CODES } from '@/lib/constants/routes';

type LoginPageProps = {
  searchParams: Promise<{ error?: string | string[] }>;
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

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const session = await auth();
  const { error } = await searchParams;
  const errorCode = Array.isArray(error) ? error[0] : error;
  const showAccessDenied = errorCode === AUTH_ERROR_CODES.accessDenied;

  return (
    <main className="min-h-screen bg-[#090b0f] text-white">
      <div className="mx-auto grid min-h-screen w-full max-w-7xl gap-8 px-6 py-6 lg:grid-cols-[minmax(0,1.2fr)_24rem] lg:gap-12 lg:px-10 lg:py-10">
        <section
          aria-labelledby="login-overview-title"
          className="flex min-w-0 flex-col justify-between lg:order-1"
        >
          <div className="space-y-8 lg:space-y-10">
            <header className="flex items-center justify-between border-b border-white/8 pb-6">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#2fe0a0]">
                  Patriviz
                </p>
                <p className="mt-2 max-w-xl text-sm leading-6 text-zinc-500">
                  {LOGIN_COPY.intro}
                </p>
              </div>
              <div className="hidden rounded-full border border-white/8 px-4 py-2 text-xs font-medium uppercase tracking-[0.14em] text-zinc-400 lg:block">
                Plateforme privée
              </div>
            </header>

            <div className="max-w-3xl space-y-5">
              <div className="space-y-3">
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[#2fe0a0]">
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
              <div className="w-full rounded-[24px] border border-white/8 bg-[#11161c] px-8 py-8 shadow-[0_28px_70px_rgba(0,0,0,0.3)] sm:px-10 sm:py-10">
                <div className="space-y-7">
                  <div className="space-y-3">
                    <p className="text-sm font-medium uppercase tracking-[0.14em] text-zinc-500">
                      Authentification
                    </p>
                    <h1
                      id="login-panel-title-mobile"
                      className="text-balance text-3xl font-semibold tracking-tight text-white"
                    >
                      {LOGIN_COPY.heading}
                    </h1>
                    <p className="text-base leading-7 text-zinc-400">
                      {LOGIN_COPY.helper}
                    </p>
                  </div>

                  <div className="h-px bg-gradient-to-r from-[#2fe0a0]/90 via-[#2fe0a0]/20 to-transparent" />

                  {showAccessDenied ? (
                    <div
                      role="alert"
                      className="rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm leading-6 text-red-200"
                    >
                      {LOGIN_COPY.accessDenied}
                    </div>
                  ) : null}

                  <SignInButton className="w-full justify-center" />

                  <p className="text-sm leading-6 text-zinc-500">
                    {LOGIN_COPY.consent}
                  </p>

                  <div className="rounded-xl border border-white/8 bg-white/[0.02] px-4 py-4">
                    <p className="text-xs font-medium uppercase tracking-[0.14em] text-zinc-500">
                      Accès
                    </p>
                    <p className="mt-2 text-sm leading-6 text-zinc-400">
                      Connexion réservée aux comptes approuvés, avec session
                      persistée pour retrouver l’espace privé sans friction.
                    </p>
                  </div>

                  {session?.user ? (
                    <div className="rounded-xl border border-white/8 bg-white/[0.02] px-4 py-3 text-sm leading-6 text-zinc-400">
                      {LOGIN_COPY.currentSession}{' '}
                      <span className="font-medium text-white">
                        {session.user.email ??
                          session.user.name ??
                          LOGIN_COPY.signedInFallback}
                      </span>
                      .
                    </div>
                  ) : null}
                </div>
              </div>
            </section>

            <section className="overflow-hidden rounded-[24px] border border-white/8 bg-[#0f1318] shadow-[0_28px_70px_rgba(0,0,0,0.28)]">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/8 px-6 py-6">
                <div>
                  <p className="text-xs font-medium uppercase tracking-[0.14em] text-zinc-500">
                    Synthèse patrimoniale
                  </p>
                  <p className="mt-3 text-3xl font-semibold tracking-tight text-white [font-variant-numeric:tabular-nums]">
                    1,84 M€
                  </p>
                </div>
                <span className="inline-flex items-center gap-2 rounded-full bg-[#2fe0a0]/10 px-3 py-1 text-xs font-medium text-[#67f2bf]">
                  +2,4 % sur 30 j
                  <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
                </span>
              </div>

              <div className="grid gap-0 divide-y divide-white/8">
                {portfolioSlices.map(({ icon: Icon, label, metric, value }) => (
                  <div
                    key={label}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-6 py-4 transition-colors hover:bg-white/[0.02]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/[0.04] text-zinc-100">
                        <Icon aria-hidden="true" className="h-4.5 w-4.5" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-white">
                          {label}
                        </p>
                        <p className="truncate text-sm text-zinc-500">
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
            </section>
          </div>

          <div className="mt-8 grid gap-3 lg:mt-10 lg:max-w-3xl lg:grid-cols-3">
            {oversightSignals.map(({ detail, title }) => (
              <article
                key={title}
                className="rounded-2xl border border-white/8 bg-white/[0.02] px-4 py-4 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-white/12 hover:bg-white/[0.035]"
              >
                <div className="flex items-center gap-3">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-[#2fe0a0]" />
                  <p className="text-sm font-medium text-white">{title}</p>
                </div>
                <p className="mt-3 text-sm leading-6 text-zinc-500">{detail}</p>
              </article>
            ))}
          </div>
        </section>

        <section
          aria-labelledby="login-panel-title"
          className="order-1 hidden items-center justify-center lg:order-2 lg:flex"
        >
          <div className="w-full rounded-[24px] border border-white/8 bg-[#11161c] px-8 py-8 shadow-[0_28px_70px_rgba(0,0,0,0.3)] sm:px-10 sm:py-10">
            <div className="space-y-7">
              <div className="space-y-3">
                <p className="text-sm font-medium uppercase tracking-[0.14em] text-zinc-500">
                  Authentification
                </p>
                <h1
                  id="login-panel-title"
                  className="text-balance text-3xl font-semibold tracking-tight text-white"
                >
                  {LOGIN_COPY.heading}
                </h1>
                <p className="text-base leading-7 text-zinc-400">
                  {LOGIN_COPY.helper}
                </p>
              </div>

              <div className="h-px bg-gradient-to-r from-[#2fe0a0]/90 via-[#2fe0a0]/20 to-transparent" />

              {showAccessDenied ? (
                <div
                  role="alert"
                  className="rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm leading-6 text-red-200"
                >
                  {LOGIN_COPY.accessDenied}
                </div>
              ) : null}

              <SignInButton className="w-full justify-center" />

              <p className="text-sm leading-6 text-zinc-500">
                {LOGIN_COPY.consent}
              </p>

              <div className="rounded-xl border border-white/8 bg-white/[0.02] px-4 py-4">
                <p className="text-xs font-medium uppercase tracking-[0.14em] text-zinc-500">
                  Accès
                </p>
                <p className="mt-2 text-sm leading-6 text-zinc-400">
                  Connexion réservée aux comptes approuvés, avec session
                  persistée pour retrouver l’espace privé sans friction.
                </p>
              </div>

              {session?.user ? (
                <div className="rounded-xl border border-white/8 bg-white/[0.02] px-4 py-3 text-sm leading-6 text-zinc-400">
                  {LOGIN_COPY.currentSession}{' '}
                  <span className="font-medium text-white">
                    {session.user.email ??
                      session.user.name ??
                      LOGIN_COPY.signedInFallback}
                  </span>
                  .
                </div>
              ) : null}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
