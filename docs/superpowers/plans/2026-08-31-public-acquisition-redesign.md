# Public Acquisition Redesign Implementation Plan

## État d’exécution — 31 août 2026

Les tâches 1–6 sont implémentées ; le ledger et les rapports de `.superpowers/sdd/2026-08-31-public-acquisition-redesign/` conservent leurs preuves et limites. La tâche 7 apporte les corrections de finition ciblées et les tests de parcours publics. Les contrôles CI passent : formatage, encodage, documents légaux, lint, TypeScript, fiscalité, 2 475 tests unitaires, 49 tests d’intégration, build de production, 156 E2E dans une exécution complète finale et audit de production sans vulnérabilité. Les deux échecs du premier passage E2E, liés à l’attente du contrôle de thème dans les nouveaux tests, et leur correction restent documentés dans le rapport de tâche 7.

La validation visuelle interactive finale, notamment celle des calculateurs, reste en attente du rétablissement de l’accès navigateur. Les gates de fidélité existants ne sont pas déclarés fermés. Les cases détaillées ci-dessous ne remplacent pas ce suivi d’exécution et ne constituent pas une validation des contrôles manuels restants.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement the three approved complementary compositions across the landing, intent-specific SEO families and public calculators.

**Architecture:** Preserve server-rendered routes, metadata and product contracts. Split the landing into focused sections, introduce explicit SEO presentation families, and recompose calculator presentation around existing forms and calculation functions. No authenticated portfolio service is used to render marketing previews.

**Tech Stack:** Existing Next.js App Router, React, TypeScript, Tailwind tokens, shared Base UI/shadcn primitives, Recharts, Jest and Playwright.

**Spec:** `docs/superpowers/specs/2026-08-31-public-acquisition-redesign-design.md`.

## Global Constraints

- Réutiliser strictement le logo existant, Manrope et les styles numériques actuels.
- Ne modifier ni calcul financier, ni règle fiscale, ni validation, ni synchronisation, ni persistance.
- Each page supports light/dark, keyboard input and phone/tablet/desktop layouts.
- Preserve URLs, canonical metadata, indexing, visible/structured FAQ parity, internal links, consent and analytics contracts.
- Preserve billing constants, annual/monthly selection, login redirects and existing calculator scenario storage.
- Existing calculators calculate from state; the generated mock's button must not silently replace this behavior. Preserve current result updates and explicitly label example data.
- Approved images: `.impeccable/public-pages-preview/.impeccable/mocks/{landing,pea,calculator}.png`. Read the spec's exclusions before reproducing them. Images are references, not shipping UI assets.
- Do not implement new APIs, provider integrations, dependencies or performance claims.
- Preserve unrelated work and the existing `.worktrees/account-detail-visual-redesign` checkout. Use an isolated worktree for execution; do not assume localhost is serving that worktree.
- Commit task-sized changes only after their checks pass. No push, PR or deployment without a subsequent user request.

## Execution preparation

- [ ] Read the spec, `AGENTS.md`, `PRODUCT.md`, `DESIGN.md`, applicable Next.js local docs and UI skills before editing.
- [ ] Establish the isolated checkout using the worktree skill. Start from `codex/public-acquisition-redesign`, which contains the approved spec, rather than losing that commit by branching again from staging.
- [ ] Read the current scripts and test configuration. Do not manually read or copy real environment files. If a required environment is missing, request the user's configuration.
- [ ] Run the existing public-page and calculator test slice as a baseline. Record pre-existing failures before changing tests.

## Task 1: Landing hero and factual product preview

**Files:** Modify `app/page.tsx`, `app/page.test.tsx`; create `app/_marketing/landing-hero.tsx`, `app/_marketing/landing-product-preview.tsx`, `app/_marketing/landing-preview-data.ts`.

**Interfaces:** `LandingHero(): React.JSX.Element` consumes the existing sign-in and tracked-link components. `LandingProductPreview(): React.JSX.Element` consumes only exported fictitious data from `landing-preview-data.ts`. Neither component accepts real user portfolio data.

- [ ] Add the failing CTA/render test to the existing mocked HomePage suite:

```tsx
render(await HomePage());
expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
  'Votre patrimoine, enfin lisible.',
);
expect(
  screen.getAllByRole('link', { name: 'Commencer gratuitement' })[0],
).toHaveAttribute('href', APP_ROUTES.login);
expect(screen.getByRole('link', { name: 'Essayer la démo' })).toHaveAttribute(
  'href',
  APP_ROUTES.demo,
);
expect(screen.getAllByText(/exemple fictif/i).length).toBeGreaterThan(0);
```

- [ ] Run `npx jest --runInBand --testPathPatterns='app/page.test'` and confirm the intended new CTA assertion fails.
- [ ] Extract hero and preview into the named files, preserving sign-in semantics and event properties. Keep server text with a narrowly scoped client chart only if needed. Replace hardcoded white/zinc text with theme tokens locally.
- [ ] Use a coherent preview dataset: opening 116000, external additions 10000, gain 2400, ending 128400. Label the example period; do not attach a performance percentage to its total wealth increase. Allocation amounts must sum to 128400.
- [ ] Implement desktop split and stacked mobile rendering. The mobile chart must retain readable labels rather than shrink the desktop composition.
- [ ] Run the home tests and typecheck; inspect hero at desktop/mobile in both themes; commit `feat: redesign public landing hero`.

## Task 2: Complete landing narrative, pricing and final invitation

**Files:** Modify `app/page.tsx`, `app/page.test.tsx`, `tests/e2e/homepage.spec.ts`; create `app/_marketing/landing-proof-sections.tsx`, `app/_marketing/landing-pricing-section.tsx`, `app/_marketing/landing-getting-started.tsx`.

**Interfaces:** `LandingProofSections()`, `LandingPricingSection()` and `LandingGettingStarted()` render independent server sections. Reuse `landing-preview-data.ts` for the same financial story rather than duplicate amounts.

- [ ] Add failing tests for the visible apports/gains explanation and working links to pricing and guides. Keep assertions covering all existing plan prices and checkout parameters.
- [ ] Run the home tests and record the missing narrative failure.
- [ ] Replace pillars/features/use-case card stacks with a full-width financial reconciliation, a contextual account example, and the progressive starting workflow. Preserve the linked public destinations and working header anchors.
- [ ] Extract pricing without modifying offer constants, billing interval behavior or tracked checkout links. Reduce repeated card borders in FAQs and the closing section; preserve all material objections and manual-tracking disclosures.
- [ ] Add browser coverage for primary/secondary CTA destinations without completing authentication or checkout:

```ts
await page.goto('/');
await expect(
  page.getByRole('link', { name: 'Essayer la démo' }),
).toHaveAttribute('href', '/demo');
await page.getByRole('link', { name: 'Tarifs', exact: true }).first().click();
await expect(page.locator('#tarifs')).toBeInViewport();
```

- [ ] Run home tests and `npx playwright test tests/e2e/homepage.spec.ts tests/e2e/analytics-consent.spec.ts`; verify complete page, footer and consent in both themes. Commit `feat: build product-led landing narrative`.

## Task 3: Explicit SEO families and representative PEA page

**Files:** Modify `app/_marketing/seo-pages.tsx`, `app/_marketing/seo-pages.test.tsx`, `app/_marketing/seo-route-pages.test.tsx`; create `app/_marketing/seo-page-families.ts`, `app/_marketing/seo-account-layout.tsx`, `app/_marketing/seo-shared-sections.tsx`.

**Interfaces:**

```ts
type SeoPageFamily =
  | 'account'
  | 'overview'
  | 'workflow'
  | 'comparison'
  | 'documentation';
function getSeoPageFamily(pageKey: SeoPageKey): SeoPageFamily;
function SeoAccountLayout(props: { config: SeoPageConfig }): React.JSX.Element;
```

The registry maps `peaTracking`, `ctoTracking`, `assuranceVieTracking`, `stockPortfolioTracking` to account; `wealthTracking`, `wealthDashboard` to overview; `manualWealthTracking`, `noBankConnectionWealthTracking` to workflow; `excelAlternativeWealthTracking` to comparison; `portfolioCsvImport`, `capitalGainsTracking` to documentation. Preserve exported compatibility helpers used by route files.

- [ ] Extend the SEO render tests: PEA must expose its labelled example table, retained FAQ and contextual CTA, and preserve exactly one H1. Keep metadata and JSON-LD tests unchanged unless visible content intentionally changes.
- [ ] Run `npx jest --runInBand --testPathPatterns='seo-pages|seo-route-pages'` and confirm the new table expectation fails.
- [ ] Extract shared breadcrumbs/FAQ/related-links from the current monolith. Introduce explicit registry routing, not class-name or heading-text heuristics:

```tsx
const family = getSeoPageFamily(pageKey);
// Choose the dedicated family renderer; shared chrome remains outside it.
```

- [ ] Build the PEA composition: wide headline, table plus marginal explanations, then existing-account onboarding. Use literal coherent fixture rows 18000/8400/6000, latent gains 3000/900/500, total value 32400 and cost 28000. Never include the generated promise of connecting/opening a PEA.
- [ ] Verify light/dark and mobile table accessibility; run SEO tests and typecheck. Commit `feat: introduce account-focused SEO composition`.

## Task 4: Distinct SEO compositions and complete route coverage

**Files:** Modify the registry and `app/_marketing/seo-pages.tsx`, `app/_marketing/seo-page-content.ts`, `app/_marketing/seo-pages.test.tsx`; create `app/_marketing/seo-overview-layout.tsx`, `app/_marketing/seo-workflow-layout.tsx`, `app/_marketing/seo-comparison-layout.tsx`, `app/_marketing/seo-documentation-layout.tsx`; modify `app/methode-calculs/page.tsx`.

**Interfaces:** Every renderer accepts `{ config: SeoPageConfig }` and returns a JSX element. Shared sections accept existing content fields. No renderer changes metadata or finance services.

- [ ] Write failing behavioral tests: comparison renders a comparison table; workflow renders ordered steps; documentation exposes an in-page navigation linked to real section IDs. All existing topics and related URLs remain reachable.
- [ ] Run the SEO slice and verify the missing structures fail.
- [ ] Implement each family with its own sequence: overview leads with consolidation; workflow leads with the process and tradeoffs; comparison leads with tasks side by side; documentation leads with an answer and navigable article. Never add the same preview after every page just to occupy space.
- [ ] Adapt CTO and assurance-vie examples to their current content. Their account-family skeleton can match PEA, but the financial concepts and explanatory sections must remain specific.
- [ ] Recompose `/methode-calculs` as a reading surface while retaining its formulas, sources, limitations and anchors. Do not turn it into another marketing hero.
- [ ] Run every configured SEO route through render, metadata and JSON-LD tests. Inspect one route per family at narrow and wide widths. Commit `feat: differentiate SEO pages by search intent`.

## Task 5: Calculator workspace without calculation changes

**Files:** Modify `app/_calculators/performance-calculator-client.tsx`, `app/_calculators/performance-calculator-client.test.tsx`, `app/_calculators/performance-calculator-page.tsx`; create `app/_calculators/calculator-workspace.tsx`, `app/_calculators/calculator-workspace.test.tsx`.

**Interfaces:**

```tsx
type CalculatorWorkspaceProps = {
  form: React.ReactNode;
  result: React.ReactNode;
};
// CalculatorWorkspace arranges existing form/result nodes; owns no calculation state.
```

- [ ] Add tests that the workspace's labelled form and results regions exist, and the current form actions still update the displayed result. Retain the existing tests for malformed dates, negative/invalid inputs, cashflows, missing valuations and unavailable TRI/TWR results.
- [ ] Run `npx jest --runInBand --testPathPatterns='performance-calculator-client|calculator-workspace|public-performance-calculators'` and confirm only the new workspace behavior fails.
- [ ] Put existing state owners and results into the workspace, preserving `calculatePublicModifiedDietz`, `calculatePublicTwr`, `calculatePublicXirrFromPeriodForm`, `calculatePublicXirrFromSpecializedForm` and scenario hooks unchanged.
- [ ] Use a short page introduction and place the workspace directly below it. Desktop form/result columns become one vertical flow on mobile. Do not add a fake Calculate action over a currently reactive form.
- [ ] Keep non-calculable results explanatory rather than replacing them with zeros. If displaying a comparative bar chart, use a zero baseline and distinguish cashflows from gains; omit it when the existing result contract cannot support an honest chart.
- [ ] Run the calculator and scenario test slices, typecheck and keyboard checks; commit `feat: streamline public calculator workspace`.

## Task 6: Specialized calculator education and tools index

**Files:** Modify `app/_calculators/performance-calculator-page.tsx`, `app/outils/page.tsx`, `app/outils/page.test.tsx`; create `app/_calculators/calculator-education.tsx`, `app/_calculators/calculator-page.test.tsx`.

**Interfaces:** Preserve `PerformanceCalculatorPage({ pageKey })`, `CALCULATOR_PAGES`, `buildCalculatorPageMetadata`, and all specialized routes. `CalculatorEducation` accepts the existing calculator page key and renders method-specific content.

- [ ] Add page tests for all four modes: one H1, visible calculator, retained method explanation, valid canonical path, FAQ parity and non-blocking signup CTA.
- [ ] Run these tests to expose any missing page contract before moving markup.
- [ ] Move education into its focused module; explain Dietz weighting, TRI annualization and TWR valuation requirements separately. Keep public calculations ungated and preserve scenario actions.
- [ ] Recompose `/outils` around choosing a method from the data available. Keep all four tools discoverable without four identical promotional blocks.
- [ ] Run calculator, scenario, tools and SEO tests. Commit `feat: clarify public tools and calculation guides`.

## Task 7: Browser regression and full delivery checks

**Files:** Create `tests/e2e/public-acquisition.spec.ts`; update affected assertions in `tests/e2e/homepage.spec.ts`, `tests/e2e/analytics-consent.spec.ts`, `tests/e2e/auth-shell.spec.ts`; update `DESIGN.md` only with decisions actually implemented.

- [ ] Add browser cases for `/`, `/suivi-pea`, one comparison route and one calculator, including phone and desktop viewports. Check CTA destinations, header/menu usability, readable results, keyboard access, and no horizontal overflow:

```ts
const noOverflow = await page.evaluate(
  () => document.documentElement.scrollWidth <= window.innerWidth,
);
expect(noOverflow).toBe(true);
```

- [ ] Check both themes using the real theme control. Capture full pages and inspect hero, lower sections and result states. Check consent before and after a decision rather than disabling it globally.
- [ ] Run the relevant tests red before the final responsive fixes; fix all observed issues together, then rerun. Preserve assertions for calculators and checkout destinations instead of weakening them for changed labels.
- [ ] Run CI-equivalent checks in an isolated checkout without unrelated nested worktrees: `npm run format:check`, `npm run check:encoding`, `npm run legal:verify`, `npm run lint`, `npm run typecheck`, `npm run check:fiscal`, `npm run test:run`, `npm run test:integration`, `npm run build`, `npm run test:e2e`. Integration/E2E require explicitly configured test infrastructure; do not point them at production or manufacture a pass when blocked.
- [ ] Run `npm audit --omit=dev --audit-level=high` as CI does, reporting any existing dependency findings separately from UI regressions.
- [ ] Run Impeccable's detector once on changed public UI, then the required visual review using valid screenshots, approved comps and the spec exclusions. Resolve material findings and document the actual result; do not promise image-level accuracy from a single thumbnail.
- [ ] Commit final tests/documentation, report exact checks and any remaining limits. Expose the tested checkout on localhost on request without leaving an old server serving stale pages. Do not push or open a PR without instruction.

## Plan self-review

Coverage: Task 1–2 landing; Task 3–4 all SEO families plus methods; Task 5–6 calculators and tools; Task 7 shared accessibility, themes, SEO and regression checks. No task depends on an undefined finance API. Presentation modules consume existing content/contracts. Header and footer are shared; change their styling only if necessary and verify authenticated public-page states. Scope remains presentation and copy, not new financial functionality.
