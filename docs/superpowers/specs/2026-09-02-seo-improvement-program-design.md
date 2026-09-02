# Patriviz SEO Improvement Program Design

## Purpose

This program improves Patriviz organic acquisition without mixing unrelated changes or presenting its creator as a financial professional. It turns the 2 September 2026 audit into six independently reviewable delivery lots, with one versioned tracker that records what is complete, what remains, and what must be measured after deployment.

Patriviz is a French financial SaaS whose public content can affect how users understand portfolio performance and taxation. The program therefore treats editorial transparency, primary sourcing, and clear limitations as product requirements, not cosmetic SEO additions.

## Baseline

The production audit found a strong technical and editorial foundation:

- 19 sitemap URLs return HTTP 200 and are server-rendered, canonical and indexable;
- public pages have one H1, substantial content and explicit internal-link clusters;
- robots rules exclude authenticated and private areas;
- JSON-LD is present and parsable;
- desktop Lighthouse performance is 100/100 in the sampled run;
- mobile Lighthouse performance is 75/100, with a 4.3-second LCP and 410 ms TBT;
- public responses currently receive Auth.js cookies and `private, no-store` cache directives;
- financial pages lack visible editorial attribution, review dates and primary sources;
- `/demo` is indexable and canonical but absent from the sitemap;
- a real 404 response inherits `index, follow` and the homepage canonical.

The audit had no Search Console, GA4, CrUX field, keyword-volume or complete backlink data. Apparent query overlap is therefore a hypothesis, not proven cannibalization.

The worktree baseline on 2 September 2026 produced 368 passing Jest suites and one unrelated timeout in `app/accounts/[accountId]/_components/positions-section.test.tsx`. SEO work must not disguise or attribute that existing instability to a delivery lot.

## Principles

1. Never claim that Clément Patigny is a financial expert, adviser or regulated professional.
2. Attribute Patriviz-specific explanations to the product creator and support financial claims with primary sources.
3. Never invent reviews, ratings, credentials, customers, usage statistics or external recognition.
4. Do not merge, redirect or noindex potentially overlapping acquisition pages without Search Console evidence.
5. Each lot must be independently testable, reviewable, deployable and reversible.
6. Each implementation PR targets `staging`, follows the repository's normal branch workflow and updates the master tracker.
7. Performance claims must distinguish laboratory measurements from CrUX/Search Console field data. TBT must never be reported as INP.
8. Public copy remains in readable UTF-8 French and keeps the distinction between product calculations, general information and individualized financial advice.

## Editorial Attribution Model

Public financial and calculation pages will use an honest attribution such as:

> Contenu rédigé par Clément Patigny, créateur de Patriviz, à partir de la documentation officielle et de la méthode de calcul implémentée dans l'application.

The exact visible copy may be shortened for layout, but it must preserve all three facts: product creator, source-based work, and product-method experience. It must not imply a professional financial qualification.

The attribution component will support:

- author name and role;
- link to the enriched `/a-propos` page;
- last-reviewed date based on an explicit editorial value, not the build date;
- optional reviewer fields that stay absent until a real, identifiable reviewer exists;
- a concise disclaimer where the page discusses tax, performance or investment concepts;
- nearby primary-source links appropriate to the claims on that page.

Sources should prefer AMF, Service-Public, impots.gouv.fr, BOFiP and authoritative methodology documentation. A generic source list must not replace claim-level citations.

## Structured Entity Model

Stable JSON-LD `@id` values are web identifiers, not database records. They let parsers understand that separate schema blocks refer to the same Patriviz organization, website and application.

The shared identifiers will be:

- `https://patriviz.com/#organization`
- `https://patriviz.com/#website`
- `https://patriviz.com/#software`

`WebSite.publisher` and `SoftwareApplication.publisher` will reference `#organization`. The AboutPage will reference the same organization when the relationship is truthful. This is semantic cleanup with no promised ranking increase.

`SoftwareApplication` will not receive `aggregateRating` or `review` until authentic, visible evidence exists. Existing FAQ markup may remain while visible questions and answers match it, but it will not be described as eligible for Google commercial FAQ rich results.

## Delivery Model and Master Tracking

Create `docs/seo/SEO-PROGRAM-TRACKER.md` in the first implementation lot. It is the authoritative delivery record and contains:

- program-level baseline and success metrics;
- one row per lot with `not started`, `in progress`, `blocked`, `deployed` or `measured` status;
- branch and PR links or identifiers;
- explicit acceptance checks;
- deployment date;
- post-deployment observations;
- decision log for scope changes;
- known limitations and external dependencies.

Every SEO PR must update the tracker in the same commit series. A lot becomes `deployed` only after reaching staging or production as recorded. It becomes `measured` only after its observation window and documented results. Code completion alone is not deployment or impact.

The tracker must not contain guessed traffic targets. Before Search Console is connected, KPI baselines use `unknown` and name the required data source.

## Lot A — Indexation and Canonical Hygiene

### Scope

- Decide `/demo` explicitly as an acquisition page: keep it indexable and add it to the sitemap.
- Add coherent page-level structured data for the demo only when it accurately describes the visible page.
- Add or update `app/not-found.tsx` so 404 pages declare `noindex, follow` and do not inherit the homepage canonical.
- Remove misleading homepage canonicals from noindexed legal/support pages by using a self-canonical or no page canonical, according to one consistent policy.
- Create the master tracker.

### Acceptance

- `/demo` is present exactly once in the generated sitemap and remains canonical to itself.
- Unknown URLs return HTTP 404 with a `noindex` directive and no homepage canonical.
- Private and utility pages remain outside the sitemap.
- Metadata, sitemap, robots and public acquisition test suites pass.

## Lot B — Editorial Transparency Foundation

### Scope

- Implement one reusable server-rendered editorial attribution component and typed content contract.
- Enrich `/a-propos` with creator identity, product origin, editorial method, correction approach, data/security boundaries and contact path.
- Define how explicit review dates are stored and rendered.
- Keep reviewer fields optional and invisible when not populated.
- Document the distinction between product authorship and financial expertise.

### Acceptance

- The component renders in initial HTML and is accessible.
- No copy claims or implies regulated financial expertise.
- `/a-propos` identifies who creates the product and how financial content is sourced and corrected.
- Tests cover author-only, author-plus-reviewer and absent-reviewer states without placeholders.

## Lot C — Priority Financial Content Sourcing

### Scope

Apply the Lot B system and claim-level primary citations to:

1. `/methode-calculs`;
2. `/suivi-plus-values`;
3. the performance, Modified Dietz, XIRR and TWR calculators;
4. `/suivi-pea`;
5. `/suivi-cto`;
6. `/suivi-assurance-vie`.

Each page review must distinguish:

- what Patriviz computes;
- what the official source establishes;
- what depends on user-supplied data;
- what is an estimate;
- what requires individualized professional advice.

### Acceptance

- Each page has a visible author attribution and explicit last-reviewed date.
- Material financial or tax claims have nearby primary citations.
- Sources open to the exact relevant official resource, not a generic institutional homepage.
- Calculator methodology and limitations remain consistent with implementation and tests.
- No FAQ rich-result promise or unsupported financial claim is introduced.

## Lot D — Public Performance and Caching

### Scope

- Measure the homepage in 3 to 5 comparable mobile Lighthouse runs before modification.
- Identify the actual LCP element and relevant main-thread work.
- separate public marketing requests from unnecessary Auth.js middleware work where security and connected-header behavior permit;
- prevent avoidable session cookies on anonymous marketing responses;
- establish an intentional CDN/browser cache policy for static public content;
- reduce marketing hydration and unused JavaScript;
- defer analytics or observability work only when consent, page-view accuracy and error visibility remain correct.

This lot must be designed and reviewed separately before implementation because it crosses authentication, middleware, analytics and rendering boundaries.

### Acceptance

- Authentication, authorization, private-route protection and connected-user navigation retain regression coverage.
- Anonymous marketing responses no longer receive avoidable authentication cookies or `private, no-store` when the selected architecture permits caching.
- Median mobile lab LCP across comparable runs is below 2.5 seconds, or the PR documents why the remaining LCP is not addressed and records the measured improvement.
- CLS remains at or below 0.1.
- TBT is reported only as laboratory data; INP comes only from field data.
- Analytics consent behavior and Sentry safeguards remain correct.

## Lot E — Metadata and JSON-LD Consistency

### Scope

- Assign one target intent and job-to-be-done to every acquisition URL.
- Shorten titles that risk truncation while preserving uniqueness and the primary intent near the beginning.
- Improve the overly generic About title and description.
- Add stable Organization, WebSite and SoftwareApplication `@id` values and connect publisher/about relationships.
- Remove ignored sitemap fields only if doing so simplifies maintenance; add `lastModified` only from truthful editorial dates.
- Keep schema values visible, truthful and absolute.

### Acceptance

- Every indexable public page has a unique title, description, H1 and canonical.
- Metadata tests encode the intent matrix.
- JSON-LD parses, uses the shared identifiers and contains no fabricated rating, review, credential or social profile.
- A schema validator and the relevant test suites report no introduced errors.

## Lot F — Search Console Measurement and Evidence-Based Expansion

### Scope

- Verify domain ownership and sitemap submission in Google Search Console through a user-controlled setup flow.
- Record baseline impressions, clicks, CTR, average position, indexed-page status and Core Web Vitals.
- Build query-to-page reports for the suspected overlap groups.
- Observe deployed changes for at least 28 days before declaring SEO impact.
- Decide whether to keep, rewrite, merge, redirect or expand pages from evidence.
- Define the next content cluster only after identifying qualified query demand and product relevance.

### Acceptance

- The tracker records the baseline period, filters and data source.
- Cannibalization decisions cite actual query/page evidence.
- No page is merged, redirected or noindexed solely because titles or topics look similar.
- Impact reporting separates branded from non-branded queries when the data permits.
- Core Web Vitals conclusions use field data, not a single Lighthouse run.

## Sequencing and Dependencies

- Lot A starts first and establishes tracking.
- Lot B precedes Lot C because all priority pages consume its shared contract and component.
- Lot D can be designed after Lot A, but its implementation remains isolated because of authentication and analytics risk.
- Lot E follows Lots B and C so schema relationships and editorial dates use stable final contracts.
- Lot F setup may begin early, but evidence-based content decisions wait for a meaningful observation window.

Recommended delivery sequence: A → B → C → D → E → F. Lot F data collection should start as soon as access is available, in parallel with implementation, without blocking the certain fixes.

## Testing Strategy

Each lot follows test-driven development and adds the narrowest appropriate coverage:

- metadata and schema unit/component tests;
- sitemap and robots tests;
- server-rendered HTML assertions for attribution and citations;
- middleware and header tests for public/private cache behavior;
- authentication and analytics regression slices for Lot D;
- Playwright checks for public page behavior where server/component tests cannot prove the outcome;
- production HTTP and Lighthouse verification after deployment.

Before each PR, run type checking, linting and the full relevant test slice. The unrelated baseline timeout must be recorded if it recurs and must not be silently skipped.

## Success Criteria

The program is complete only when:

- all six lots have a recorded terminal status;
- public financial content has honest ownership, review dates and primary sources;
- `/demo`, 404s, canonicals and sitemap express consistent indexation intent;
- entity schema is coherent and truthful;
- public caching and mobile performance have measured improvements without auth or analytics regressions;
- Search Console supplies the evidence for any consolidation or expansion decision;
- the tracker records post-deployment results rather than treating merged code as SEO success.
