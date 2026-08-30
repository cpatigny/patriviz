# Account Detail Visual Redesign

## Objective

Redesign `/accounts/[accountId]` so that it reads as a clear financial account workspace rather than a long operational document.

This is a visual and information-hierarchy redesign only. It must preserve all existing business rules, data, calculations, permissions, conditions, actions, URLs, onboarding completion rules and mutation behavior.

## Scope boundary

The implementation may change:

- composition and ordering of existing visual regions;
- responsive layout;
- visual hierarchy and density;
- grouping and presentation of existing actions;
- presentation of onboarding, informational messages, warnings and blocking states;
- loading skeletons and pending feedback;
- accessible navigation mechanics where the current tab pattern is incomplete.

The implementation must not change:

- financial, analytical or fiscal calculations;
- account onboarding completion conditions;
- which messages, warnings or actions are eligible in a given business state;
- authorization, quotas, account lifecycle or read-only behavior;
- imports, mutations, filters, pagination or their persistence;
- the semantic meaning of existing business copy;
- the initial account-detail section selected by existing routing rules.

## Product principles

1. Show the financial state of the account before explaining how Patriviz models it.
2. Keep frequent register destinations directly accessible.
3. Preserve every scenario without displaying every scenario at once.
4. Distinguish information, guidance, warnings and blockers by purpose rather than by component type.
5. Keep the interface calm during onboarding and transparent after onboarding.
6. Continue the visual language already established on the dashboard and `/accounts`.

## Validated page architecture

### 1. Account header

The header contains:

- a discreet link back to the accounts list;
- account type, account name, institution and opening date;
- an account status badge near the identity when applicable;
- one visually dominant existing action appropriate to the current account and state;
- the remaining existing actions grouped as secondary actions.

No action is added or removed. The current conditions continue to determine availability, disabled states and read-only behavior.

On mobile, the identity stacks above the actions. The primary action becomes full width when appropriate, without duplicating commands between inline controls and menus.

Archived state and account-specific structural status should be integrated near the identity. Truly blocking explanations may still use a dedicated full-width message immediately below the header.

### 2. Persistent financial summary

The summary remains visible above the local account navigation. It uses a financial-statement composition based on aligned metrics and separators instead of forcing every value into an independent card.

Rules:

- account value is always the dominant metric when available;
- secondary metrics appear only when they genuinely exist for the account type and current data;
- empty columns are never inserted to manufacture a four-column layout;
- freshness, coverage and reliability are displayed near the figures they qualify;
- existing account-type differences remain intact;
- term-deposit contract information is integrated into this summary rather than placed in an unrelated card before the KPIs.

Responsive layout:

- desktop: metrics align horizontally according to the available count;
- tablet: metrics use a balanced two-column layout when needed;
- phone: each metric occupies a distinct, readable row.

### 3. Contextual onboarding and account state

When onboarding is active, a compact contextual block follows the financial summary. It presents one recommended next step and one dominant existing CTA. Alternative existing onboarding methods are available through a secondary disclosure such as “Autres façons de démarrer”.

The onboarding completion logic and all eligible actions remain unchanged.

Message visibility is classified by purpose:

- **Pedagogical guidance** explains a concept or next action and may appear during or after onboarding.
- **Informational content** provides useful context without requiring correction and may appear during or after onboarding.
- **Warning content** signals incomplete, inconsistent or unreliable data. Routine post-onboarding warnings remain hidden during onboarding, matching current behavior.
- **Blocking content** explains why an operation or account cannot proceed normally.

The existing exceptional onboarding recovery state “Solde indisponible” remains available. It should be visually calm but must not be hidden or have its behavior changed.

The implementation must map current conditional branches before moving any message. It must not infer visibility from a visual `variant` alone because informational and warning-looking components can serve different business purposes.

### 4. Persistent essential analysis

The essential account analysis moves into the persistent upper portion of the page so users do not need to scroll past the register to understand the account.

This area may contain the existing account-value evolution, performance and concise reliability/status information when those datasets are currently available. It must not synthesize new figures or change eligibility rules.

Long explanations remain available through existing help primitives, drawers or disclosures. The persistent page shows the result, its status and the action or explanation entry point.

### 5. Direct account navigation

The account retains direct access to its frequent destinations without a “Registre” parent level.

Eligible destinations are:

- Supports or the existing account-type-specific equivalent;
- Opérations;
- Valorisations;
- Fiscalité, only when fiscal content is already supported for that account.

There is no separate “Vue d’ensemble” tab because the overview remains persistently visible above the navigation. There is no standalone “Analyses” tab because essential analysis belongs to that overview.

Desktop and tablet use direct tabs. Phone uses the compact selector pattern already validated on the dashboard, showing the current section and opening the available destinations.

Navigation requirements:

- preserve URL-addressable sections and existing route behavior;
- preserve the existing initial tab selection;
- provide immediate selected-state feedback;
- display a section-specific skeleton while server content changes;
- preserve modified-click and direct-link behavior;
- complete the ARIA relationship between navigation and its active panel;
- provide appropriate keyboard behavior for the chosen navigation primitive.

### 6. Section content

Supports, operations, valuations and fiscal content keep their current data, actions, filters, pagination and states.

Desktop continues to favor comparison through tables and aligned rows. Mobile renders records as distinct cards with a clear visual boundary, readable financial hierarchy and accessible actions.

Messages that concern only one section remain inside that section. Examples include valuation coverage, an archived support, a transaction-history issue or a fiscal assumption.

### 7. Contextual help

The always-rendered FAQ no longer forms the final long section of every account page. Its existing content moves into one account-type-aware drawer named “Questions fréquentes”.

The complete drawer is accessible from a discreet `?` action in the account header, whose accessible name is “Ouvrir les questions fréquentes”. Each relevant section may also open the same drawer directly on its matching topic, such as supports, operations, valuations or fiscality. On phones, the drawer uses the existing full-screen mobile treatment.

This is a presentation change only. No factual help content is removed or materially rewritten as part of the redesign.

## Visual direction

The page extends the validated Patriviz dashboard and accounts-list language:

- contemporary financial SaaS, calm and precise;
- existing Patriviz logo, accent and typography preserved;
- existing general font for interface copy and existing tabular/monospace font for financial values;
- graphite surfaces in dark mode and softly separated off-white surfaces in light mode;
- restrained shadows in light mode;
- separators and alignment preferred over excessive nested cards;
- rounded independent cards, with less-rounded tabs and active navigation states;
- active tabs use a subtle accent background without an active border;
- positive, negative and warning colors only carry actual financial or status meaning;
- no decorative animation; transitions are short, functional and respect reduced motion.

## Responsive behavior

### Desktop

- account identity and actions share the header row;
- summary metrics align horizontally;
- essential analysis may use a primary/secondary two-column composition;
- direct section tabs remain visible;
- register content uses table-like alignment where appropriate.

### Tablet

- actions may wrap without colliding with account identity;
- summary metrics use two columns where needed;
- tabs remain direct while space permits;
- dense register rows switch to the existing intermediate responsive presentation.

### Phone

- account identity, metadata and actions stack;
- summary metrics use one row per metric;
- contextual onboarding and state messages use a single-column hierarchy;
- the section navigation becomes the compact dashboard-style selector;
- register items become independent cards;
- secondary detail moves behind disclosure instead of causing horizontal overflow.

## State matrix

The visual implementation must explicitly cover:

- all 15 supported account kinds;
- the `position`, `support` and `balance` presentation families;
- active, archived and read-only accounts;
- onboarding active, onboarding completion and established accounts;
- pedagogical, informational, warning and blocking messages;
- fiscality supported, partial, not estimable or absent;
- term deposits with complete or incomplete contract information;
- empty, filtered, paginated and populated histories;
- current position, archived position, missing valuation and stale valuation states;
- quota reached and import available or unavailable;
- loading, pending navigation, error and empty states;
- light and dark themes at desktop, tablet and phone widths.

## Accessibility

- Maintain one clear page heading and logical section heading order.
- Preserve landmarks and accessible names for all account actions.
- Ensure the account navigation follows the complete semantic pattern for its chosen primitive.
- Keep focus visible and stable during pending navigation.
- Prevent obscured content from remaining keyboard-focusable under skeleton overlays.
- Do not communicate financial or reliability status by color alone.
- Preserve readable target sizes and avoid duplicated interactive controls on mobile.
- Keep drawers, menus and disclosures compatible with keyboard and screen-reader use.

## Loading and transition behavior

The global route skeleton must mirror the redesigned order and account-family variability rather than rendering a fixed number of unrelated KPI or chart placeholders.

Section navigation must respond immediately, then display a scoped skeleton that resembles the selected destination. Existing content obscured during the transition must not remain interactive.

Loading behavior must not introduce a new data-fetching model or alter server-side calculations.

## Testing strategy

### Component and unit tests

- preserve the current message and action eligibility across account states;
- assert routine post-onboarding warnings remain absent during onboarding;
- preserve the exceptional onboarding recovery state;
- verify informational messages remain supported after onboarding;
- cover variable metric counts without empty placeholders;
- verify conditional fiscal navigation;
- verify archived and read-only presentations;
- test direct tabs on larger viewports and the compact selector on phones;
- test pending state, scoped skeleton and inert obscured content;
- test ARIA relationships, keyboard navigation and focus behavior;
- update loading-skeleton tests to match the new composition.

### Integration and regression tests

- exercise representative accounts from each presentation family;
- preserve all server data, permission and quota outcomes;
- ensure direct section URLs, filters and pagination remain stable;
- confirm no mutation or analytics calculation changes as a consequence of the visual refactor.

### End-to-end tests

- onboarding for representative position, support and balance accounts;
- transition from onboarding to established account without premature warnings;
- active and archived account navigation;
- add/edit/delete flows remain reachable from their new visual locations;
- direct navigation to operations, valuations and fiscality;
- responsive phone interaction with the compact selector;
- coherent displayed KPIs and analysis after existing mutations;
- both themes at representative desktop and phone sizes.

### Visual verification

- inspect representative states in dark and light themes;
- inspect desktop, tablet and phone layouts in one bounded visual pass;
- compare skeleton geometry to loaded geometry;
- run the Impeccable detector once after the UI implementation is complete.

## Success criteria

The redesign succeeds when:

- the first viewport clearly communicates the identity, value and reliability of the account;
- a frequent register destination remains one direct interaction away;
- onboarding presents one calm next step without premature warnings;
- established users are not forced through recurring pedagogical clutter;
- all existing scenarios and actions remain available under their original conditions;
- mobile no longer feels like a compressed desktop page;
- the page visually belongs to the redesigned dashboard and accounts list;
- no financial, fiscal, analytical or lifecycle behavior changes.
