# SEO Lot C: Priority Financial Content Sourcing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add honest attribution, explicit review dates and primary citations attached to the exact material sections they support across Patriviz's priority financial content.

**Architecture:** Sources are not a page-level bibliography. A shared `EditorialSource` contract is owned by the material section or calculator method it supports, and the shared renderer places those links immediately after that section's claims. Tests scope each expected link to the DOM container of the named heading so moving all links into a generic footer fails.

**Tech Stack:** Next.js 16, React 19, TypeScript, Jest, Testing Library

**Spec:** `docs/superpowers/specs/2026-09-02-seo-improvement-program-design.md`

## Global Constraints

- Lot B must be merged first.
- Use the exact resources in the source matrix below, and verify each URL still resolves to the stated resource immediately before implementation.
- Never alter a calculator formula merely to match editorial prose.
- Separate official rules, Patriviz behavior, estimates and professional advice.
- Never render one undifferentiated page-level `Sources` array. Every citation belongs to the `SeoPageSection`, `indicatorSection`, or calculator education section whose material assertion it supports.
- Keep source URLs out of JSON-LD unless a separately reviewed schema relationship is both valid and visible.

## Approved source-to-claim matrix

| Page / method                         | Material section or assertion                                                                                                                      | Exact primary or authoritative resource                                                                                                                  |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/suivi-pea`                          | `Un suivi centré sur les positions détenues` — the PEA is a regulated securities wrapper for eligible investments                                  | Service-Public, `https://www.service-public.fr/particuliers/vosdroits/F2385`                                                                             |
| `/suivi-pea`                          | `Ne pas confondre plus-value, résultat et performance` — PEA tax treatment depends on withdrawals and plan age, while Patriviz remains an estimate | Service-Public, `https://www.service-public.fr/particuliers/vosdroits/F22449`                                                                            |
| `/suivi-cto`                          | `Un compte-titres à lire séparément puis globalement` — what a compte-titres ordinaire contains and how its cash account operates                  | AMF, `https://www.amf-france.org/fr/espace-epargnants/comprendre-les-produits-financiers/supports-dinvestissement/compte-titres`                         |
| `/suivi-cto`                          | `Ventes et résultat réalisé` — taxable securities disposals and the official acquisition/cession basis                                             | impots.gouv.fr, `https://www.impots.gouv.fr/particulier/les-cessions-mobilieres`                                                                         |
| `/suivi-assurance-vie`                | `Valoriser les supports du contrat` — funds are invested in euro or unit-linked supports                                                           | Service-Public, `https://www.service-public.fr/particuliers/vosdroits/F35395`                                                                            |
| `/suivi-assurance-vie`                | Add `Distinguer valeur, rachat et fiscalité estimée` — only gains are taxable on a partial or total surrender, subject to the contract's facts     | economie.gouv.fr, `https://www.economie.gouv.fr/particuliers/gerer-mon-argent/gerer-mon-budget-et-mon-epargne/quelle-est-la-fiscalite-de-lassurance-vie` |
| `/suivi-plus-values`                  | `Ce qui a déjà été vendu` — official securities disposal basis and reporting boundary                                                              | impots.gouv.fr, `https://www.impots.gouv.fr/particulier/les-cessions-mobilieres`                                                                         |
| `/suivi-plus-values`                  | `Une mesure de rendement, pas un gain fiscal` — external cash-flow adjustment and time-weighted methodology                                        | GIPS Standards Handbook for Firms, `https://www.gipsstandards.org/standards/gips-standards-for-firms/gips-standards-handbook-for-firms/`                 |
| `/methode-calculs`                    | `Résultat réalisé` — distinguish Patriviz's cost reconstruction from the official disposal basis                                                   | impots.gouv.fr, `https://www.impots.gouv.fr/particulier/les-cessions-mobilieres`                                                                         |
| `/methode-calculs`                    | `Performance annuelle avec la méthode Modified Dietz` — daily-weighted external flows and Modified Dietz                                           | GIPS Standards Handbook for Firms, `https://www.gipsstandards.org/standards/gips-standards-for-firms/gips-standards-handbook-for-firms/`                 |
| Global and Modified Dietz calculators | The method comparison / `Comprendre Modified Dietz` section                                                                                        | GIPS Standards Handbook for Firms, `https://www.gipsstandards.org/standards/gips-standards-for-firms/gips-standards-handbook-for-firms/`                 |
| Global and TRI/XIRR calculators       | The method comparison / `Comprendre le TRI/XIRR` section                                                                                           | Microsoft Support, `https://support.microsoft.com/en-us/excel/functions/xirr-function`                                                                   |
| Global and TWR calculators            | The method comparison / `Comprendre le TWR` section                                                                                                | GIPS Standards Handbook for Firms, `https://www.gipsstandards.org/standards/gips-standards-for-firms/gips-standards-handbook-for-firms/`                 |

The source label must name the institution and resource, not use anchors such as `En savoir plus` or `Source`. Copy must say when the external document establishes a general rule and when the nearby statement only describes Patriviz's own implementation.

---

### Task 1: Add a section-owned source contract and proximity renderer

**Files:**

- Create: `components/seo/editorial-sources.tsx`
- Create: `components/seo/editorial-sources.test.tsx`
- Modify: `app/_marketing/seo-page-content.ts`
- Modify: `app/_marketing/seo-shared-sections.tsx`
- Modify: `app/_marketing/seo-account-layout.tsx`
- Modify: `app/_marketing/seo-pages.test.tsx`

**Interfaces:**

- Produces: `EditorialSource = { label: string; href: \`https://${string}\` }`.
- Produces: `EditorialSources({ sectionTitle, sources }: { sectionTitle: string; sources: readonly EditorialSource[] })`.
- Renders: an `<aside>` labeled `Sources — <section title>` containing descriptive external links without `target="_blank"`.
- Extends: `SeoPageSection` with `sources?: readonly EditorialSource[]`.
- Consumes: `SeoSectionBody` renders `EditorialSources` immediately after that section's body/items; `SeoAccountLayout` must call `SeoSectionBody` instead of keeping its duplicate body/list markup so account pages obey the same proximity contract.

- [ ] **Step 1: Write failing component and consumer tests**

In `components/seo/editorial-sources.test.tsx`, assert a descriptive HTTPS link and the section-specific accessible label. In `app/_marketing/seo-pages.test.tsx`, render the real exported `SeoSectionBody` with a test-only `SeoPageSection` fixture containing two neighboring sections, locate the material heading, scope to its immediate section/card container with `within(...)`, and assert the exact matrix URL is inside that container and absent from its neighbor. Do not add a dummy source to `SEO_PAGES`. The production mutation that must fail this test is moving citations to a generic page footer.

- [ ] **Step 2: Verify failure**

Run: `npx jest --runInBand components/seo/editorial-sources.test.tsx app/_marketing/seo-pages.test.tsx`

Expected: FAIL because the source component and `SeoPageSection.sources` contract do not exist.

- [ ] **Step 3: Implement the source component and shared section wiring**

Render sources only when the owning section has at least one entry. Preserve server rendering, existing heading hierarchy and layout-specific wrappers. Replace the account layout's duplicate paragraph/list code with `SeoSectionBody` so the same adjacent rendering behavior applies to PEA, CTO and assurance-vie.

- [ ] **Step 4: Verify the contract and representative proximity**

Run: `npx jest --runInBand components/seo/editorial-sources.test.tsx app/_marketing/seo-pages.test.tsx app/_marketing/seo-route-pages.test.tsx`

Expected: PASS. The exact source is queryable only within its owning material section.

- [ ] **Step 5: Commit**

```bash
git add components/seo/editorial-sources.tsx components/seo/editorial-sources.test.tsx app/_marketing
git commit -m "feat: attach editorial sources to claims"
```

### Task 2: Source the tax and account-envelope sections

**Files:**

- Modify: `app/_marketing/seo-page-content.ts`
- Modify: `app/_marketing/seo-pages.tsx`
- Modify: `app/_marketing/seo-pages.test.tsx`
- Modify: `app/_marketing/seo-route-pages.test.tsx`

**Interfaces:**

- Extends: `SeoPageConfig` with optional `editorial?: { lastReviewed: string }`; each of the four in-scope page configs supplies an explicit literal, while unrelated acquisition pages are unchanged.
- Consumes: Lot B `EditorialAttribution`, `EDITORIAL_AUTHOR`, and component-level `parseEditorialReviewDate` validation.
- Produces: section-owned `sources` for `capitalGainsTracking`, `peaTracking`, `ctoTracking`, and `assuranceVieTracking`, using the exact source matrix above.
- Changes: `SeoLandingPage` renders `EditorialAttribution` only when `config.editorial` is present.

- [ ] **Step 1: Add failing route assertions with a source-to-section table**

Table-drive the four route tests with `{ component, heading, href }`. For every entry, render the real route, find the exact material heading, scope to the closest owning section/card container, then assert the exact official link is inside it. Also assert creator wording and `<time dateTime="2026-09-02">` once per route. Do not satisfy the test with `screen.getByRole('link')` at page scope.

- [ ] **Step 2: Verify failure**

Run: `npx jest --runInBand app/_marketing/seo-route-pages.test.tsx`

Expected: FAIL because attribution and section-owned sources are not rendered.

- [ ] **Step 3: Add the reviewed content and exact sources**

Attach every URL from the PEA, CTO, assurance-vie and capital-gains rows of the matrix to the named `primarySections` entry. Add the named assurance-vie section rather than putting its fiscal source in a generic page bibliography. Refine nearby copy so official rules are attributed to the institution and product-specific calculations remain explicitly Patriviz estimates based on user-supplied data.

- [ ] **Step 4: Verify content, proximity and encoding**

Run: `npx jest --runInBand app/_marketing/seo-pages.test.tsx app/_marketing/seo-route-pages.test.tsx components/seo/editorial-attribution.test.tsx components/seo/editorial-sources.test.tsx`

Then run: `npm run check:encoding`

Expected: PASS. Every matrix URL is found under the named material heading, not merely somewhere on the page.

- [ ] **Step 5: Commit**

```bash
git add app/_marketing components/seo docs/seo/SEO-PROGRAM-TRACKER.md
git commit -m "content: source priority account guidance"
```

### Task 3: Source the methodology and each calculator method locally

**Files:**

- Modify: `app/methode-calculs/page.tsx`
- Modify: `app/methode-calculs/page.test.tsx`
- Modify: `app/_calculators/performance-calculator-page.tsx`
- Modify: `app/_calculators/calculator-education.tsx`
- Modify: `app/_calculators/calculator-page.test.tsx`
- Modify: `docs/seo/SEO-PROGRAM-TRACKER.md`

**Interfaces:**

- Extends: each `indicatorSections` entry that makes a sourced material claim with `sources?: readonly EditorialSource[]`; render `EditorialSources` inside that same `<section>` after its facts.
- Adds: a literal `METHOD_LAST_REVIEWED = '2026-09-02'` passed to `EditorialAttribution` on `/methode-calculs`.
- Extends: `CalculatorPageConfig` with `editorial: { lastReviewed: string; methodSources: readonly EditorialSource[] }`.
- Changes: `CalculatorEducation` accepts `sources` and renders them inside the same `aria-labelledby="calculator-method-title"` section as the method explanation. The global calculator owns both the GIPS and Microsoft links because its comparison section makes claims about all three methods; each focused calculator owns only the source(s) for its method.
- Consumes: `EditorialAttribution`, `EDITORIAL_AUTHOR`, and the exact methodology/calculator URLs in the source matrix.

- [ ] **Step 1: Add failing attribution, source-proximity and limitation tests**

For `/methode-calculs`, table-drive `{ heading: 'Résultat réalisé', href: impotsUrl }` and `{ heading: 'Performance annuelle avec la méthode Modified Dietz', href: gipsUrl }`, then assert each link with `within(heading.closest('section')!)`. For calculators, use `describe.each` over all four keys and assert creator/date plus the exact expected method links with `within(screen.getByRole('region', { name: explanation }))`. Keep the existing assertions that identify the method, inputs, fictitious examples and limitations.

- [ ] **Step 2: Verify failure**

Run: `npx jest --runInBand app/methode-calculs/page.test.tsx app/_calculators/calculator-page.test.tsx`

Expected: FAIL because the named method sections have no local attribution/source rendering.

- [ ] **Step 3: Add citations without changing calculation code**

Attach the two methodology sources to the named indicator sections. Pass the calculator config's method sources into `CalculatorEducation` and render them before that education section closes. Keep `lib/portfolio/public-performance-calculators.ts` unchanged unless a separately verified implementation defect is discovered; if one is found, stop and open a distinct bugfix scope.

- [ ] **Step 4: Run the methodology and calculator gate**

Run: `npx jest --runInBand app/methode-calculs/page.test.tsx app/_calculators/calculator-page.test.tsx app/_calculators/performance-calculator-client.test.tsx lib/portfolio/public-performance-calculators.test.ts components/seo/editorial-attribution.test.tsx components/seo/editorial-sources.test.tsx`

Expected: PASS, including section-scoped source assertions and the existing formula behavior tests.

- [ ] **Step 5: Run Lot C static checks, update the tracker and commit**

Run: `npm run typecheck && npm run lint && npm run check:encoding`

Update `docs/seo/SEO-PROGRAM-TRACKER.md` factually without marking deployment, then:

```bash
git add app components lib docs/seo/SEO-PROGRAM-TRACKER.md
git commit -m "content: add claim-level financial sources"
```
