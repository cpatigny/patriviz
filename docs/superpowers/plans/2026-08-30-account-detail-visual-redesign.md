# Account Detail Visual Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Recompose `/accounts/[accountId]` into a clear responsive financial account workspace without changing any financial, fiscal, lifecycle, onboarding or mutation logic.

**Architecture:** Keep the existing server data loaders and domain components as the source of truth, then introduce a thin presentation shell around them. The upper account overview becomes persistent, the existing register destinations remain direct, supported fiscal content joins the same URL-addressable navigation, and the FAQ moves into one contextual drawer. Client state is limited to visual navigation feedback and disclosures; business eligibility stays server-owned.

**Tech Stack:** Next.js App Router, React Server Components, React client components, TypeScript, Tailwind CSS, Base UI primitives, Jest and Testing Library, Playwright.

**Spec:** `docs/superpowers/specs/2026-08-30-account-detail-visual-redesign-design.md`

## Global Constraints

- Change presentation, hierarchy, responsive behavior, pending feedback and accessible navigation only.
- Do not change calculations, account onboarding completion rules, authorization, quotas, lifecycle behavior, mutations, imports, filters or pagination.
- Preserve all current business copy and every message/action eligibility condition.
- Routine post-onboarding warnings must not be introduced during onboarding; preserve the exceptional “Solde indisponible” recovery state.
- Preserve the current initial account-detail section and direct URL behavior.
- Preserve the existing Patriviz logo, accent color, general font and numeric font.
- Support all 15 account kinds, all three presentation families, both themes, and desktop/tablet/phone layouts.
- Use existing shared UI primitives before adding a new primitive.
- Follow TDD: create a failing characterization or presentation test before each production change.

---

## File Structure

### New focused components

- `app/accounts/[accountId]/_components/account-detail-header.tsx`: account identity, status and responsive action layout.
- `app/accounts/[accountId]/_components/account-detail-overview.tsx`: persistent composition of summary, contextual state and essential analysis slots.
- `app/accounts/[accountId]/_components/account-summary-strip.tsx`: responsive financial metric strip; no business calculations.
- `app/accounts/[accountId]/_components/account-detail-navigation.tsx`: direct desktop/tablet tabs, mobile selector, URL construction and pending skeleton.
- `app/accounts/[accountId]/_components/account-detail-active-section.tsx`: server selection between the existing register content and existing fiscal section.
- `app/accounts/[accountId]/_components/account-frequent-questions-drawer.tsx`: account-type-aware FAQ drawer and contextual topic entry points.
- `app/accounts/[accountId]/_components/account-detail-loading-shell.tsx`: shared full-page loading geometry used by route and Suspense fallbacks.

### Existing components retained as business owners

- `account-onboarding-state.ts` remains the only onboarding completion rule owner.
- `account-onboarding-card.tsx` keeps all existing branches and actions.
- `account-detail-content.tsx` keeps local mutation state and produces the existing positions, operations and valuations panels.
- `account-summary-cards.tsx` keeps tax detail drawers and existing summary derivations while delegating outer metric layout.
- `account-analysis-section.tsx` keeps analysis eligibility and chart data presentation.
- `account-fiscal-section.tsx` keeps fiscal support and data loading.
- `account-detail-faq-section.tsx` keeps account-kind FAQ item selection until its visual section is replaced by the drawer.

---

### Task 1: Freeze the Existing Business-State Contract

**Files:**

- Create: `app/accounts/[accountId]/_components/account-detail-visual-contract.test.tsx`
- Modify: none
- Reference: `app/accounts/[accountId]/page.test.tsx`
- Reference: `app/accounts/[accountId]/_components/account-onboarding-state.test.ts`
- Reference: `app/accounts/[accountId]/_components/account-summary-cards.test.tsx`
- Reference: `app/accounts/[accountId]/_tax/account-fiscal-section.test.tsx`

**Interfaces:**

- Consumes: existing exported account components and `isAccountOnboardingPending()`.
- Produces: characterization tests that every later task must keep green.

- [ ] **Step 1: Write the characterization matrix**

Create table-driven tests with named cases for the three presentation families and special states:

```tsx
const VISUAL_CONTRACT_CASES = [
  { kind: PORTFOLIO_ACCOUNT_KINDS.pea, family: 'position', fiscal: true },
  {
    kind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
    family: 'support',
    fiscal: true,
  },
  {
    kind: PORTFOLIO_ACCOUNT_KINDS.savingsBookletA,
    family: 'balance',
    fiscal: false,
  },
  {
    kind: PORTFOLIO_ACCOUNT_KINDS.termDeposit,
    family: 'balance',
    fiscal: false,
  },
] as const;
```

Assert for each case that current labels, action eligibility, fiscal support and FAQ questions remain unchanged. Add explicit tests for active, archived, onboarding, established, quota-reached and “Solde indisponible” states.

- [ ] **Step 2: Add the onboarding warning boundary assertions**

Use existing fixtures to assert that onboarding guidance renders, routine post-onboarding quality warnings are absent in the onboarding fixture, the exceptional recovery message remains available, and informational content still renders in an established account.

```tsx
expect(screen.getByText(/prochaine étape/i)).toBeVisible();
expect(screen.queryByText(/liquidités négatives/i)).not.toBeInTheDocument();
expect(screen.getByText(/solde indisponible/i)).toBeVisible();
```

- [ ] **Step 3: Run the contract tests and record the baseline**

Run:

```bash
npm run test:run -- app/accounts/[accountId]/_components/account-detail-visual-contract.test.tsx
```

Expected: PASS against the pre-refactor implementation. If a proposed assertion fails, correct the fixture or document the actual current condition; do not change production behavior in this task.

- [ ] **Step 4: Commit the characterization contract**

```bash
git add app/accounts/[accountId]/_components/account-detail-visual-contract.test.tsx
git commit -m "test: freeze account detail visual contract"
```

---

### Task 2: Build the Responsive Account Header and Action Hierarchy

**Files:**

- Create: `app/accounts/[accountId]/_components/account-detail-header.tsx`
- Create: `app/accounts/[accountId]/_components/account-detail-header.test.tsx`
- Modify: `app/accounts/[accountId]/page.tsx`
- Modify: `app/accounts/[accountId]/_components/account-header-actions-section.tsx`
- Modify: `app/accounts/[accountId]/_components/account-header-actions-section.test.tsx`

**Interfaces:**

- Consumes: `PortfolioAccountDetail`, existing `AccountHeaderActionsSection` server data, `AccountHeaderMetadata`, term-deposit data and all existing action components.
- Produces: `AccountDetailHeader(props)` and presentation modes `primary`, `secondaryMenu`, and `archived` without changing action eligibility.

- [ ] **Step 1: Write failing header composition tests**

Cover:

```tsx
expect(screen.getByRole('heading', { name: account.name })).toBeVisible();
expect(screen.getByText('Compte archivé')).toBeVisible();
expect(
  screen.getByRole('button', { name: /ouvrir les actions du compte/i }),
).toBeVisible();
expect(screen.getAllByRole('button', { name: /importer/i })).toHaveLength(1);
```

Add tests for active desktop, active phone, archived, deletion-blocked and term-deposit metadata. Assert each command appears once in the DOM at a given breakpoint presentation.

- [ ] **Step 2: Run the focused tests to verify the new shell is missing**

```bash
npm run test:run -- app/accounts/[accountId]/_components/account-detail-header.test.tsx app/accounts/[accountId]/_components/account-header-actions-section.test.tsx
```

Expected: FAIL because `AccountDetailHeader` and the new presentation modes do not exist.

- [ ] **Step 3: Implement the header shell**

Create a server-safe component with this public shape:

```tsx
type AccountDetailHeaderProps = {
  account: PortfolioAccountDetail;
  actions: ReactNode;
  helpTrigger: ReactNode;
  termDepositOverview: ReactNode;
};

export function AccountDetailHeader({
  account,
  actions,
  helpTrigger,
  termDepositOverview,
}: AccountDetailHeaderProps) {
  return (
    <header className="space-y-5 border-b border-border pb-6">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 space-y-2">
          <p className="text-sm font-semibold text-accent">
            {PORTFOLIO_ACCOUNT_KIND_LABELS[account.kind]}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="break-words text-3xl font-semibold tracking-tight text-foreground">
              {account.name}
            </h1>
            {account.isArchived ? <Badge>Compte archivé</Badge> : null}
          </div>
          <AccountHeaderMetadata
            institution={account.institution}
            openedAt={account.openedAt}
          />
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          {helpTrigger}
          {actions}
        </div>
      </div>
      {termDepositOverview}
    </header>
  );
}
```

Use `text-foreground`, design tokens and existing button primitives. Integrate archived state beside the identity while retaining its existing explanatory message when the account is read-only. Keep term-deposit facts in the header/summary flow without recomputing them.

- [ ] **Step 4: Consolidate action presentations**

Replace the current duplicated desktop/mobile render branches with one responsive action group. Keep the existing server-loaded booleans and existing action components. Expose exactly one primary existing action and put Edit/Archive/Restore/Delete in the existing menu primitives where the validated design requires them.

- [ ] **Step 5: Replace the page header markup**

Compose `AccountDetailHeader` in `page.tsx`, passing existing Suspense-backed action and term-deposit nodes. Do not alter loaders, quota inputs or deletion blocking promises.

- [ ] **Step 6: Run focused and page tests**

```bash
npm run test:run -- app/accounts/[accountId]/_components/account-detail-header.test.tsx app/accounts/[accountId]/_components/account-header-actions-section.test.tsx app/accounts/[accountId]/page.test.tsx
```

Expected: PASS.

- [ ] **Step 7: Commit the header**

```bash
git add app/accounts/[accountId]/page.tsx app/accounts/[accountId]/_components/account-detail-header.tsx app/accounts/[accountId]/_components/account-detail-header.test.tsx app/accounts/[accountId]/_components/account-header-actions-section.tsx app/accounts/[accountId]/_components/account-header-actions-section.test.tsx
git commit -m "feat: redesign account detail header"
```

---

### Task 3: Replace Summary Cards with an Adaptive Financial Strip

**Files:**

- Create: `app/accounts/[accountId]/_components/account-summary-strip.tsx`
- Create: `app/accounts/[accountId]/_components/account-summary-strip.test.tsx`
- Modify: `app/accounts/[accountId]/_components/account-summary-cards.tsx`
- Modify: `app/accounts/[accountId]/_components/account-summary-cards.test.tsx`
- Modify: `app/accounts/[accountId]/_components/account-summary-section.tsx`

**Interfaces:**

- Consumes: existing formatted values, existing tax detail drawers and existing account summary conditions.
- Produces: `AccountSummaryStrip({ children, metricCount })` and `AccountSummaryMetric` presentation primitives.

- [ ] **Step 1: Write failing adaptive-layout tests**

Assert one metric for single-balance accounts, two for support accounts and three for position accounts using current fixtures. Assert there are no placeholder metrics and that warning content remains attached to the same metric condition.

```tsx
expect(screen.getAllByTestId('account-summary-metric')).toHaveLength(3);
expect(
  screen.queryByTestId('account-summary-placeholder'),
).not.toBeInTheDocument();
```

- [ ] **Step 2: Run the summary tests to verify failure**

```bash
npm run test:run -- app/accounts/[accountId]/_components/account-summary-strip.test.tsx app/accounts/[accountId]/_components/account-summary-cards.test.tsx
```

Expected: FAIL because the strip primitives do not exist.

- [ ] **Step 3: Implement presentation-only strip primitives**

```tsx
export function AccountSummaryStrip({ children }: { children: ReactNode }) {
  return (
    <section className="grid grid-cols-1 border-y border-border sm:grid-cols-2 xl:auto-cols-fr xl:grid-flow-col">
      {children}
    </section>
  );
}

export function AccountSummaryMetric(props: {
  label: ReactNode;
  value: ReactNode;
  detail?: ReactNode;
  status?: ReactNode;
}) {
  return (
    <div
      className="min-w-0 border-border py-4 sm:px-5 sm:first:pl-0"
      data-testid="account-summary-metric"
    >
      <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {props.label}
      </div>
      <div className="mt-2 font-mono text-xl font-semibold tabular-nums text-foreground">
        {props.value}
      </div>
      {props.detail ? (
        <div className="mt-1 text-xs text-muted-foreground">{props.detail}</div>
      ) : null}
      {props.status}
    </div>
  );
}
```

Use the existing mono/tabular value typography. Let the actual children determine the number of columns; do not branch on guessed metric counts inside the primitive.

- [ ] **Step 4: Recompose existing summary derivations**

Keep `getBalanceOperationsDifference`, unrealized gain, tax status, cash balance and valuation date calculations unchanged. Replace only the outer `Card` shells with `AccountSummaryMetric`. Keep existing drawers and warnings wired to their original values and conditions.

- [ ] **Step 5: Integrate term-deposit facts without duplicating values**

Render existing contract facts adjacent to the balance summary using the values already loaded by `TermDepositOverviewCard`; do not move or duplicate date/rate calculations.

- [ ] **Step 6: Run summary, fiscal and page regressions**

```bash
npm run test:run -- app/accounts/[accountId]/_components/account-summary-strip.test.tsx app/accounts/[accountId]/_components/account-summary-cards.test.tsx app/accounts/[accountId]/page.test.tsx app/accounts/[accountId]/_tax/account-fiscal-card.test.tsx
```

Expected: PASS with unchanged displayed financial values.

- [ ] **Step 7: Commit the financial summary**

```bash
git add app/accounts/[accountId]/_components/account-summary-strip.tsx app/accounts/[accountId]/_components/account-summary-strip.test.tsx app/accounts/[accountId]/_components/account-summary-cards.tsx app/accounts/[accountId]/_components/account-summary-cards.test.tsx app/accounts/[accountId]/_components/account-summary-section.tsx app/accounts/[accountId]/page.tsx
git commit -m "feat: add adaptive account financial summary"
```

---

### Task 4: Compact the Onboarding and Preserve Message Semantics

**Files:**

- Modify: `app/accounts/[accountId]/_components/account-onboarding-card.tsx`
- Modify: `app/accounts/[accountId]/_components/account-onboarding-card.test.tsx`
- Modify: `app/accounts/[accountId]/_components/account-onboarding-section.tsx`
- Modify: `app/accounts/[accountId]/_components/account-onboarding-section.test.tsx`
- Modify: `app/accounts/[accountId]/page.tsx`

**Interfaces:**

- Consumes: unchanged `isAccountOnboardingPending()` output and every current onboarding action callback.
- Produces: the same `AccountOnboardingCard` public API with a compact recommended-step presentation and secondary disclosure.

- [ ] **Step 1: Add failing visual hierarchy tests to every onboarding family**

For position, support, single-balance and term-deposit fixtures, assert one dominant CTA is visible and alternatives are available through a disclosure labeled “Autres façons de démarrer”. Keep direct assertions for all existing dialog triggers after opening the disclosure.

- [ ] **Step 2: Add message classification regressions**

Assert routine established-account warnings are not introduced into onboarding renders, informational onboarding copy remains, and “Solde indisponible” still uses its current recovery branch.

- [ ] **Step 3: Run onboarding tests to verify failure**

```bash
npm run test:run -- app/accounts/[accountId]/_components/account-onboarding-card.test.tsx app/accounts/[accountId]/_components/account-onboarding-section.test.tsx app/accounts/[accountId]/_components/account-detail-visual-contract.test.tsx
```

Expected: FAIL on the new compact/disclosure expectations only.

- [ ] **Step 4: Recompose each existing branch without changing its condition**

Extract a visual wrapper inside the same file:

```tsx
function OnboardingNextStep({
  eyebrow,
  title,
  description,
  primaryAction,
  alternateActions,
}: {
  eyebrow: string;
  title: string;
  description: string;
  primaryAction: ReactNode;
  alternateActions?: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-accent">
            {eyebrow}
          </p>
          <h2 className="mt-2 text-lg font-semibold text-foreground">
            {title}
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">{description}</p>
        </div>
        <div className="w-full sm:w-auto">{primaryAction}</div>
      </div>
      {alternateActions ? (
        <details className="mt-4 border-t border-border pt-4">
          <summary className="cursor-pointer text-sm font-medium text-muted-foreground">
            Autres façons de démarrer
          </summary>
          <div className="mt-4">{alternateActions}</div>
        </details>
      ) : null}
    </section>
  );
}
```

Feed it the actions already chosen by each branch. Do not rewrite the branch predicates or completion rules.

- [ ] **Step 5: Move onboarding below the summary in `page.tsx`**

Reorder existing Suspense regions so users see account identity and financial state before setup guidance. Preserve the same `AccountOnboardingSection` props and fallback behavior.

- [ ] **Step 6: Run the onboarding and page suite**

```bash
npm run test:run -- app/accounts/[accountId]/_components/account-onboarding-card.test.tsx app/accounts/[accountId]/_components/account-onboarding-section.test.tsx app/accounts/[accountId]/_components/account-detail-visual-contract.test.tsx app/accounts/[accountId]/page.test.tsx
```

Expected: PASS.

- [ ] **Step 7: Commit the onboarding presentation**

```bash
git add app/accounts/[accountId]/page.tsx app/accounts/[accountId]/_components/account-onboarding-card.tsx app/accounts/[accountId]/_components/account-onboarding-card.test.tsx app/accounts/[accountId]/_components/account-onboarding-section.tsx app/accounts/[accountId]/_components/account-onboarding-section.test.tsx
git commit -m "feat: clarify account onboarding hierarchy"
```

---

### Task 5: Create the Persistent Account Overview

**Files:**

- Create: `app/accounts/[accountId]/_components/account-detail-overview.tsx`
- Create: `app/accounts/[accountId]/_components/account-detail-overview.test.tsx`
- Modify: `app/accounts/[accountId]/page.tsx`
- Modify: `app/accounts/[accountId]/_components/account-analysis-section.tsx`
- Modify: `app/accounts/[accountId]/_components/account-analysis-section.test.tsx`

**Interfaces:**

- Consumes: existing summary, onboarding and `AccountAnalysisSectionServer` nodes.
- Produces: `AccountDetailOverview({ summary, state, onboarding, analysis })` which controls layout only.

- [ ] **Step 1: Write failing ordering and conditional-content tests**

Assert DOM order is header → summary → account state/onboarding → analysis → navigation. Assert analysis still disappears under the same `shouldShowAnalysis` conditions and no empty analysis cards are manufactured.

- [ ] **Step 2: Run overview tests to verify failure**

```bash
npm run test:run -- app/accounts/[accountId]/_components/account-detail-overview.test.tsx app/accounts/[accountId]/_components/account-analysis-section.test.tsx app/accounts/[accountId]/page.test.tsx
```

Expected: FAIL because the overview wrapper and new order do not exist.

- [ ] **Step 3: Implement the overview composition**

```tsx
export function AccountDetailOverview(props: {
  summary: ReactNode;
  state?: ReactNode;
  onboarding?: ReactNode;
  analysis?: ReactNode;
}) {
  return (
    <section aria-label="Vue d’ensemble du compte" className="space-y-5">
      {props.summary}
      {props.state}
      {props.onboarding}
      {props.analysis}
    </section>
  );
}
```

Keep analysis eligibility inside `account-analysis-section.tsx`. Change only outer card density and responsive layout to match the validated primary-chart/secondary-summary composition.

- [ ] **Step 4: Reorder page Suspense regions**

Compose the existing summary, archived/status message, onboarding and analysis server components through the overview slots. Reuse existing fallbacks until Task 9 replaces their geometry.

- [ ] **Step 5: Run overview and analytics regressions**

```bash
npm run test:run -- app/accounts/[accountId]/_components/account-detail-overview.test.tsx app/accounts/[accountId]/_components/account-analysis-section.test.tsx app/accounts/[accountId]/_components/account-analysis-section-refresh.test.tsx app/accounts/[accountId]/page.test.tsx
```

Expected: PASS with identical analysis data and visibility.

- [ ] **Step 6: Commit the overview**

```bash
git add app/accounts/[accountId]/page.tsx app/accounts/[accountId]/_components/account-detail-overview.tsx app/accounts/[accountId]/_components/account-detail-overview.test.tsx app/accounts/[accountId]/_components/account-analysis-section.tsx app/accounts/[accountId]/_components/account-analysis-section.test.tsx
git commit -m "feat: add persistent account overview"
```

---

### Task 6: Unify Direct Register and Fiscal Navigation

**Files:**

- Create: `app/accounts/[accountId]/_components/account-detail-navigation.tsx`
- Create: `app/accounts/[accountId]/_components/account-detail-navigation.test.tsx`
- Create: `app/accounts/[accountId]/_components/account-detail-active-section.tsx`
- Create: `app/accounts/[accountId]/_components/account-detail-active-section.test.tsx`
- Modify: `app/accounts/[accountId]/_components/account-detail-tab-values.ts`
- Create: `app/accounts/[accountId]/_components/account-detail-tab-values.test.ts`
- Modify: `app/accounts/[accountId]/_components/account-detail-tabs.tsx`
- Modify: `app/accounts/[accountId]/_components/account-detail-tabs.test.tsx`
- Modify: `app/accounts/[accountId]/_components/account-detail-content.tsx`
- Modify: `app/accounts/[accountId]/_components/account-detail-content.test.tsx`
- Modify: `app/accounts/[accountId]/_components/account-detail-content-section.tsx`
- Modify: `app/accounts/[accountId]/_tax/account-fiscal-section.tsx`
- Modify: `app/accounts/[accountId]/page.tsx`

**Interfaces:**

- Consumes: `supportsAccountFiscalCard(account.kind)`, existing `AccountDetailContentSection`, existing `AccountFiscalSection` and existing URL query key `tab`.
- Produces: `ACCOUNT_DETAIL_TAB_VALUES.fiscal`, `resolveAccountDetailTabForAccount()`, `AccountDetailNavigation` and `AccountDetailActiveSection`.

- [ ] **Step 1: Add failing tab-value and account-eligibility tests**

```ts
expect(parseAccountDetailTabValue('fiscal')).toBe('fiscal');
expect(
  resolveAccountDetailTabForAccount('fiscal', PORTFOLIO_ACCOUNT_KINDS.pea),
).toBe('fiscal');
expect(
  resolveAccountDetailTabForAccount(
    'fiscal',
    PORTFOLIO_ACCOUNT_KINDS.savingsBookletA,
  ),
).toBe('positions');
```

Assert missing/invalid values still resolve to the existing positions default.

- [ ] **Step 2: Add failing responsive navigation tests**

Assert desktop/tablet direct links, phone compact selector, conditional fiscal entry, preserved query parameters, modified-click behavior, immediate optimistic label and a scoped skeleton.

```tsx
expect(
  screen.getByRole('navigation', { name: 'Sections du compte' }),
).toBeVisible();
expect(
  screen.getByRole('button', { name: /section : supports/i }),
).toBeVisible();
expect(
  screen.queryByRole('link', { name: 'Fiscalité' }),
).not.toBeInTheDocument();
```

- [ ] **Step 3: Run navigation tests to verify failure**

```bash
npm run test:run -- app/accounts/[accountId]/_components/account-detail-navigation.test.tsx app/accounts/[accountId]/_components/account-detail-tabs.test.tsx app/accounts/[accountId]/_components/account-detail-active-section.test.tsx
```

Expected: FAIL on fiscal and mobile-selector expectations.

- [ ] **Step 4: Extend the tab value model safely**

Add `fiscal: 'fiscal'` to `ACCOUNT_DETAIL_TAB_VALUES`. Implement:

```ts
export function resolveAccountDetailTabForAccount(
  requestedTab: AccountDetailTabValue,
  accountKind: PortfolioAccountKind,
): AccountDetailTabValue {
  return requestedTab === ACCOUNT_DETAIL_TAB_VALUES.fiscal &&
    !supportsAccountFiscalCard(accountKind)
    ? ACCOUNT_DETAIL_TAB_VALUES.positions
    : requestedTab;
}
```

Call this after account loading in `page.tsx`; do not change the raw parser’s default.

- [ ] **Step 5: Implement the responsive navigation shell**

Reuse the dashboard mobile popover pattern and shared tabs primitives. Desktop/tablet render direct links. Phone renders one trigger `Section : {activeLabel}` and the same eligible links inside a popover. Preserve URL parameters via the current `getTabHref` approach.

Give each link and panel stable IDs:

```tsx
const tabId = `account-section-tab-${tab}`;
const panelId = `account-section-panel-${tab}`;
```

Wire `aria-controls`, `aria-labelledby`, selected state and focus behavior according to the rendered primitive. Mark obscured content `inert` and `aria-hidden` during the pending overlay.

- [ ] **Step 6: Extract server active-section selection**

`AccountDetailActiveSection` accepts the exact existing data promises and props plus the resolved tab. It returns `AccountFiscalSection` only for the eligible fiscal tab; otherwise it returns `AccountDetailContentSection` unchanged.

Remove the tab shell from inside `AccountDetailContent`; keep its local mutation state and active register panel selection. Wrap the server-selected node once in `AccountDetailNavigation` from `page.tsx`.

- [ ] **Step 7: Add section-specific pending skeletons**

Preserve current positions, operations and valuations skeletons. Add a fiscal skeleton that matches the fiscal section heading and primary panel instead of a generic chart.

- [ ] **Step 8: Run navigation, content, fiscal and URL tests**

```bash
npm run test:run -- app/accounts/[accountId]/_components/account-detail-tab-values.test.ts app/accounts/[accountId]/_components/account-detail-navigation.test.tsx app/accounts/[accountId]/_components/account-detail-tabs.test.tsx app/accounts/[accountId]/_components/account-detail-active-section.test.tsx app/accounts/[accountId]/_components/account-detail-content.test.tsx app/accounts/[accountId]/_tax/account-fiscal-section.test.tsx app/accounts/[accountId]/page.test.tsx
```

Expected: PASS.

- [ ] **Step 9: Commit direct account navigation**

```bash
git add app/accounts/[accountId]/page.tsx app/accounts/[accountId]/_components/account-detail-tab-values.ts app/accounts/[accountId]/_components/account-detail-navigation.tsx app/accounts/[accountId]/_components/account-detail-navigation.test.tsx app/accounts/[accountId]/_components/account-detail-active-section.tsx app/accounts/[accountId]/_components/account-detail-active-section.test.tsx app/accounts/[accountId]/_components/account-detail-tabs.tsx app/accounts/[accountId]/_components/account-detail-tabs.test.tsx app/accounts/[accountId]/_components/account-detail-content.tsx app/accounts/[accountId]/_components/account-detail-content.test.tsx app/accounts/[accountId]/_components/account-detail-content-section.tsx app/accounts/[accountId]/_tax/account-fiscal-section.tsx
git commit -m "feat: unify account section navigation"
```

---

### Task 7: Move Frequent Questions into a Contextual Drawer

**Files:**

- Create: `app/accounts/[accountId]/_components/account-frequent-questions-drawer.tsx`
- Create: `app/accounts/[accountId]/_components/account-frequent-questions-drawer.test.tsx`
- Modify: `app/accounts/[accountId]/_components/account-detail-faq-section.tsx`
- Modify: `app/accounts/[accountId]/_components/account-detail-faq-section.test.tsx`
- Modify: `app/accounts/[accountId]/_components/account-detail-header.tsx`
- Modify: relevant section headers in `positions-section.tsx`, `transactions-section.tsx`, `valuations-section.tsx`, and `account-fiscal-section.tsx`
- Modify: corresponding section tests
- Modify: `app/accounts/[accountId]/page.tsx`

**Interfaces:**

- Consumes: unchanged `getAccountDetailFaqItems(accountKind)` output and existing Drawer/Accordion primitives.
- Produces: `AccountFrequentQuestionsDrawer({ accountKind, initialTopic?, trigger })` and contextual topic triggers.

- [ ] **Step 1: Write failing drawer-content preservation tests**

For representative balance, position, support, crypto and term-deposit accounts, compare every question returned by `getAccountDetailFaqItems()` with the rendered drawer questions.

```tsx
for (const item of getAccountDetailFaqItems(accountKind)) {
  expect(screen.getByRole('button', { name: item.question })).toBeVisible();
}
```

Assert the page no longer renders a bottom `Questions fréquentes` section before the drawer is opened.

- [ ] **Step 2: Write failing trigger and topic tests**

Assert the global `?` trigger has accessible name “Ouvrir les questions fréquentes”. Assert “Comprendre les supports” opens the same drawer with Supports selected. Add corresponding operations, valuations and fiscal topic tests without duplicating FAQ data.

- [ ] **Step 3: Run FAQ tests to verify failure**

```bash
npm run test:run -- app/accounts/[accountId]/_components/account-frequent-questions-drawer.test.tsx app/accounts/[accountId]/_components/account-detail-faq-section.test.tsx
```

Expected: FAIL because the drawer does not exist.

- [ ] **Step 4: Implement one shared drawer**

Keep `getAccountDetailFaqItems()` as the account-kind selector. Add a presentation-only topic map that groups existing items without changing their question or answer strings. The header trigger opens the general topic; contextual links set the initial visible topic.

Use the existing full-screen mobile Drawer treatment and keep accordion semantics.

- [ ] **Step 5: Remove only the persistent bottom rendering**

Delete `<AccountDetailFaqSection accountKind={account.kind} />` from the bottom of `page.tsx`. Keep its selection helper exported and used by the drawer. Do not delete any FAQ item constants.

- [ ] **Step 6: Run FAQ, section and page tests**

```bash
npm run test:run -- app/accounts/[accountId]/_components/account-frequent-questions-drawer.test.tsx app/accounts/[accountId]/_components/account-detail-faq-section.test.tsx app/accounts/[accountId]/_components/positions-section.test.tsx app/accounts/[accountId]/_components/transactions-section.test.tsx app/accounts/[accountId]/_components/valuations-section.test.tsx app/accounts/[accountId]/_tax/account-fiscal-section.test.tsx app/accounts/[accountId]/page.test.tsx
```

Expected: PASS with the same FAQ content available on demand.

- [ ] **Step 7: Commit contextual frequent questions**

```bash
git add app/accounts/[accountId]/page.tsx app/accounts/[accountId]/_components/account-frequent-questions-drawer.tsx app/accounts/[accountId]/_components/account-frequent-questions-drawer.test.tsx app/accounts/[accountId]/_components/account-detail-faq-section.tsx app/accounts/[accountId]/_components/account-detail-faq-section.test.tsx app/accounts/[accountId]/_components/account-detail-header.tsx app/accounts/[accountId]/_components/positions-section.tsx app/accounts/[accountId]/_components/positions-section.test.tsx app/accounts/[accountId]/_components/transactions-section.tsx app/accounts/[accountId]/_components/transactions-section.test.tsx app/accounts/[accountId]/_components/valuations-section.tsx app/accounts/[accountId]/_components/valuations-section.test.tsx app/accounts/[accountId]/_tax/account-fiscal-section.tsx app/accounts/[accountId]/_tax/account-fiscal-section.test.tsx
git commit -m "feat: add contextual account frequent questions"
```

---

### Task 8: Align Register Surfaces with the New Responsive Hierarchy

**Files:**

- Modify: `app/accounts/[accountId]/_components/positions-section.tsx`
- Modify: `app/accounts/[accountId]/_components/positions-section.test.tsx`
- Modify: `app/accounts/[accountId]/_components/transaction-history-groups.tsx`
- Modify: `app/accounts/[accountId]/_components/transactions-section.tsx`
- Modify: `app/accounts/[accountId]/_components/transactions-section.test.tsx`
- Modify: `app/accounts/[accountId]/_components/valuation-history-groups.tsx`
- Modify: `app/accounts/[accountId]/_components/valuations-section.tsx`
- Modify: `app/accounts/[accountId]/_components/valuations-section.test.tsx`
- Modify: `app/accounts/[accountId]/_tax/account-fiscal-section.tsx`

**Interfaces:**

- Consumes: all current section props, display helpers, row-action disclosures, filters and pagination.
- Produces: unchanged section public APIs with desktop tables, tablet intermediate layouts and phone cards matching `/accounts`.

- [ ] **Step 1: Add failing responsive structure assertions**

For each section, assert desktop table semantics remain, phone items have independent card boundaries, actions retain accessible labels, and no data field is lost between desktop and mobile render paths.

- [ ] **Step 2: Run section tests to verify the new visual assertions fail**

```bash
npm run test:run -- app/accounts/[accountId]/_components/positions-section.test.tsx app/accounts/[accountId]/_components/transactions-section.test.tsx app/accounts/[accountId]/_components/valuations-section.test.tsx app/accounts/[accountId]/_tax/account-fiscal-section.test.tsx
```

Expected: FAIL only on the new token/layout assertions.

- [ ] **Step 3: Apply the validated visual system**

Use existing responsive breakpoints and `MobileDataRow` where it already owns semantic value pairs. Replace hard-coded `text-white` and `text-zinc-*` with `text-foreground`, `text-muted-foreground` and status tokens. Keep current data formatting and action components untouched.

- [ ] **Step 4: Verify informational and warning placement**

Keep section-specific messages inside their owning sections. Do not lift valuation coverage, archived support, transaction-history or fiscal-assumption messages into the global overview.

- [ ] **Step 5: Run section and mutation-dialog regressions**

```bash
npm run test:run -- app/accounts/[accountId]/_components/positions-section.test.tsx app/accounts/[accountId]/_components/transactions-section.test.tsx app/accounts/[accountId]/_components/valuations-section.test.tsx app/accounts/[accountId]/_components/account-detail-mutation-refresh.test.tsx
```

Expected: PASS.

- [ ] **Step 6: Commit responsive register surfaces**

```bash
git add app/accounts/[accountId]/_components/positions-section.tsx app/accounts/[accountId]/_components/positions-section.test.tsx app/accounts/[accountId]/_components/transaction-history-groups.tsx app/accounts/[accountId]/_components/transactions-section.tsx app/accounts/[accountId]/_components/transactions-section.test.tsx app/accounts/[accountId]/_components/valuation-history-groups.tsx app/accounts/[accountId]/_components/valuations-section.tsx app/accounts/[accountId]/_components/valuations-section.test.tsx app/accounts/[accountId]/_tax/account-fiscal-section.tsx
git commit -m "feat: refine responsive account registers"
```

---

### Task 9: Rebuild Loading and Pending States to Match the New Page

**Files:**

- Create: `app/accounts/[accountId]/_components/account-detail-loading-shell.tsx`
- Create: `app/accounts/[accountId]/_components/account-detail-loading-shell.test.tsx`
- Modify: `app/accounts/[accountId]/loading.tsx`
- Modify: `app/accounts/[accountId]/loading.test.tsx`
- Modify: `app/accounts/[accountId]/page.tsx`
- Modify: `app/accounts/[accountId]/page.test.tsx`
- Modify: `app/accounts/[accountId]/_components/account-detail-navigation.tsx`
- Modify: `app/accounts/[accountId]/_components/account-detail-navigation.test.tsx`

**Interfaces:**

- Consumes: validated final page order and section-specific navigation skeletons.
- Produces: one shared loading shell whose geometry matches the header, adaptive summary, overview, navigation and active register.

- [ ] **Step 1: Write failing geometry tests**

Assert the skeleton order matches loaded DOM order, does not render four fixed KPI placeholders, does not place charts after the register, and uses the mobile compact-selector skeleton at phone width.

- [ ] **Step 2: Run loading tests to verify failure**

```bash
npm run test:run -- app/accounts/[accountId]/loading.test.tsx app/accounts/[accountId]/_components/account-detail-loading-shell.test.tsx app/accounts/[accountId]/_components/account-detail-navigation.test.tsx
```

Expected: FAIL against the old skeleton.

- [ ] **Step 3: Implement the shared loading shell**

Create named regions in the same order as the loaded page:

```tsx
export function AccountDetailLoadingShell() {
  return (
    <div aria-label="Chargement du compte" aria-busy="true" role="status">
      <AccountHeaderSkeleton />
      <AccountSummaryStripSkeleton />
      <AccountOverviewSkeleton />
      <AccountNavigationSkeleton />
      <AccountRegisterSkeleton />
    </div>
  );
}
```

Use flexible CSS rather than account data guesses. Reuse the same region components for route loading and page Suspense fallbacks.

- [ ] **Step 4: Run loading and page tests**

```bash
npm run test:run -- app/accounts/[accountId]/loading.test.tsx app/accounts/[accountId]/_components/account-detail-loading-shell.test.tsx app/accounts/[accountId]/_components/account-detail-navigation.test.tsx app/accounts/[accountId]/page.test.tsx
```

Expected: PASS.

- [ ] **Step 5: Commit loading states**

```bash
git add app/accounts/[accountId]/loading.tsx app/accounts/[accountId]/loading.test.tsx app/accounts/[accountId]/page.tsx app/accounts/[accountId]/page.test.tsx app/accounts/[accountId]/_components/account-detail-loading-shell.tsx app/accounts/[accountId]/_components/account-detail-loading-shell.test.tsx app/accounts/[accountId]/_components/account-detail-navigation.tsx app/accounts/[accountId]/_components/account-detail-navigation.test.tsx
git commit -m "feat: align account detail loading states"
```

---

### Task 10: Add Production Regression and Visual Coverage

**Files:**

- Modify: `tests/e2e/portfolio-accounts.spec.ts`
- Modify: `tests/e2e/portfolio-valuations.spec.ts`
- Modify: `tests/e2e/portfolio-tax-estimates.spec.ts`
- Modify: `tests/e2e/auth-shell.spec.ts`
- Modify: `app/accounts/[accountId]/page.test.tsx`
- Modify: tests discovered by the final affected-suite run

**Interfaces:**

- Consumes: completed account detail visual shell and unchanged test fixtures.
- Produces: regression coverage proving the redesign changes presentation only.

- [ ] **Step 1: Add representative E2E scenarios**

Cover one account from each presentation family plus archived and onboarding states:

```ts
test('keeps account data and direct sections coherent after the visual redesign', async ({
  page,
}) => {
  await page.goto(`/accounts/${accountId}?tab=valuations`);
  await expect(page.getByRole('heading', { name: accountName })).toBeVisible();
  await expect(
    page.getByRole('region', { name: /valorisations/i }),
  ).toBeVisible();
  await expect(page.getByText(expectedAccountValue)).toBeVisible();
});
```

Add fiscal direct-link coverage for a supported account and fallback coverage for an unsupported account.

- [ ] **Step 2: Add onboarding/warning E2E coverage**

Assert the onboarding state shows its next step and no routine data-quality warning, then complete the existing onboarding flow and assert the established informational/warning state follows the existing data conditions.

- [ ] **Step 3: Add FAQ drawer and responsive navigation coverage**

On desktop, open `?` and assert all account-specific questions. On phone, open the compact section selector, navigate to Operations, assert the scoped skeleton appears immediately, then assert the operations region loads.

- [ ] **Step 4: Add mobile action uniqueness and archived coverage**

Assert each account action is exposed once, archived accounts remain read-only, and restore/delete behavior is still reachable.

- [ ] **Step 5: Run the focused E2E files**

```bash
npx playwright test tests/e2e/portfolio-accounts.spec.ts tests/e2e/portfolio-valuations.spec.ts tests/e2e/portfolio-tax-estimates.spec.ts tests/e2e/auth-shell.spec.ts --project=chromium
```

Expected: PASS.

- [ ] **Step 6: Run the affected unit and integration suites**

```bash
npm run test:run -- app/accounts/[accountId]
npm run test:integration
npm run check:fiscal
```

Expected: PASS with no changed financial or fiscal assertions.

- [ ] **Step 7: Commit regression coverage**

```bash
git add tests/e2e/portfolio-accounts.spec.ts tests/e2e/portfolio-valuations.spec.ts tests/e2e/portfolio-tax-estimates.spec.ts tests/e2e/auth-shell.spec.ts app/accounts/[accountId]
git commit -m "test: cover redesigned account detail states"
```

---

### Task 11: Final Quality Gate and Bounded Visual Review

**Files:**

- Modify: only files required by failures found in this task
- Review: all files changed since the first implementation commit

**Interfaces:**

- Consumes: complete implementation and regression suite.
- Produces: production-ready branch with verified themes, breakpoints, accessibility and CI parity.

- [ ] **Step 1: Run static and policy checks**

```bash
npm audit --omit=dev --audit-level=high
npm run format:check
npm run check:encoding
npm run legal:verify
npm run lint
npm run typecheck
git diff --check staging...HEAD
```

Expected: all commands exit 0.

- [ ] **Step 2: Run all automated test layers**

```bash
npm run test:run
npm run test:integration
npm run check:fiscal
npm run test:e2e
```

Expected: all suites pass with zero failures.

- [ ] **Step 3: Run the production build**

Use the repository’s documented local production environment values without writing secrets to tracked files:

```powershell
$env:APP_ALLOWED_HOSTS='localhost'
$env:CRON_SECRET='local-build-verification-secret-1234567890'
npm run build
```

Expected: production build exits 0.

- [ ] **Step 4: Perform one bounded visual inspection pass**

Inspect together:

- dark and light themes;
- desktop, tablet and phone;
- established PEA, onboarding PEA, single-balance account, support account, term deposit, archived account and post-onboarding warning;
- all four eligible account sections;
- FAQ drawer opened globally and contextually;
- route and section skeletons.

Record all visual defects from this pass, fix them in one batch, then perform at most one confirmation pass.

- [ ] **Step 5: Run the Impeccable detector once**

```bash
node "${CODEX_HOME:-$HOME/.codex}/skills/impeccable/scripts/detect.mjs" --json app/accounts/[accountId]
```

Expected: no unreviewed high-confidence finding. Document any deliberate exception with its exact rationale.

- [ ] **Step 6: Verify no business-layer drift**

```bash
git diff --name-only staging...HEAD -- lib prisma
```

Expected: no files under `lib/` or `prisma/`. If any appear, stop and remove the out-of-scope change before completion.

- [ ] **Step 7: Commit final bounded fixes**

If Step 4 or Step 5 required changes:

```bash
git add app/accounts/[accountId] tests/e2e
git commit -m "fix: polish account detail redesign"
```

If no files changed, do not create an empty commit.

---

## Delivery Checklist

- [ ] Every task commit is present and reviewable.
- [ ] `git status --short` is clean.
- [ ] The spec and implementation agree on all visible regions.
- [ ] The characterization contract remains green.
- [ ] Full CI-equivalent verification is green.
- [ ] No `lib/` or `prisma/` business-layer file changed.
- [ ] The final response identifies the implemented states, test evidence and any intentionally deferred visual variation.
