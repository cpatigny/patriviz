import type { Metadata } from 'next';
import {
  ArrowRight,
  ChartNoAxesCombined,
  CircleCheck,
  FileText,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
  WalletCards,
} from 'lucide-react';

import { PublicHeaderServer } from '@/components/app/public-header-server';
import { AnalyticsActionLink } from '@/components/analytics/analytics-action';
import { AnalyticsPageView } from '@/components/analytics/analytics-page-view';
import { SignInLinkButton } from '@/components/auth/sign-in-link-button';
import { JsonLdScript } from '@/components/seo/json-ld-script';
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import {
  BILLING_INTERVALS,
  BILLING_PLAN_ANNUAL_PRICES,
  BILLING_PLAN_MONTHLY_PRICES,
  BILLING_PLANS,
  formatBillingPrice,
  type BillingInterval,
  type PaidBillingPlan,
} from '@/lib/billing/billing-plans';
import {
  BILLING_PLAN_DESCRIPTIONS,
  getBillingPlanFeatureList,
} from '@/lib/billing/billing-plan-copy';
import {
  ANALYTICS_PUBLIC_ACTIONS,
  ANALYTICS_SOURCES,
} from '@/lib/analytics/client';
import { APP_ROUTES } from '@/lib/constants/routes';

const HOME_DESCRIPTION =
  'Suivez PEA, assurance-vie, CTO, crypto et autres comptes dans un tableau de bord clair, sans connecter vos comptes financiers.';

export const metadata: Metadata = {
  title: 'Suivi de patrimoine manuel sans connexion bancaire',
  description: HOME_DESCRIPTION,
  alternates: {
    canonical: APP_ROUTES.home,
  },
  openGraph: {
    title: 'Suivi de patrimoine manuel sans connexion bancaire | Patriviz',
    description: HOME_DESCRIPTION,
    url: APP_ROUTES.home,
    siteName: 'Patriviz',
    locale: 'fr_FR',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Suivi de patrimoine manuel sans connexion bancaire | Patriviz',
    description: HOME_DESCRIPTION,
  },
};

const productPillars = [
  {
    description:
      'Ajoutez vos comptes, placements et valorisations renseignées, puis retrouvez une vue consolidée sans connecter vos comptes financiers.',
    icon: WalletCards,
    title: 'Vos données réunies proprement',
  },
  {
    description:
      'Patriviz transforme vos saisies en répartition, performance, historique et chiffres clés pour suivre vos décisions.',
    icon: ChartNoAxesCombined,
    title: 'Les calculs faits pour vous',
  },
  {
    description:
      'Gardez la main sur ce que vous renseignez, sans connexion bancaire, récupération automatique ni accès externe à vos comptes.',
    icon: ShieldCheck,
    title: 'Un suivi que vous contrôlez',
  },
] as const;

const previewAccounts = [
  {
    label: 'Assurance-vie',
    value: '699 k€',
    widthClassName: 'w-[72%]',
  },
  {
    label: 'CTO',
    value: '534 k€',
    widthClassName: 'w-[54%]',
  },
  {
    label: 'PEA',
    value: '442 k€',
    widthClassName: 'w-[46%]',
  },
  {
    label: 'Crypto',
    value: '165 k€',
    widthClassName: 'w-[18%]',
  },
] as const;

const previewMetrics = [
  { label: 'Valeur totale', value: '1,84 M€' },
  { label: 'Plus-value latente', value: '+186 k€' },
  { label: 'Liquidités', value: '74 k€' },
] as const;

const workflowSteps = [
  'Créez vos enveloppes: PEA, CTO, assurance-vie, épargne salariale ou crypto.',
  'Ajoutez vos supports, mouvements, valorisations et données fiscales utiles.',
  'Relisez valeur totale, répartition, performance, plus-values et fiscalité estimée.',
] as const;

const realFeatureItems = [
  {
    description:
      'Créez vos enveloppes et classez PEA, CTO, assurance-vie, crypto ou autres comptes suivis manuellement.',
    icon: WalletCards,
    title: 'Comptes patrimoniaux',
  },
  {
    description:
      'Ajoutez les supports détenus, les mouvements et les valorisations que vous voulez historiser.',
    icon: FileText,
    title: 'Supports, opérations et valorisations',
  },
  {
    description:
      'Relisez valeur totale, répartition, évolution, performance, plus-values et fiscalité estimée selon les données renseignées.',
    icon: ChartNoAxesCombined,
    title: 'Tableau de bord et fiscalité estimée',
  },
] as const;

const trustHighlights = [
  'Pas d’identifiants bancaires demandés',
  'Pas de synchronisation automatique',
  'Données ajoutées, corrigées et supprimées par vous',
  'Export et suppression du compte depuis l’espace utilisateur',
] as const;

const conversionObjections = [
  {
    answer:
      'Patriviz ne demande pas d’identifiants bancaires, courtier ou assurance-vie. Vous choisissez les données à saisir ou importer.',
    objection: 'Je ne veux pas connecter mes comptes financiers.',
  },
  {
    answer:
      'Excel reste possible, mais Patriviz structure les comptes, supports, opérations, valorisations et calculs pour éviter un suivi dispersé.',
    objection: 'J’ai déjà un fichier Excel.',
  },
  {
    answer:
      'Commencez par un premier compte et sa valeur actuelle. Vous pourrez enrichir l’historique et utiliser les imports CSV plus tard.',
    objection: 'Je n’ai pas envie de tout ressaisir.',
  },
] as const;

const formatMonthlyPrice = (plan: keyof typeof BILLING_PLAN_MONTHLY_PRICES) =>
  `${formatBillingPrice(BILLING_PLAN_MONTHLY_PRICES[plan])} €`;

const formatAnnualEquivalentMonthlyPrice = (plan: PaidBillingPlan) =>
  `${formatBillingPrice(BILLING_PLAN_ANNUAL_PRICES[plan] / 12)} € / mois`;

const getPricingCtaHref = (
  plan?: PaidBillingPlan,
  interval: BillingInterval = BILLING_INTERVALS.annual,
) => {
  if (!plan) {
    return APP_ROUTES.login;
  }

  const loginUrl = new URL(APP_ROUTES.login, 'https://patriviz.local');
  loginUrl.searchParams.set('next', APP_ROUTES.checkoutPlan);
  loginUrl.searchParams.set('interval', interval);
  loginUrl.searchParams.set('plan', plan);

  return `${loginUrl.pathname}${loginUrl.search}`;
};

const pricingPlans = [
  {
    annualPrice: null,
    annualEquivalentMonthlyPrice: null,
    ctaLabel: 'Commencer gratuitement',
    description: BILLING_PLAN_DESCRIPTIONS[BILLING_PLANS.free],
    priceDetail: 'Sans carte bancaire',
    features: getBillingPlanFeatureList(BILLING_PLANS.free),
    highlighted: false,
    name: 'Gratuit',
    price: formatMonthlyPrice(BILLING_PLANS.free),
    selectedPlan: null,
  },
  {
    annualPrice: `${BILLING_PLAN_ANNUAL_PRICES[BILLING_PLANS.essential]} €`,
    annualEquivalentMonthlyPrice: formatAnnualEquivalentMonthlyPrice(
      BILLING_PLANS.essential,
    ),
    ctaLabel: 'Choisir Essentiel',
    description: BILLING_PLAN_DESCRIPTIONS[BILLING_PLANS.essential],
    priceDetail: null,
    features: getBillingPlanFeatureList(BILLING_PLANS.essential),
    highlighted: true,
    name: 'Essentiel',
    price: formatMonthlyPrice(BILLING_PLANS.essential),
    selectedPlan: BILLING_PLANS.essential,
  },
  {
    annualPrice: `${BILLING_PLAN_ANNUAL_PRICES[BILLING_PLANS.pro]} €`,
    annualEquivalentMonthlyPrice: formatAnnualEquivalentMonthlyPrice(
      BILLING_PLANS.pro,
    ),
    ctaLabel: 'Choisir Pro',
    description: BILLING_PLAN_DESCRIPTIONS[BILLING_PLANS.pro],
    priceDetail: null,
    features: getBillingPlanFeatureList(BILLING_PLANS.pro),
    highlighted: false,
    name: 'Pro',
    price: formatMonthlyPrice(BILLING_PLANS.pro),
    selectedPlan: BILLING_PLANS.pro,
  },
] as const;

const useCaseLinks = [
  {
    description:
      'Centraliser comptes, placements et valorisations dans une vue consolidée.',
    href: APP_ROUTES.wealthTracking,
    label: 'Vue d’ensemble',
    title: 'Suivi de patrimoine',
  },
  {
    description:
      'Saisir et importer vos données sans récupération automatique.',
    href: APP_ROUTES.manualWealthTracking,
    label: 'Méthode',
    title: 'Suivi de patrimoine manuel',
  },
  {
    description: 'Comprendre le choix d’un suivi sans connexion bancaire.',
    href: APP_ROUTES.noBankConnectionWealthTracking,
    label: 'Confidentialité',
    title: 'Sans connexion bancaire',
  },
  {
    description: 'Comparer Patriviz à un tableur pour un suivi plus structuré.',
    href: APP_ROUTES.excelAlternativeWealthTracking,
    label: 'Organisation',
    title: 'Alternative à Excel',
  },
  {
    description:
      'Lire actions, ETF, PEA, CTO, opérations et performance ensemble.',
    href: APP_ROUTES.stockPortfolioTracking,
    label: 'Portefeuille',
    title: 'Suivi portefeuille bourse',
  },
] as const;

/**
 * Public landing page for Patriviz acquisition and Google sign-in.
 */
export default async function HomePage() {
  return (
    <>
      <AnalyticsPageView
        event="landing_viewed"
        pathname={APP_ROUTES.home}
        source="landing"
      />
      <PublicHeaderServer showLandingLinks />
      <main className="min-h-screen overflow-x-hidden bg-background text-white">
        <JsonLdScript data={buildHomeJsonLd()} />
        <HeroSection />
        <ProductPillarsSection />
        <RealFeaturesSection />
        <UseCasesSection />
        <WorkflowSection />
        <PricingSection />
        <ObjectionSection />
        <OfferSection />
      </main>
    </>
  );
}

function buildHomeJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        name: 'Patriviz',
        url: 'https://patriviz.com',
        contactPoint: {
          '@type': 'ContactPoint',
          contactType: 'customer support',
          url: 'https://patriviz.com/support',
        },
      },
      {
        '@type': 'WebSite',
        description: HOME_DESCRIPTION,
        inLanguage: 'fr-FR',
        name: 'Patriviz',
        url: 'https://patriviz.com',
      },
      {
        '@type': 'SoftwareApplication',
        applicationCategory: 'FinanceApplication',
        description: HOME_DESCRIPTION,
        name: 'Patriviz',
        offers: pricingPlans.map((plan) => ({
          '@type': 'Offer',
          name: plan.name,
          price: plan.selectedPlan
            ? BILLING_PLAN_MONTHLY_PRICES[plan.selectedPlan]
            : BILLING_PLAN_MONTHLY_PRICES[BILLING_PLANS.free],
          priceCurrency: 'EUR',
        })),
        operatingSystem: 'Web',
        url: 'https://patriviz.com',
      },
    ],
  };
}

function HeroSection() {
  return (
    <section
      aria-labelledby="landing-title"
      className="min-h-[calc(100svh-5rem)] overflow-hidden border-b border-border bg-background"
    >
      <div className="mx-auto flex min-h-[calc(100svh-5rem)] w-full max-w-7xl flex-col px-6 pt-4 pb-6 lg:px-10">
        <div className="grid flex-1 items-center gap-10 pt-4 pb-8 sm:pt-8 lg:py-14 min-[75rem]:grid-cols-[minmax(0,33rem)_minmax(0,1fr)] min-[75rem]:gap-12">
          <div className="max-w-3xl min-[75rem]:max-w-none">
            <div className="inline-flex max-w-full items-center rounded-full border border-app-divider-accent-soft bg-app-accent-muted px-3 py-1.5 text-sm font-medium text-accent">
              Suivi patrimonial manuel
            </div>
            <h1
              id="landing-title"
              className="mt-6 text-balance text-4xl font-semibold leading-[1.02] tracking-tight text-white sm:text-6xl lg:text-7xl"
            >
              Votre patrimoine, enfin lisible.
            </h1>
            <p className="mt-5 text-pretty text-xl font-medium leading-8 text-white sm:text-3xl sm:leading-9">
              Suivez PEA, assurance-vie, CTO, crypto et autres enveloppes sans
              connexion bancaire.
            </p>
            <p className="mt-4 text-pretty text-lg leading-8 text-zinc-300">
              Comptes, supports, mouvements et valorisations réunis dans une vue
              claire.
            </p>

            <div className="mt-8 flex max-w-md flex-col gap-3 sm:flex-row sm:items-center">
              <SignInLinkButton
                className="sm:min-w-[16rem]"
                label="Créer mon tableau de bord"
              />
              <AnalyticsActionLink
                action={ANALYTICS_PUBLIC_ACTIONS.ctaClicked}
                destinationPathname={APP_ROUTES.demo}
                href={APP_ROUTES.demo}
                pathname={APP_ROUTES.home}
                source={ANALYTICS_SOURCES.landing}
                className="group inline-flex min-h-12 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-border bg-background/70 px-5 text-sm font-semibold text-white transition-colors hover:border-app-border-hover hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20 dark:border-app-divider-accent-soft dark:bg-app-accent-muted/45 dark:text-app-accent-soft dark:hover:border-accent/60 dark:hover:bg-accent/14"
              >
                Essayer la démo
                <ArrowRight
                  aria-hidden="true"
                  className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                />
              </AnalyticsActionLink>
            </div>

            <p className="mt-4 max-w-xl text-sm leading-6 text-zinc-400">
              Connexion Google, aucune carte bancaire, aucun identifiant
              bancaire ou courtier à fournir.
            </p>
          </div>

          <MobileHeroPreview />
          <DashboardPreviewScene />
        </div>
      </div>
    </section>
  );
}

function DashboardPreviewScene() {
  return (
    <div
      aria-hidden="true"
      className="landing-preview-halo pointer-events-none hidden min-w-0 min-[75rem]:block"
    >
      <div className="ml-auto w-full max-w-[35rem] rounded-[1.5rem] border border-white/10 bg-card p-4 shadow-2xl shadow-black/35">
        <div className="flex items-center justify-between border-b border-border pb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">
              Patriviz
            </p>
            <p className="mt-2 text-xl font-semibold text-white">
              Tableau de bord
            </p>
          </div>
          <span className="rounded-full border border-app-divider-accent-soft bg-app-accent-muted px-3 py-1 text-xs font-medium text-accent">
            +44 k€ cette année
          </span>
        </div>

        <PreviewMetricCards />

        <div className="grid gap-3 min-[75rem]:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
          <div className="rounded-2xl border border-border bg-background/55 p-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-white">
                Évolution du patrimoine
              </p>
              <p className="font-mono text-xs text-muted-foreground">12 mois</p>
            </div>
            <PortfolioLineScene />
          </div>

          <div className="rounded-2xl border border-border bg-background/55 p-4">
            <p className="text-sm font-medium text-white">Répartition</p>
            <PreviewAllocationRows />
          </div>
        </div>
      </div>
    </div>
  );
}

function MobileHeroPreview() {
  return (
    <div
      aria-hidden="true"
      className="landing-preview-halo mt-8 rounded-[1.5rem] border border-white/10 bg-card p-4 sm:p-5 min-[75rem]:hidden"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
            Aperçu
          </p>
          <p className="mt-1 text-xs text-muted-foreground">Tableau de bord</p>
        </div>
        <span className="rounded-full border border-app-divider-accent-soft bg-app-accent-muted px-3 py-1 text-xs font-medium text-accent">
          +186 k€ latent
        </span>
      </div>

      <PreviewMetricCards compact />

      <div className="mt-4 grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(16rem,0.9fr)]">
        <div className="rounded-2xl border border-border bg-background/55 p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-medium text-white">
              Évolution du patrimoine
            </p>
            <p className="font-mono text-xs text-muted-foreground">12 mois</p>
          </div>
          <PortfolioLineScene compact />
        </div>

        <div className="rounded-2xl border border-border bg-background/55 p-4">
          <p className="text-sm font-medium text-white">Répartition</p>
          <PreviewAllocationRows compact />
        </div>
      </div>
    </div>
  );
}

function PreviewMetricCards({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={
        compact
          ? 'mt-5 grid grid-cols-2 gap-3 min-[31.25rem]:grid-cols-3'
          : 'grid gap-4 py-5 sm:grid-cols-3'
      }
    >
      {previewMetrics.map((metric) => (
        <div
          key={metric.label}
          className={
            compact
              ? `${metric.label === 'Liquidités' ? 'hidden min-[31.25rem]:block' : ''} min-w-0 rounded-2xl border border-border bg-background/55 px-3 py-3`
              : 'rounded-2xl border border-border bg-background/55 px-4 py-4'
          }
        >
          <p className="text-xs text-muted-foreground">{metric.label}</p>
          <p
            className={
              compact
                ? 'mt-2 font-mono text-lg font-semibold tabular-nums text-white'
                : 'mt-2 font-mono text-lg font-semibold tabular-nums text-white'
            }
          >
            {metric.value}
          </p>
        </div>
      ))}
    </div>
  );
}

function PortfolioLineScene({ compact = false }: { compact?: boolean }) {
  const gridLines = compact ? [24, 60, 96] : [36, 75, 114];
  const chartPoints = compact
    ? [
        [4, 106, 3],
        [56, 84, 4],
        [108, 64, 5],
        [160, 68, 5],
        [212, 44, 5],
        [264, 18, 6],
        [316, 12, 7],
      ]
    : [
        [0, 132, 3],
        [52, 110, 4],
        [104, 92, 5],
        [156, 96, 5],
        [208, 70, 5],
        [260, 38, 6],
        [320, 26, 7],
      ];
  const polylinePoints = chartPoints.map(([cx, cy]) => `${cx},${cy}`).join(' ');

  return (
    <svg
      aria-hidden="true"
      className={`${compact ? 'mt-4 h-36 sm:h-40' : 'mt-5 h-32'} w-full overflow-visible`}
      viewBox={compact ? '0 0 320 120' : '0 0 320 150'}
    >
      {gridLines.map((y) => (
        <line key={y} x1="0" x2="320" y1={y} y2={y} className="stroke-border" />
      ))}
      <polyline
        fill="none"
        points={polylinePoints}
        className="stroke-accent"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="4"
      />
      {chartPoints.map(([cx, cy, r]) => (
        <circle
          key={`${cx}-${cy}`}
          cx={cx}
          cy={cy}
          r={r}
          className="fill-accent stroke-background"
          strokeWidth="3"
        />
      ))}
    </svg>
  );
}

function PreviewAllocationRows({ compact = false }: { compact?: boolean }) {
  return (
    <div className={compact ? 'mt-5 space-y-3' : 'mt-5 space-y-4'}>
      {previewAccounts.map((account) => (
        <div key={account.label} className="space-y-2">
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="text-zinc-300">{account.label}</span>
            <span className="font-mono tabular-nums text-white">
              {account.value}
            </span>
          </div>
          <div className="h-2 rounded-full bg-white/8">
            <div
              className={`${account.widthClassName} h-full rounded-full bg-accent`}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

function ProductPillarsSection() {
  return (
    <section className="border-b border-border">
      <div className="mx-auto w-full max-w-7xl px-6 py-16 lg:px-10 lg:py-20">
        <div id="fonctionnalites" className="scroll-mt-16 max-w-2xl">
          <CardLabel>Pourquoi Patriviz</CardLabel>
          <h2 className="mt-3 text-balance text-2xl font-semibold tracking-tight text-white sm:text-4xl">
            Transformez vos données patrimoniales en suivi clair, exploitable et
            facile à relire.
          </h2>
        </div>

        <div className="mt-8 grid gap-4 lg:grid-cols-3">
          {productPillars.map(({ description, icon: Icon, title }) => (
            <Card key={title} className="px-6 py-6">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-app-fill-strong text-zinc-100">
                <Icon aria-hidden="true" className="h-4.5 w-4.5" />
              </span>
              <CardTitle className="mt-5" size="lg">
                {title}
              </CardTitle>
              <CardDescription className="mt-3">{description}</CardDescription>
            </Card>
          ))}
        </div>

        <div className="mt-8 flex flex-col gap-5 rounded-[1rem] border border-app-divider-accent-soft bg-app-accent-muted/30 px-5 py-5 sm:flex-row sm:items-center sm:justify-between lg:px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">
              Démonstration
            </p>
            <p className="mt-2 text-lg font-semibold tracking-tight text-white">
              Explorez le tableau de bord avec des données fictives.
            </p>
            <p className="mt-2 text-sm leading-6 text-zinc-400">
              Parcourez les indicateurs, graphiques et comptes sans créer
              d’espace personnel.
            </p>
          </div>
          <AnalyticsActionLink
            action={ANALYTICS_PUBLIC_ACTIONS.ctaClicked}
            destinationPathname={APP_ROUTES.demo}
            href={APP_ROUTES.demo}
            pathname={APP_ROUTES.home}
            source={ANALYTICS_SOURCES.landing}
            className="group inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-app-divider-accent-soft bg-app-accent-muted px-4 text-sm font-semibold text-accent transition-colors hover:border-accent/60 hover:bg-accent/15 hover:text-app-accent-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20 sm:shrink-0"
          >
            Voir la démo
            <ArrowRight
              aria-hidden="true"
              className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
            />
          </AnalyticsActionLink>
        </div>
      </div>
    </section>
  );
}

function RealFeaturesSection() {
  return (
    <section className="border-b border-border">
      <div className="mx-auto w-full max-w-7xl px-6 py-16 lg:px-10 lg:py-20">
        <div className="max-w-2xl">
          <CardLabel>Ce que Patriviz couvre</CardLabel>
          <h2 className="mt-3 text-balance text-2xl font-semibold tracking-tight text-white sm:text-4xl">
            Des fonctionnalités concrètes pour remplacer un suivi dispersé.
          </h2>
          <p className="mt-4 max-w-xl text-base leading-7 text-zinc-400">
            La landing montre uniquement les briques réellement présentes dans
            le produit: comptes, supports, opérations, valorisations,
            allocation, performance et fiscalité estimée.
          </p>
        </div>

        <div className="mt-8 grid gap-4 lg:grid-cols-3">
          {realFeatureItems.map(({ description, icon: Icon, title }) => (
            <Card key={title} className="px-6 py-6">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-app-fill-strong text-zinc-100">
                <Icon aria-hidden="true" className="h-4.5 w-4.5" />
              </span>
              <CardTitle className="mt-5" size="lg">
                {title}
              </CardTitle>
              <CardDescription className="mt-3">{description}</CardDescription>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}

function UseCasesSection() {
  return (
    <section className="border-b border-border">
      <div className="mx-auto w-full max-w-7xl px-6 py-16 lg:px-10 lg:py-20">
        <div id="usages" className="scroll-mt-16 max-w-2xl">
          <CardLabel>Usages</CardLabel>
          <h2 className="mt-3 text-balance text-2xl font-semibold tracking-tight text-white sm:text-4xl">
            Explorez les principaux usages de Patriviz
          </h2>
          <p className="mt-4 max-w-xl text-base leading-7 text-zinc-400">
            Découvrez comment Patriviz vous aide à suivre votre patrimoine
            manuellement, sans connexion bancaire, avec une approche plus
            structurée qu’un tableur.
          </p>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {useCaseLinks.map(({ description, href, label, title }) => (
            <AnalyticsActionLink
              action={ANALYTICS_PUBLIC_ACTIONS.ctaClicked}
              destinationPathname={href}
              key={href}
              href={href}
              pathname={APP_ROUTES.home}
              source={ANALYTICS_SOURCES.landing}
              className="group rounded-[1.5rem] border border-border bg-card px-6 py-6 transition-colors hover:border-accent/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20"
            >
              <CardLabel>{label}</CardLabel>
              <CardTitle className="mt-3" size="lg">
                {title}
              </CardTitle>
              <CardDescription className="mt-3 max-w-sm">
                {description}
              </CardDescription>
              <span className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-zinc-200 transition-colors group-hover:text-white">
                Lire la page
                <ArrowRight
                  aria-hidden="true"
                  className="h-4 w-4 transition-transform duration-200 ease-out group-hover:translate-x-0.5"
                />
              </span>
            </AnalyticsActionLink>
          ))}
        </div>
      </div>
    </section>
  );
}

function WorkflowSection() {
  return (
    <section className="border-b border-border">
      <div className="mx-auto grid w-full max-w-7xl gap-8 px-6 py-16 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1fr)] lg:px-10 lg:py-20">
        <div>
          <CardLabel>Du suivi brut à la lecture utile</CardLabel>
          <h2 className="mt-3 text-balance text-2xl font-semibold tracking-tight text-white sm:text-4xl">
            Un parcours pensé pour vos mises à jour régulières.
          </h2>
          <p className="mt-4 max-w-xl text-base leading-7 text-zinc-400">
            Ajoutez seulement ce qui est utile à votre suivi, corrigez vos
            données quand nécessaire, puis gardez une lecture stable dans le
            temps.
          </p>
        </div>
        <div className="grid gap-3">
          {workflowSteps.map((step, index) => (
            <div
              key={step}
              className="flex items-start gap-4 rounded-2xl border border-border bg-card px-5 py-5"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-app-accent-muted font-mono text-sm font-semibold text-accent">
                {index + 1}
              </span>
              <p className="pt-1 text-base leading-7 text-zinc-200">{step}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function PricingSection() {
  return (
    <section id="tarifs" className="scroll-mt-16 border-b border-border">
      <div className="mx-auto w-full max-w-7xl px-6 py-16 lg:px-10 lg:py-20">
        <div className="max-w-2xl">
          <CardLabel>Tarifs</CardLabel>
          <h2 className="mt-3 text-balance text-2xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Testez gratuitement, puis choisissez selon le volume de votre suivi.
          </h2>
          <p className="mt-4 max-w-xl text-base leading-7 text-muted-foreground">
            Le plan gratuit suffit pour vérifier l’expérience avec un premier
            compte. Les plans payants débloquent plus d’enveloppes, d’historique
            et d’imports CSV.
          </p>
        </div>

        <div className="mt-8 grid gap-4 lg:grid-cols-3">
          {pricingPlans.map((plan) => (
            <article
              key={plan.name}
              className={`flex h-full flex-col rounded-[1.5rem] border bg-card px-6 py-6 text-card-foreground ${
                plan.highlighted
                  ? 'border-app-divider-accent-strong shadow-lg shadow-emerald-950/10 dark:shadow-black/30'
                  : 'border-border'
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <CardLabel>{plan.name}</CardLabel>
                  <p className="mt-4 flex items-baseline gap-2">
                    <span className="text-4xl font-semibold tracking-tight text-foreground">
                      {plan.price}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      / mois
                    </span>
                  </p>
                  {plan.annualPrice ? (
                    <div className="mt-2 space-y-0.5 text-sm text-muted-foreground">
                      <p>ou {plan.annualPrice} / an</p>
                      <p>soit {plan.annualEquivalentMonthlyPrice}</p>
                    </div>
                  ) : plan.priceDetail ? (
                    <p className="mt-2 text-sm text-muted-foreground">
                      {plan.priceDetail}
                    </p>
                  ) : null}
                </div>
                {plan.highlighted ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-app-divider-accent-soft bg-app-accent-muted px-3 py-1 text-xs font-medium text-accent">
                    <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
                    Recommandé
                  </span>
                ) : null}
              </div>

              <p className="mt-4 min-h-[3.5rem] text-sm leading-6 text-muted-foreground">
                {plan.description}
              </p>

              <ul className="mt-5 flex-1 space-y-3">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-3 text-sm">
                    <CircleCheck
                      aria-hidden="true"
                      className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                    />
                    <span className="text-foreground">{feature}</span>
                  </li>
                ))}
              </ul>

              <AnalyticsActionLink
                action={ANALYTICS_PUBLIC_ACTIONS.signupClicked}
                destinationPathname={getPricingCtaHref(
                  plan.selectedPlan ?? undefined,
                )}
                href={getPricingCtaHref(plan.selectedPlan ?? undefined)}
                pathname={APP_ROUTES.home}
                source={ANALYTICS_SOURCES.landing}
                className={`mt-6 inline-flex min-h-11 w-full items-center justify-center rounded-xl border px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 ${
                  plan.highlighted
                    ? 'border-[var(--app-action-primary-border)] bg-[var(--app-action-primary-surface)] text-[var(--app-action-primary-text)] hover:bg-app-action-primary-hover focus-visible:ring-[var(--app-action-primary-ring)]'
                    : 'border-border bg-background text-foreground hover:border-app-border-hover hover:bg-muted focus-visible:ring-ring/30 dark:bg-muted dark:text-zinc-100 dark:hover:bg-app-fill-strong'
                }`}
              >
                {plan.ctaLabel}
              </AnalyticsActionLink>
            </article>
          ))}
        </div>

        <p className="mt-5 flex items-start gap-2 text-sm leading-6 text-muted-foreground">
          <ShieldCheck
            aria-hidden="true"
            className="mt-0.5 h-4 w-4 shrink-0 text-accent"
          />
          <span>
            Paiement sécurisé par Stripe. Annulation possible depuis les
            paramètres. Patriviz n’est pas un service de conseil en
            investissement.
          </span>
        </p>
      </div>
    </section>
  );
}

function ObjectionSection() {
  return (
    <section className="border-b border-border">
      <div className="mx-auto grid w-full max-w-7xl gap-8 px-6 py-16 lg:grid-cols-[minmax(0,0.42fr)_minmax(0,1fr)] lg:px-10 lg:py-20">
        <div>
          <CardLabel>Avant de commencer</CardLabel>
          <h2 className="mt-3 text-balance text-2xl font-semibold tracking-tight text-white sm:text-4xl">
            Les questions normales avant de confier son suivi patrimonial à un
            nouvel outil.
          </h2>
          <p className="mt-4 max-w-xl text-base leading-7 text-zinc-400">
            Patriviz ne promet pas une synchronisation automatique. Le produit
            est conçu pour les personnes qui veulent une vue consolidée tout en
            gardant la main sur les données renseignées.
          </p>
        </div>

        <div className="grid gap-4">
          {conversionObjections.map(({ answer, objection }) => (
            <Card key={objection} className="px-6 py-6">
              <CardLabel>Objection</CardLabel>
              <CardTitle className="mt-3" size="lg">
                {objection}
              </CardTitle>
              <CardDescription className="mt-3" size="lg">
                {answer}
              </CardDescription>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}

function OfferSection() {
  return (
    <section>
      <div className="mx-auto grid w-full max-w-7xl gap-6 px-6 py-16 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.45fr)] lg:px-10 lg:py-20">
        <Card className="px-6 py-6">
          <CardHeader className="space-y-3">
            <CardLabel>Confidentialité</CardLabel>
            <CardTitle size="xl">
              Un suivi volontairement manuel pour limiter les accès sensibles.
            </CardTitle>
            <CardDescription size="lg">
              Vous n’avez pas à confier d’identifiants bancaires, de connexion
              courtier ou d’accès assurance-vie. Les données viennent de vos
              saisies et des fichiers que vous choisissez d’importer.
            </CardDescription>
          </CardHeader>
          <ul className="mt-6 grid gap-3">
            {trustHighlights.map((highlight) => (
              <li key={highlight} className="flex items-start gap-3 text-sm">
                <CircleCheck
                  aria-hidden="true"
                  className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                />
                <span className="text-zinc-300">{highlight}</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card id="connexion" className="scroll-mt-16 px-6 py-6">
          <LockKeyhole aria-hidden="true" className="h-5 w-5 text-accent" />
          <CardTitle className="mt-5" size="lg">
            Connexion sécurisée
          </CardTitle>
          <CardDescription className="mt-3">
            Créez votre espace avec Google, ajoutez un premier compte, puis
            vérifiez concrètement si Patriviz remplace votre suivi actuel.
          </CardDescription>
          <div className="mt-6">
            <SignInLinkButton label="Commencer gratuitement" />
          </div>
        </Card>
      </div>
    </section>
  );
}
