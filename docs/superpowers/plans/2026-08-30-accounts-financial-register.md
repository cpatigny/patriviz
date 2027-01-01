# Accounts Financial Register Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the `/accounts` card catalogue with a responsive financial register that reuses the dashboard’s four KPIs, supports URL-backed search, and preserves all account lifecycle behavior.

**Architecture:** Keep authentication, billing, account repositories, and portfolio calculations server-side. Reuse `loadDashboardKpiServerData` and the existing KPI strip instead of recreating financial calculations; split query parsing, register rendering, empty states, and pagination into focused units so active and archived behaviors remain independently testable.

**Tech Stack:** Next.js 16 App Router, React 19 Server Components, TypeScript, Tailwind CSS, Prisma/PostgreSQL repositories, Jest + Testing Library, Playwright.

**Spec:** `docs/superpowers/specs/2026-08-30-accounts-financial-register-design.md`

## Global Constraints

- `/accounts` must remain profile-scoped, authenticated, server-rendered, and URL-addressable.
- Reuse the dashboard KPI calculation, labels, order, missing-value semantics, and fiscal partial-status semantics.
- Do not introduce valuation reminders, freshness thresholds, freshness scores, or `À actualiser` / `À jour` copy.
- Active rows are one valid accessible link without nested interactive controls.
- Archived detail, restore, and permanent-delete controls remain separately focusable.
- Search is server-side and matches account name, institution, account-kind label, and category label.
- Search, status, and pagination query parameters must compose without losing state.
- Support light/dark themes, keyboard navigation, `prefers-reduced-motion`, long names, large values, and mobile without horizontal overflow.
- Preserve existing quota, ownership, archive, restore, deletion-blocker, and empty-account behavior.
- Keep `.impeccable/` and `.superpowers/` local; only product code, tests, specs, and plans are versioned.

---

### Task 1: URL-backed account search and pagination model

**Files:**

- Create: `app/accounts/_services/accounts-list-query.ts`
- Create: `app/accounts/_services/accounts-list-query.test.ts`
- Modify: `app/accounts/_services/accounts-list-server-data.ts`
- Test: `app/accounts/page.test.tsx`

**Interfaces:**

- Produces: `ACCOUNTS_LIST_SEARCH_QUERY_PARAM = 'search'`.
- Produces: `filterPortfolioAccounts(accounts, search): PortfolioAccountSummary[]`.
- Produces: `getAccountsListHref({ page, search, status }): string`.
- Extends `loadAccountsListServerData` input with `search?: string | string[]`.
- Extends its return value with `searchQuery`, `hasSearchQuery`, and a search-specific empty-state discriminator.

- [ ] **Step 1: Write failing pure query-model tests**

```ts
import { describe, expect, it } from '@jest/globals';

import {
  filterPortfolioAccounts,
  getAccountsListHref,
  normalizeAccountsSearchQuery,
} from './accounts-list-query';

it('normalizes accents, whitespace and case', () => {
  expect(normalizeAccountsSearchQuery('  Épargne   Salariale ')).toBe(
    'epargne salariale',
  );
});

it('matches name, institution, kind and category labels', () => {
  const accounts = [
    createAccount({
      name: 'PEA Principal',
      institution: 'BoursoBank',
      kind: 'PEA',
    }),
    createAccount({
      name: 'Plan entreprise',
      institution: 'Amundi',
      kind: 'PEE',
    }),
  ];

  expect(filterPortfolioAccounts(accounts, 'bourso')).toHaveLength(1);
  expect(filterPortfolioAccounts(accounts, 'pea')).toHaveLength(1);
  expect(filterPortfolioAccounts(accounts, 'epargne salariale')).toHaveLength(
    1,
  );
});

it('preserves status and search while changing page', () => {
  expect(
    getAccountsListHref({ page: 2, search: 'Linxea', status: 'archived' }),
  ).toBe('/accounts?status=archived&search=Linxea&page=2');
});
```

- [ ] **Step 2: Run the query-model tests and verify RED**

Run: `npx jest app/accounts/_services/accounts-list-query.test.ts --runInBand`

Expected: FAIL because `accounts-list-query.ts` and its exports do not exist.

- [ ] **Step 3: Implement normalization, matching, and canonical href construction**

```ts
export const ACCOUNTS_LIST_SEARCH_QUERY_PARAM = 'search';

export function normalizeAccountsSearchQuery(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLocaleLowerCase('fr-FR');
}

export function filterPortfolioAccounts(
  accounts: readonly PortfolioAccountSummary[],
  rawSearch: string,
) {
  const search = normalizeAccountsSearchQuery(rawSearch);
  if (!search) return [...accounts];

  return accounts.filter((account) => {
    const category = getPortfolioAccountCategory(account.kind);
    return [
      account.name,
      account.institution ?? '',
      PORTFOLIO_ACCOUNT_KIND_LABELS[account.kind],
      PORTFOLIO_ACCOUNT_CATEGORY_LABELS[category],
    ].some((candidate) =>
      normalizeAccountsSearchQuery(candidate).includes(search),
    );
  });
}
```

`getAccountsListHref` must append query parameters in deterministic order: `status`, `search`, then `page`; omit blank search and page `1`.

- [ ] **Step 4: Apply filtering before page-count calculation and pagination**

In `loadAccountsListServerData`, resolve status, select active or archived accounts, normalize and filter `allAccounts`, then calculate `pageCount`, clamp the requested page, and paginate the filtered result. Keep `activeAccountsCount` and `archivedAccountsCount` based on unfiltered collections.

Return:

```ts
{
  hasSearchQuery: searchQuery.length > 0,
  searchQuery,
  // existing fields
}
```

- [ ] **Step 5: Add page-level regression tests**

Add tests proving:

```ts
expect(screen.getByText('PEA Principal')).toBeVisible();
expect(screen.queryByText('Plan entreprise')).not.toBeInTheDocument();
expect(screen.getByRole('link', { name: 'Page 2' })).toHaveAttribute(
  'href',
  '/accounts?search=pea&page=2',
);
```

Also assert archived search never returns an active account and a page number beyond the filtered page count clamps to the last page.

- [ ] **Step 6: Run focused tests and verify GREEN**

Run: `npx jest app/accounts/_services/accounts-list-query.test.ts app/accounts/page.test.tsx --runInBand`

Expected: PASS.

- [ ] **Step 7: Commit the query model**

```bash
git add app/accounts/_services/accounts-list-query.ts app/accounts/_services/accounts-list-query.test.ts app/accounts/_services/accounts-list-server-data.ts app/accounts/page.test.tsx
git commit -m "feat: add account register search model"
```

### Task 2: Shared four-KPI context strip

**Files:**

- Create: `app/accounts/_components/accounts-kpi-strip.tsx`
- Create: `app/accounts/_components/accounts-kpi-strip.test.tsx`
- Modify: `app/dashboard/_components/dashboard-kpi-section.tsx`
- Modify: `app/dashboard/_components/current-wealth-card.tsx`
- Modify: `app/dashboard/_components/unrealized-gain-loss-card.tsx`
- Test: `app/dashboard/page.test.tsx`

**Interfaces:**

- Produces `AccountsKpiStrip({ profile })`, a server component calling `loadDashboardKpiServerData(profile)` exactly once.
- Extends `DashboardKpiSectionView` with `showSupportingStatus?: boolean` while preserving its dashboard defaults.
- Consumes the dashboard loader and view without recomputing wealth, tax, cash, or unrealized gain values.

- [ ] **Step 1: Write a failing accounts KPI test**

Mock `loadDashboardKpiServerData` with a complete summary and render `AccountsKpiStrip`.

```ts
expect(screen.getByText('Patrimoine brut')).toBeVisible();
expect(screen.getByText('Après fiscalité estimée')).toBeVisible();
expect(screen.getByText('Liquidités d’investissement')).toBeVisible();
expect(screen.getByText('Plus-value latente')).toBeVisible();
expect(screen.getByText('Estimation partielle')).toBeVisible();
```

Add an order assertion over the four visible labels and an unavailable-data case that renders `—` through the existing dashboard empty-value semantics.

- [ ] **Step 2: Run the KPI test and verify RED**

Run: `npx jest app/accounts/_components/accounts-kpi-strip.test.tsx --runInBand`

Expected: FAIL because `AccountsKpiStrip` does not exist.

- [ ] **Step 3: Expose the existing dashboard strip for compact reuse**

Keep `DashboardKpiSectionView` as the single four-cell composition and preserve the existing public props of `CurrentWealthCard`, `AfterTaxWealthCard`, `CashBalanceCard`, and `UnrealizedGainLossCard`.

Add an optional compact supporting status:

```ts
type DashboardKpiSectionViewProps = {
  data: DashboardKpiServerData;
  showDetails?: boolean;
  showSupportingStatus?: boolean;
};
```

When `showSupportingStatus` is true, only `AfterTaxWealthCard` adds `Estimation complète` or `Estimation partielle`; do not show valuation freshness.

- [ ] **Step 4: Implement the server wrapper**

```tsx
export async function AccountsKpiStrip({
  profile,
}: {
  profile: ProfileSummary;
}) {
  const data = await loadDashboardKpiServerData(profile);
  return (
    <DashboardKpiSectionView
      data={data}
      showDetails={false}
      showSupportingStatus
    />
  );
}
```

- [ ] **Step 5: Protect dashboard equivalence**

Add a dashboard test asserting the same four labels and values remain present after extraction. The accounts test must assert its rendered values equal the same seeded `DashboardKpiServerData` fixture.

- [ ] **Step 6: Run focused KPI tests and verify GREEN**

Run: `npx jest app/accounts/_components/accounts-kpi-strip.test.tsx app/dashboard/page.test.tsx --runInBand`

Expected: PASS with no snapshot-only assertions.

- [ ] **Step 7: Commit the shared KPI strip**

```bash
git add app/accounts/_components/accounts-kpi-strip.tsx app/accounts/_components/accounts-kpi-strip.test.tsx app/dashboard/_components/dashboard-kpi-section.tsx app/dashboard/_components/current-wealth-card.tsx app/dashboard/_components/unrealized-gain-loss-card.tsx app/dashboard/page.test.tsx
git commit -m "refactor: share portfolio KPI strip"
```

### Task 3: Active and archived account register rows

**Files:**

- Create: `app/accounts/_components/portfolio-account-register.tsx`
- Create: `app/accounts/_components/portfolio-account-register.test.tsx`
- Modify: `app/globals.css` only if an existing reduced-motion utility cannot express the arrow behavior
- Reuse: `app/accounts/restore-portfolio-account-button.tsx`
- Reuse: `app/accounts/delete-portfolio-account-button.tsx`

**Interfaces:**

- Consumes `PortfolioAccountGroup`, `Map<string, PortfolioAccountCardMetrics>`, archived linked-data counts, and `showsArchivedAccounts`.
- Produces `PortfolioAccountRegister` and `PortfolioAccountRegisterRow`.
- Active row exposes exactly one link with accessible name `Ouvrir {account.name}`.
- Archived row exposes detail, restore, and delete as separate controls.

- [ ] **Step 1: Write failing active-row accessibility tests**

```tsx
render(<PortfolioAccountRegister {...activeFixture} />);

const rowLink = screen.getByRole('link', { name: 'Ouvrir PEA Principal' });
expect(rowLink).toHaveAttribute('href', '/accounts/account-pea');
expect(rowLink).toContainElement(screen.getByText('12 500,00 €'));
expect(screen.queryByText(/actualiser|à jour/i)).not.toBeInTheDocument();
expect(rowLink.querySelector('button')).toBeNull();
```

Assert exact date copy `Valorisé au 2 mai 2026`, factual `Aucune valorisation`, `Établissement non renseigné`, positive/negative/zero tones, and presence of a full `ArrowRight` SVG.

- [ ] **Step 2: Write failing archived-row control tests**

```tsx
render(<PortfolioAccountRegister {...archivedFixture} />);

expect(screen.getByRole('link', { name: 'Ouvrir CTO archivé' })).toBeVisible();
expect(screen.getByRole('button', { name: /restaurer/i })).toBeVisible();
expect(screen.getByRole('button', { name: /supprimer/i })).toBeVisible();
```

Assert the restore/delete controls are not descendants of the detail link and `hasLinkedData` still reaches the delete component.

- [ ] **Step 3: Run register tests and verify RED**

Run: `npx jest app/accounts/_components/portfolio-account-register.test.tsx --runInBand`

Expected: FAIL because the register component does not exist.

- [ ] **Step 4: Implement semantic grid rows**

Use a section per category and CSS grid rather than invalid clickable `<tr>` markup. For active accounts, render a single `Link` spanning the row contents:

```tsx
<Link
  aria-label={`Ouvrir ${account.name}`}
  className="group grid min-h-16 ... motion-reduce:transition-none"
  href={getAccountRoute(account.id)}
>
  <AccountIdentity account={account} />
  <AccountLatestValue account={account} metrics={metrics} />
  <AccountUnrealizedGain account={account} metrics={metrics} />
  <AccountValuationDate metrics={metrics} />
  <ArrowRight className="transition-transform group-hover:translate-x-1 group-focus-visible:translate-x-1 motion-reduce:transition-none motion-reduce:transform-none" />
</Link>
```

Use a uniform hover/focus background. Do not add a one-sided accent border.

- [ ] **Step 5: Implement archived row separation**

Use a non-interactive grid container. Put a normal account-detail link around identity and metrics only, followed by a named action region containing the existing restore/delete components. Preserve their existing confirmation and billing behavior.

- [ ] **Step 6: Implement responsive semantics**

Desktop shows a labelled grid header. Mobile visually hides that header while each value retains a visible or screen-reader label. Use `min-w-0`, safe truncation, tabular numeric alignment, and no horizontal scroll container.

- [ ] **Step 7: Run tests and verify GREEN**

Run: `npx jest app/accounts/_components/portfolio-account-register.test.tsx app/accounts/delete-portfolio-account-button.test.tsx --runInBand`

Expected: PASS.

- [ ] **Step 8: Commit the register**

```bash
git add app/accounts/_components/portfolio-account-register.tsx app/accounts/_components/portfolio-account-register.test.tsx app/globals.css
git commit -m "feat: add portfolio account register"
```

### Task 4: Group totals, search controls, and empty states

**Files:**

- Create: `app/accounts/_components/accounts-list-toolbar.tsx`
- Create: `app/accounts/_components/accounts-list-toolbar.test.tsx`
- Create: `app/accounts/_components/accounts-empty-state.tsx`
- Create: `app/accounts/_components/accounts-empty-state.test.tsx`
- Modify: `app/accounts/_services/accounts-list-server-data.ts`
- Modify: `app/accounts/page.tsx`

**Interfaces:**

- Extends `PortfolioAccountGroup` with `latestTotalValue: string | null` and `totalAccountCount: number`.
- Produces `AccountsListToolbar({ activeCount, archivedCount, searchQuery, showsArchivedAccounts })`.
- Produces `AccountsEmptyState({ hasSearchQuery, searchQuery, showsArchivedAccounts, ...quotaProps })`.

- [ ] **Step 1: Write failing group-total tests**

Seed two PEA accounts with latest values `100.00` and `250.00`, plus an unvalued PEA. Assert the investment group returns:

```ts
expect(group.latestTotalValue).toBe('350.00');
expect(group.totalAccountCount).toBe(3);
```

Group totals must include all matching accounts in the current status/search result, not only rows visible on the current page.

- [ ] **Step 2: Write failing toolbar tests**

Assert:

```tsx
expect(
  screen.getByRole('searchbox', { name: 'Rechercher un compte' }),
).toHaveValue('linxea');
expect(screen.getByRole('link', { name: /archivés 2/i })).toHaveAttribute(
  'href',
  '/accounts?status=archived&search=linxea',
);
expect(
  screen.getByRole('link', { name: 'Effacer la recherche' }),
).toHaveAttribute('href', '/accounts');
```

Use a GET form with hidden `status=archived` when relevant. Submitting search naturally resets page to `1` by omitting `page`.

- [ ] **Step 3: Write failing empty-state tests**

Cover three distinct states:

```ts
'Aucun compte créé pour le moment';
'Aucun compte archivé';
'Aucun compte ne correspond à « Linxea »';
```

Only first-run active empty state contains `Ajouter un compte`; only search-empty contains `Effacer la recherche`.

- [ ] **Step 4: Run focused tests and verify RED**

Run: `npx jest app/accounts/_components/accounts-list-toolbar.test.tsx app/accounts/_components/accounts-empty-state.test.tsx app/accounts/page.test.tsx --runInBand`

Expected: FAIL because the new components and group totals do not exist.

- [ ] **Step 5: Calculate complete filtered group totals before pagination**

Build metrics for the filtered account set, group all matching accounts, calculate each category total with exact money helpers, then paginate the accounts used for rendered rows. Return both complete group metadata and current-page grouped rows without using JavaScript floating-point addition.

- [ ] **Step 6: Implement toolbar and empty states**

Reuse `TabsNavigationList`, `TabsLink`, the existing input/button primitives, and URL helpers from Task 1. Use `role="search"`; give the search input a visible label or an accessible label plus persistent placeholder. Keep status counts based on all accounts.

- [ ] **Step 7: Recompose `AccountsPage`**

Replace inline cards, pagination helpers, and repeated empty-state markup with:

```tsx
<AccountsKpiStrip profile={currentProfile.profile} />
<AccountsListToolbar {...toolbarProps} />
<AccountsEmptyState {...emptyStateProps} />
<PortfolioAccountRegister {...registerProps} />
<AccountsPagination {...paginationProps} />
```

Update heading copy to `Vos comptes`. Preserve `AddPortfolioAccountDialog` and quota inputs.

- [ ] **Step 8: Run focused tests and verify GREEN**

Run: `npx jest app/accounts/page.test.tsx app/accounts/_components/accounts-list-toolbar.test.tsx app/accounts/_components/accounts-empty-state.test.tsx --runInBand`

Expected: PASS.

- [ ] **Step 9: Commit page composition**

```bash
git add app/accounts/_components/accounts-list-toolbar.tsx app/accounts/_components/accounts-list-toolbar.test.tsx app/accounts/_components/accounts-empty-state.tsx app/accounts/_components/accounts-empty-state.test.tsx app/accounts/_services/accounts-list-server-data.ts app/accounts/page.tsx app/accounts/page.test.tsx
git commit -m "feat: compose accounts financial register"
```

### Task 5: Pagination extraction and loading skeleton parity

**Files:**

- Create: `app/accounts/_components/accounts-pagination.tsx`
- Create: `app/accounts/_components/accounts-pagination.test.tsx`
- Modify: `app/accounts/loading.tsx`
- Create: `app/accounts/loading.test.tsx`
- Create: `app/accounts/error.tsx`
- Create: `app/accounts/error.test.tsx`
- Modify: `app/accounts/page.tsx`

**Interfaces:**

- Produces `AccountsPagination({ currentPage, pageCount, searchQuery, showsArchivedAccounts })`.
- Consumes `getAccountsListHref` from Task 1.
- Loading state mirrors header, four KPI strip, toolbar, group header, and register rows.

- [ ] **Step 1: Write failing pagination composition tests**

```tsx
render(
  <AccountsPagination
    currentPage={2}
    pageCount={5}
    searchQuery="pea"
    showsArchivedAccounts
  />,
);

expect(screen.getByRole('link', { name: 'Page précédente' })).toHaveAttribute(
  'href',
  '/accounts?status=archived&search=pea',
);
expect(screen.getByRole('link', { name: 'Page 3' })).toHaveAttribute(
  'href',
  '/accounts?status=archived&search=pea&page=3',
);
```

Keep current ellipsis behavior and disabled boundaries.

- [ ] **Step 2: Write a failing loading-layout test**

Assert the skeleton includes:

```ts
expect(screen.getByTestId('accounts-kpi-skeleton')).toBeVisible();
expect(screen.getAllByTestId('account-register-row-skeleton')).toHaveLength(5);
expect(screen.getByTestId('accounts-search-skeleton')).toBeVisible();
```

Also assert the old card-grid skeleton marker is absent.

- [ ] **Step 3: Write a failing recoverable error-state test**

Render `AccountsError` with `reset={resetMock}` and assert:

```ts
expect(
  screen.getByRole('heading', { name: 'Impossible de charger vos comptes' }),
).toBeVisible();
await user.click(screen.getByRole('button', { name: 'Réessayer' }));
expect(resetMock).toHaveBeenCalledTimes(1);
```

The error message must remain public-safe and must not render the supplied `Error.message` or stack.

- [ ] **Step 4: Run focused tests and verify RED**

Run: `npx jest app/accounts/_components/accounts-pagination.test.tsx app/accounts/loading.test.tsx app/accounts/error.test.tsx --runInBand`

Expected: FAIL before extraction and skeleton redesign.

- [ ] **Step 5: Extract pagination and rebuild loading state**

Move pagination page-window logic unchanged into the focused component. Rebuild `loading.tsx` with a `md:grid-cols-2 xl:grid-cols-4` KPI skeleton, toolbar skeleton, one group title, and five horizontal rows. Mobile rows must collapse using the same breakpoint classes as production rows.

- [ ] **Step 6: Implement the route error boundary**

Create a client `error.tsx` using existing `StatusAlert` and `Button` primitives. Log through the existing client-safe observability pattern if one is already used by sibling route error boundaries; otherwise do not add ad hoc logging. The only action calls the provided `reset()` callback.

- [ ] **Step 7: Run focused tests and verify GREEN**

Run: `npx jest app/accounts/_components/accounts-pagination.test.tsx app/accounts/loading.test.tsx app/accounts/error.test.tsx app/accounts/page.test.tsx --runInBand`

Expected: PASS.

- [ ] **Step 8: Commit pagination, loading, and error states**

```bash
git add app/accounts/_components/accounts-pagination.tsx app/accounts/_components/accounts-pagination.test.tsx app/accounts/loading.tsx app/accounts/loading.test.tsx app/accounts/error.tsx app/accounts/error.test.tsx app/accounts/page.tsx
git commit -m "refactor: align accounts route states"
```

### Task 6: End-to-end behavior and responsive regression coverage

**Files:**

- Modify: `tests/e2e/portfolio-accounts.spec.ts`
- Modify: `tests/e2e/auth-shell.spec.ts`
- Modify: `tests/e2e/portfolio-accounts-helpers.ts` only if a reusable seeded list helper is needed

**Interfaces:**

- Verifies the user-visible contract across active, archived, search, KPI parity, keyboard, and mobile flows.

- [ ] **Step 1: Add active-row navigation scenarios**

Seed two active accounts and verify:

```ts
const accountRow = page.getByRole('link', { name: 'Ouvrir PEA Principal' });
await expect(accountRow).toContainText('12 500,00 €');
await accountRow.click({ position: { x: 300, y: 30 } });
await expect(page).toHaveURL(getAccountRoute(accountId));
```

Repeat with keyboard focus and `Enter`. Assert no visible `À actualiser` or `À jour` copy on `/accounts`.

- [ ] **Step 2: Add search and query-composition scenarios**

Seed accounts whose match source differs: name, institution, kind, and category. Submit `Linxea`, assert only the matching account appears, navigate to page `2` when available, switch to archived, and verify `search` remains while `page` resets.

- [ ] **Step 3: Add KPI parity scenario**

For one seeded portfolio, capture the four KPI texts from `/dashboard`, navigate to `/accounts`, and assert the same four labels and normalized values. Include a partial fiscal estimate fixture and assert `Estimation partielle` remains visible.

- [ ] **Step 4: Protect archived lifecycle flows**

Update existing restore/delete selectors for the register markup. Verify archived detail remains accessible, restore works, deletion remains blocked with linked data, and deletion succeeds for an empty archived account.

- [ ] **Step 5: Add mobile overflow and touch-target assertions**

At `390 × 844`, assert:

```ts
expect(
  await page.evaluate(() => document.documentElement.scrollWidth),
).toBeLessThanOrEqual(
  await page.evaluate(() => document.documentElement.clientWidth),
);
```

Verify the four KPIs render as two columns, the full account row is the link target, and archived destructive actions have visible text.

- [ ] **Step 6: Run the accounts E2E suite and verify GREEN**

Run: `npx playwright test tests/e2e/portfolio-accounts.spec.ts tests/e2e/auth-shell.spec.ts --project=chromium`

Expected: PASS.

- [ ] **Step 7: Commit E2E coverage**

```bash
git add tests/e2e/portfolio-accounts.spec.ts tests/e2e/auth-shell.spec.ts tests/e2e/portfolio-accounts-helpers.ts
git commit -m "test: cover accounts financial register"
```

### Task 7: Production-quality visual, accessibility, and regression verification

**Files:**

- Modify only files identified by failures from the bounded verification pass.
- Verify: `/accounts`, `/accounts?status=archived`, search-empty, first-run, and quota states.

**Interfaces:**

- Produces the final verified branch; no new feature surface is introduced in this task.

- [ ] **Step 1: Run the complete unit and integration suites**

Run:

```bash
npm run test:run
npm run test:integration
npm run check:fiscal
```

Expected: all suites pass.

- [ ] **Step 2: Run the complete E2E suite**

Run: `npm run test:e2e`

Expected: all Playwright tests pass with no updated expectation hiding a product regression.

- [ ] **Step 3: Run static and production checks**

Run:

```bash
npm audit --omit=dev --audit-level=high
npm run format:check
npm run check:encoding
npm run legal:verify
npm run lint -- --no-warn-ignored
npm run typecheck
npm run build
git diff --check
```

Expected: every command exits `0`. Use the repository’s documented CI-safe local environment values for build-only secrets; do not add environment variables to the project.

- [ ] **Step 4: Run Impeccable’s mechanical detector once**

Run:

```bash
node "${CODEX_HOME:-$HOME/.codex}/skills/impeccable/scripts/detect.mjs" --json app/accounts/page.tsx app/accounts/loading.tsx app/accounts/_components
```

Expected: no unreviewed high-confidence findings. Fix confirmed findings in one bounded batch and rerun affected tests, not the detector repeatedly.

- [ ] **Step 5: Inspect the required visual matrix once**

Inspect real seeded data in:

- desktop dark;
- desktop light;
- mobile dark;
- mobile light;
- active accounts;
- archived accounts;
- first-run empty;
- search-empty;
- partial fiscal estimate;
- long-name and large-value data.

Verify arrow movement, reduced motion, complete neutral borders, uniform hover/focus background, keyboard focus, no horizontal overflow, and no prescriptive freshness language.

- [ ] **Step 6: Request final code review**

Review the complete diff against the spec with focus on calculation reuse, profile isolation, valid link/control semantics, query-state preservation, and missing regression coverage. Resolve every confirmed P0/P1/P2 finding and rerun the affected checks.

- [ ] **Step 7: Commit final bounded corrections**

```bash
git add app/accounts app/dashboard/_components components/portfolio tests/e2e
git commit -m "fix: harden accounts financial register"
```

Skip this commit when verification required no corrections.
