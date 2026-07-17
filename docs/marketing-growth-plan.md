# Patriviz Marketing Growth Plan

**Last updated:** 2026-07-17

This plan adapts the most relevant ideas from `coreyhaines31/marketingskills` to Patriviz. It is intentionally scoped to channels and product surfaces that fit a serious French wealth dashboard: clear positioning, useful tools, privacy-first trust, SEO, analytics, signup, and onboarding.

## Principles

- Keep the product serious: no aggressive popups, inflated claims, invented social proof, or playful finance copy.
- Treat privacy and control as product value, not as a footer afterthought.
- Prefer useful public tools and educational pages over generic acquisition tactics.
- Keep `/demo` aligned with the authenticated dashboard whenever dashboard sections, KPI cards, charts, allocation views, activity views, or demo entry points change.
- Measure only events that support a decision, and respect the existing analytics consent model.

## Priority 1: Positioning Context

**Status:** Started with `.agents/product-marketing.md`.

Use the context document as the shared source for future marketing, CRO, SEO, copywriting, onboarding, and analytics work. Update it when positioning, target users, pricing, proof points, or major objections change.

Recommended follow-up:

- Add validated customer language from support emails, interviews, analytics search terms, or founder notes.
- Replace assumptions about personas and objections with observed evidence.
- Add proof points only when they are real and approved for public use.

## Priority 2: CRO Review of Public Entry Points

Review these pages first:

| Surface           | Why it matters                 | What to evaluate                                                         |
| ----------------- | ------------------------------ | ------------------------------------------------------------------------ |
| `/`               | Main public conversion surface | Hero clarity, CTA hierarchy, pricing objections, trust placement         |
| `/demo`           | Product proof before signup    | Whether the demo makes the next step obvious and shows enough real value |
| `/outils`         | Engineering-as-marketing hub   | Whether calculators naturally lead to Patriviz signup or demo            |
| SEO landing pages | Search acquisition             | Whether each page answers one intent and links to the right next step    |
| `/login`          | Signup/entry friction          | Whether expectations, legal copy, and redirect context are clear         |

High-value hypotheses:

- Test a primary CTA that names the outcome, such as "Créer mon tableau de bord patrimoine".
- Place the no-bank-connection trust message close to the first signup CTA.
- Add an objection-handling section near pricing: Excel, manual effort, data reliability, no automatic sync.
- Strengthen `/demo` as a bridge from public curiosity to activation with a clearer "what you can do after signup" path.

## Priority 3: Free Tools

Patriviz already has a strong foundation with `/outils` and public calculators. Continue with tools that solve a real pre-signup problem and naturally lead back to the dashboard.

Candidate tools:

| Tool idea                              | Search/user intent                                    | Product path                                   | Notes                                                |
| -------------------------------------- | ----------------------------------------------------- | ---------------------------------------------- | ---------------------------------------------------- |
| Fiscalité plus-value CTO calculator    | "calcul plus-value CTO", "flat tax plus-value bourse" | Capital gains tracking and account tax history | Needs careful disclaimers and tax-rule freshness     |
| Assurance-vie withdrawal tax simulator | "fiscalité rachat assurance-vie"                      | Assurance-vie tracking                         | Higher legal/fiscal risk; only after tax copy review |
| Excel vs Patriviz diagnostic           | "alternative Excel suivi patrimoine"                  | Signup or demo                                 | Low technical risk, good for positioning             |
| Portfolio update checklist generator   | "suivi patrimoine manuel"                             | Onboarding and manual tracking                 | Could be ungated and useful without account          |
| Modified Dietz vs TRI vs TWR chooser   | Calculator hub intent                                 | Existing calculators                           | Low risk, complements current `/outils`              |

Evaluation scorecard before building:

| Factor               | Target                                                     |
| -------------------- | ---------------------------------------------------------- |
| Audience match       | French investors managing several envelopes                |
| Natural product path | Clear route to dashboard, demo, or relevant guide          |
| Maintenance burden   | Low unless tax rules are involved                          |
| Trust impact         | Must increase confidence, not create financial advice risk |
| Measurement          | Tool started, result available, CTA clicked, signup path   |

## Priority 4: Analytics Plan

The existing analytics layer already defines events for public pages, SEO pages, calculators, signup, onboarding, imports, account creation, and public actions. The next step is documenting funnels and ensuring event properties are sufficient.

Recommended funnels:

| Funnel            | Events                                                                                                                     |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Landing to signup | `public_page_viewed` -> `public_action_clicked` -> `signup_started` -> `signup_completed`                                  |
| SEO to product    | `seo_page_viewed` -> `public_action_clicked` -> `demo_started` or `signup_started`                                         |
| Tool to signup    | `public_page_viewed` -> `public_calculator_used` -> `public_action_clicked` -> `signup_started`                            |
| Activation        | `signup_completed` -> `onboarding_started` -> `onboarding_step_completed` -> `portfolio_created` -> `onboarding_completed` |

Questions analytics should answer:

- Which public pages drive qualified signups?
- Do calculator users create accounts at a higher rate than generic landing visitors?
- Does `/demo` increase signup completion or only browsing?
- Where do users stall before the first useful dashboard state?
- Which onboarding path leads fastest to a valued account?

Do not add analytics properties that expose portfolio values, holdings, personal financial details, email addresses, names, or other sensitive data.

## Priority 5: Signup and Onboarding

Patriviz's activation should be defined by the first useful dashboard state, not only account creation.

Recommended activation definition:

> A user has created at least one portfolio account, added at least one followed line or balance, and added at least one valuation that feeds the dashboard.

Existing onboarding already points users toward these steps. Future improvements should focus on reducing time to that state.

Ideas to test:

- A single guided setup path for the first account: account type -> first line/balance -> first valuation.
- A "start with current values only" path for users who do not want to rebuild history yet.
- Example data or demo import for users who want to understand the dashboard before entering real data.
- Recovery prompts for users who create an account but never add a valuation.
- A post-signup landing route that respects the source: calculator, demo, SEO page, or pricing CTA.

## Priority 6: SEO and Agent-Readable Content

Existing SEO pages already cover strong clusters: general wealth tracking, manual tracking, no bank connection, Excel alternative, dashboard, PEA, CTO, assurance-vie, CSV import, plus-values, and calculators.

Recommended improvements:

- Keep FAQ blocks specific and answer-first.
- Add comparison tables where users evaluate alternatives: Excel, aggregators, bank dashboards, Patriviz.
- Add "last updated" display on fiscal or methodology-heavy pages where freshness matters.
- Consider `/llms.txt` once the core positioning and page set are stable.
- Consider a simple `/pricing.md` or `/pricing.txt` only if pricing should become explicitly machine-readable.
- Treat OKF as an experiment, not a dependency. It may be useful later for a structured public knowledge bundle, but it is not required for current SEO.

## Not Recommended Now

- Cold outbound sequences.
- SMS marketing.
- Aggressive popups or exit-intent overlays.
- Invented testimonials, fake usage metrics, or unverified social proof.
- Paid acquisition before the signup and activation funnel is clearly measured.
- Broad directory submissions unless they are highly relevant to French finance, privacy, or personal investing software.

## Maintenance

Review this document when:

- Pricing, quotas, or packaging changes.
- New public tools are added.
- Analytics consent meaning changes.
- `/demo` or core dashboard sections change.
- A new audience or positioning angle becomes important.
