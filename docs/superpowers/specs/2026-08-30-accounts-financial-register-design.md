# Accounts Financial Register Design

## Context and objective

The `/accounts` page is the management entry point for Patriviz accounts. Its current card grid is visually clean but allocates too much space to account metadata and becomes inefficient as the number of accounts grows. It also no longer matches the financial hierarchy introduced by the redesigned dashboard.

The redesign turns the page into a compact financial register. Users must be able to understand the value represented by their accounts, compare them, and open the desired account quickly without being told when they should update their data.

This work covers the `/accounts` list page only. Account detail pages and account mutation dialogs keep their existing behavior unless a small compatibility adjustment is required by the new list.

## Audience and operating mode

The page is an **Operate** surface for authenticated users who manage one to one hundred manually tracked accounts. Users may visit it to:

- open an account and continue entering data;
- compare the latest known values across envelopes;
- create a new account;
- inspect or restore archived accounts.

The interface must support progressive adoption: an account without valuations, fiscal coverage, positions, or transactions remains valid and usable.

## Information architecture

### Header

The header contains:

- a restrained Patriviz eyebrow;
- the title `Vos comptes`;
- a short description focused on finding envelopes, latest known values, and measurable performance;
- the existing `Ajouter un compte` action, including existing quota behavior.

The header must not repeat onboarding instructions that belong in the empty state or account detail flow.

### Financial context

A compact four-column strip reuses the dashboard KPI vocabulary, order, calculation rules, and data-quality semantics:

1. `Patrimoine brut`;
2. `Après fiscalité estimée`;
3. `Liquidités d’investissement`;
4. `Plus-value latente`.

These figures provide context for the register; they do not reproduce dashboard explanations or charts. Fiscal coverage remains explicit through a concise neutral detail such as `Estimation partielle` when applicable. Missing or non-calculable values use the same public semantics as the dashboard.

The implementation must reuse shared financial computation and formatting rather than introducing a second interpretation of these indicators.

### Status navigation and search

The existing `Actifs` and `Archivés` URL-backed tabs remain, including their counts and shareable URLs.

A search field filters accounts by account name, institution, account-kind label, and category label. Search state is URL-backed, compatible with pagination, and scoped to the selected active or archived status. A search returning no results has a distinct resettable state and must not reuse the first-run empty state.

### Account groups

Accounts remain grouped by their existing portfolio categories. Each group header contains:

- the category label;
- its account count;
- its aggregated latest known value when meaningful.

Long explanatory category descriptions are removed from the repeated list view. They may remain available to assistive technology only if they clarify a non-obvious category.

## Active account register

Desktop uses a compact, responsive register with these columns:

- account identity: name, account kind, and institution;
- latest known value;
- unrealized gain or loss when calculable;
- exact valuation date;
- navigation arrow.

The whole row is a single accessible link to the account detail page. Its accessible name follows `Ouvrir {accountName}`. The row shows a uniform, subtle accent background on hover and focus. The account name gains accent emphasis, and a complete horizontal arrow moves approximately four pixels to the right. The animation is short, functional, and disabled under `prefers-reduced-motion`.

The design must not use a decorative accent border on one side of the row. Neutral borders remain uniform.

The valuation date is factual and exact. The page must not derive or display `À actualiser`, `À jour`, a freshness score, or any other prescriptive status. Users remain free to add a valuation at any frequency.

## Archived account register

Archived accounts retain the same financial identity and grouping where possible, but restoration and permanent deletion must remain explicit.

Because nested interactive controls inside a row-wide link would be invalid and ambiguous, archived rows use:

- a clear account-detail link over the identity and metrics area;
- separately focusable `Restaurer` and `Supprimer définitivement` actions;
- the existing strengthened deletion confirmation and linked-data protection.

Archived rows must not look disabled: they are historical objects that remain inspectable.

## Responsive behavior

### Desktop and tablet

- The four KPI values share one horizontal strip when space allows.
- Account rows align financial values for rapid comparison.
- Group totals and account counts remain visible.
- Large values and long names truncate only where a full accessible value remains available.

### Mobile

- The four KPI values use a two-by-two grid rather than four compressed columns or a tall single column.
- Tabs and search remain full-width and touch-friendly.
- Each active account becomes a compact two-column row: identity and valuation date on the left, latest value on the right, with the navigation arrow occupying a stable trailing area.
- Unrealized gain or loss may move below the value when space permits; it must not cause horizontal scrolling.
- The full row remains the touch target.
- Archived actions stack or move into an explicit action area without hiding destructive intent behind an unlabeled icon.

## States and ranges

The design covers:

- first account: dedicated onboarding empty state with `Ajouter un compte`;
- no archived accounts: neutral archived empty state without a create-account CTA;
- no search results: query-specific state with a reset action;
- loading: skeleton matching header, four KPI strip, tabs/search, group header, and register rows;
- quota reached: existing upgrade dialog behavior;
- partial or unavailable fiscal estimate;
- account without institution;
- account without a valuation;
- account without calculable unrealized gain or loss;
- negative, zero, and positive values;
- long account and institution names;
- one, typical, and maximum-plan account counts;
- pagination combined with status and search.

An account without a valuation displays `—` for the latest value and `Aucune valorisation` as factual supporting copy. It is not presented as erroneous or overdue.

## Visual system

The page extends the established Patriviz financial SaaS system:

- retain the existing Patriviz logo, typography, numeric font, green accent, and sidebar;
- support complete light and dark themes;
- use graphite or off-white surfaces according to theme;
- prefer alignment and separators over independent account cards;
- reserve green for interactive emphasis and financially meaningful states;
- never encode gain/loss or data availability through color alone;
- use the same corner-radius scale as the dashboard tabs and financial cards.

## Accessibility

- All navigation and account actions are keyboard reachable with visible focus.
- Row links have meaningful accessible names and remain valid HTML without nested controls.
- Financial column headers and values retain programmatic relationships on desktop.
- Mobile markup preserves equivalent labels even when the visual table header is hidden.
- Full numeric values and dates remain available to assistive technology when visually truncated.
- Motion respects `prefers-reduced-motion`.
- Contrast is verified in light and dark themes.

## Data and implementation boundaries

- Reuse the dashboard KPI calculation and public-status models where possible.
- Extend the accounts list server loader rather than performing client-side financial recomputation.
- Preserve authentication, profile ownership, billing quota, active/archive status, pagination, and account lifecycle protections.
- Search and pagination remain server-driven and URL-addressable.
- Do not modify account facts, valuations, aggregates, or fiscal data as a side effect of visiting the page.
- Do not introduce a valuation reminder, freshness threshold, notification, or automatic update feature.
- Do not redesign `/accounts/[accountId]` in this scope.

## Testing and acceptance criteria

### Unit and service tests

- KPI aggregation matches the dashboard models for complete, partial, unavailable, negative, and empty data.
- Search matches name, institution, kind, and category without crossing profiles or status.
- Search, status, and pagination query parameters compose correctly.
- Group totals and account counts are correct.

### Component tests

- Active rows expose one account link and no nested interactive controls.
- Archived rows expose detail, restore, and delete actions with correct accessible names.
- Exact valuation dates and factual missing-value copy render correctly.
- No `À actualiser`, `À jour`, or freshness score appears on `/accounts`.
- Loading, first-run, archived-empty, search-empty, quota, and partial-fiscal states render correctly.
- Long names, large values, and light/dark classes remain stable.

### End-to-end tests

- A user can open an active account by clicking anywhere on its row.
- Keyboard activation opens the same account.
- Search filters accounts and survives pagination and status changes as specified.
- Archived accounts remain inspectable and can be restored or deleted under existing rules.
- Creating an account and quota upgrade flows remain unchanged.
- Desktop and mobile layouts do not overflow horizontally.
- The four KPI values agree with the dashboard for the same seeded portfolio.

## Anti-goals

- Do not turn `/accounts` into a second analytics dashboard.
- Do not rank accounts or encourage a valuation cadence.
- Do not add charts, allocation graphics, recommendations, or account health scores.
- Do not hide archive or delete consequences behind unlabeled icon-only interactions.
- Do not invent a new visual system independent from the dashboard.
