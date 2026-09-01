import { CircleCheck, CircleX, ShieldCheck, Sparkles } from 'lucide-react';
import { AnalyticsActionLink } from '@/components/analytics/analytics-action';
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
  getBillingPlanFeatures,
} from '@/lib/billing/billing-plan-copy';
import {
  ANALYTICS_PUBLIC_ACTIONS,
  ANALYTICS_SOURCES,
} from '@/lib/analytics/client';
import { APP_ROUTES } from '@/lib/constants/routes';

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

export const pricingPlans = [
  {
    annualPrice: null,
    annualEquivalentMonthlyPrice: null,
    ctaLabel: 'Commencer gratuitement',
    description: BILLING_PLAN_DESCRIPTIONS[BILLING_PLANS.free],
    priceDetail: 'Sans carte bancaire',
    features: getBillingPlanFeatures(BILLING_PLANS.free),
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
    features: getBillingPlanFeatures(BILLING_PLANS.essential),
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
    features: getBillingPlanFeatures(BILLING_PLANS.pro),
    highlighted: false,
    name: 'Pro',
    price: formatMonthlyPrice(BILLING_PLANS.pro),
    selectedPlan: BILLING_PLANS.pro,
  },
] as const;

/** Preserves public offer prices and tracked annual checkout entry points. */
export function LandingPricingSection() {
  return (
    <section id="tarifs" className="scroll-mt-16 border-b border-border">
      <div className="mx-auto w-full max-w-7xl px-6 py-16 lg:px-10 lg:py-20">
        <div className="max-w-2xl">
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
              className={`flex h-full flex-col rounded-2xl border bg-card px-6 py-6 text-card-foreground ${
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
                {plan.features.map(({ included, label }) => (
                  <li
                    aria-label={`${included ? 'Inclus' : 'Non inclus'} : ${label}`}
                    key={label}
                    className="flex items-start gap-3 text-sm"
                  >
                    {included ? (
                      <CircleCheck
                        aria-hidden="true"
                        className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                      />
                    ) : (
                      <CircleX
                        aria-hidden="true"
                        className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground"
                      />
                    )}
                    <span className="text-foreground">{label}</span>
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
