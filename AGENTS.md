<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Project rules

## Product Context

- Patriviz is a private French wealth dashboard used to visualize consolidated portfolios across PEA, assurance-vie, CTO, and potentially crypto accounts. Only `/`, `/terms`, `/privacy-policy`, and the fictional read-only `/demo` portfolio are public; Google access to real data requires an owner-managed invitation.
- UI, copy, and workflows should reflect a serious financial product rather than a generic consumer app.
- The public `/demo` routes are a portfolio preview with static fictional data, linked from the public landing page. Keep them separate from authenticated data and mutation paths. Review `/demo` for every app change. Whenever a changed feature, layout, copy, or calculation is represented in the demo, update the demo and its tests in the same change so it always reflects the private app. Prefer shared presentation components to prevent the two views from drifting apart.

## Security and Configuration

- Keep the site `noindex, nofollow`. Document and test any new anonymous access. Indexing directives never replace server-side authorization.
- Preserve private-mode quotas and immediate invitation revocation. Keep historical Stripe code inactive unless explicitly asked to restore billing. Check routes, scheduled jobs and indirect calls before changing this boundary.
- Use isolated, disposable services for destructive tests. Verify the destination before any reset. Leave existing apps and containers running and clean up only resources created for the task.
- Do not inspect or read real `.env` files manually in normal task work.
- Read only example env files such as `.env.example` when the variable structure matters.
- Framework or tooling configuration that legitimately loads environment files at runtime (for example Next.js, Prisma, or Playwright test setup) is allowed, but do not add ad hoc secret-reading code in application modules or scripts unless explicitly required.
- Never print, request, or expose API keys, tokens, passwords, or secret values.
- When adding or changing environment variables, update the relevant setup documentation and any CI workflow that needs those variables for build, test, or E2E execution.
- Every new route handler or endpoint must apply an explicit rate-limit policy unless it is intentionally exempted. Exemptions must be rare, documented in code, and limited to cases such as liveness/readiness health checks.
- Do not use GET routes for state-changing operations. Any custom non-Auth route handler that mutates data with POST, PUT, PATCH, or DELETE must include explicit CSRF protection such as same-origin Origin/Host validation or a CSRF token, in addition to authentication, authorization, validation, and rate limiting.
- When touching backend code, automatically review the change for security before finishing: authentication, authorization, ownership checks, input validation, CSRF/same-origin protection, rate limiting, secret handling, error disclosure, and whether database reads or writes could leak or mutate another user's data.

## Product Analytics

- The private app does not collect product analytics. PostHog, its consent banner and its preferences control are retired.
- Historical event call sites in `lib/analytics/client.ts` are inert compatibility helpers. Do not reenable collection without a separate privacy review and updated public privacy policy.
- Cookie information lives in the current public privacy policy archive. The former `/cookies-policy` route redirects there.

## Data and Migrations

- When changing the Prisma schema, always generate a migration and keep the dev/test databases and the relevant integration or end-to-end coverage aligned with the schema change.
- Portfolio account, position, transaction, and valuation mutations must go through their repository modules: `lib/portfolio/portfolio-account-repository.ts`, `lib/portfolio/portfolio-position-repository.ts`, `lib/portfolio/portfolio-transaction-repository.ts`, and `lib/portfolio/portfolio-valuation-repository.ts`. Do not add direct `prisma.portfolioAccount.*`, `prisma.portfolioPosition.*`, `prisma.portfolioTransaction.*`, `prisma.portfolioValuationSnapshot.*`, or raw portfolio-table SQL writes in server actions, imports, admin tooling, or scripts; add a repository/service method instead. Test-only seed helpers may insert fixture rows directly when they are not exercising runtime mutation behavior. The dev-only demo seed/cleanup scripts are the only runtime-script exception and must stay limited to deterministic local QA fixtures.
- In pure helpers and service modules, prefer small function-based contracts or repository-style interfaces that express the business operation directly, instead of mirroring ORM method shapes with nested `findUnique/create/update/delete` argument types.
- Keep Prisma/ORM query structure in runtime or repository modules.
- Review database access patterns before finishing: confirm operations that must be atomic run in a transaction, avoid check-then-write races for quotas or ownership-sensitive mutations, and ensure query filters cannot cause cross-profile data exposure.
- When the same domain or contract shape appears in multiple modules, extract a shared type instead of repeating inline object types.
- Prefer shared domain-focused names over generic utility aliases.
- Keep types local by default.
- Promote types to `lib/types/<domain>.ts` only when they are true cross-module domain or contract shapes with multiple real consumers.
- Do not move page props, component props, or repository-local shapes into shared type modules prematurely.

## Financial correctness

- Before changing ledger calculations, valuations, imports or derived balances, read [Financial invariants](docs/engineering/financial-invariants.md). Preserve exact money and quantity arithmetic, fee treatment and intraday order.
- For backdated changes, replay affected later events and compare the resulting holdings and cash across relevant views. Check aggregate invalidation and fallback when calculation semantics change.

## Architecture and Code Design

- Prefer splitting pure helpers from runtime wiring instead of using `await import()` inside functions to sidestep runtime dependencies.
- When a helper needs framework or app-runtime services, keep the pure logic in one module and move the runtime-bound wrapper into a separate `*-runtime.ts` file.
- Share rules that must change together. Keep similar-looking code separate when its behavior can evolve independently. Avoid pass-through wrappers, speculative compatibility layers and branches without a reachable case.
- Before removing apparently unused code, check framework conventions, dynamic imports, configuration, scripts and external consumers. Preserve intentionally dormant features.
- Keep functions and methods focused.
- Prefer flat control flow, early returns, and extracted helpers over deeply nested logic or god functions.
- Prefer early returns and guard clauses when they make control flow clearer, especially in server actions, auth checks, validation paths, and UI state handling.
- Avoid deep nesting when a simple early exit expresses the logic more directly.
- In `app/`, keep small route folders flat. Once a route grows beyond roughly 8-10 route-local files or contains multiple workflows, use Next.js private folders such as `_components`, `_actions`, `_hooks`, and a domain-specific folder like `_tax`. Do not force those folders onto simple pages just for symmetry.
- Do not hardcode values that are likely to be reused or changed, such as route paths, status strings, or other shared identifiers.
- Prefer constants, and if the same value is needed in multiple files, move it into a shared constant module.
- Even single-use literals should be extracted when their meaning is not obvious from the code.
- Validate untrusted boundaries instead of asserting through them.
- Do not use `as T` or `as unknown as` on untrusted data such as form payloads, URL params, JSON, storage values, or API responses when Zod or a type guard should be used instead.
- Avoid `eslint-disable` comments.
- Fix the underlying issue or adjust the implementation unless the user explicitly asks for a temporary exception.
- Do not use workarounds as a default fix. Investigate and address the root cause of an issue; if the root cause truly cannot be fixed and only a workaround remains, ask the user before implementing it.
- Before finishing any code change, automatically review code quality: unnecessary complexity, oversized files or functions, bad patterns, anti-patterns, duplicated logic that should become a component, hook, helper, or service, missing JSDoc where project rules require it, and avoidable performance issues.

## UI and Accessibility

- Before creating or changing reusable UI, check the existing shared components in `components/` (especially `components/ui`) and reuse them when they already fit the need.
- When a shared control or surface is needed, prefer extending an existing component with variants or adding a new variant to an existing primitive before creating a new component.
- Only introduce a new shared component when the behavior or structure is genuinely distinct and cannot be expressed cleanly through the existing primitives and their variants.
- For this project, standardize on the `Base UI`-based `shadcn` components.
- Do not introduce `Radix`-based primitives or a second UI primitive layer unless explicitly requested.
- When a needed shared primitive already exists in shadcn, add it through the official `shadcn` CLI first and then apply project-specific edits on top, instead of hand-rolling the initial component file.
- Build accessible interfaces by default.
- Prefer the existing `shadcn`/Base UI components for interactive controls because they provide a stronger accessibility baseline, and preserve that baseline when customizing them.
- For custom UI, ensure keyboard access, visible focus states, semantic structure, sufficient color contrast, and accessible names for interactive elements.
- Do not rely on color, hover, or pointer-only behavior to convey meaning or unlock functionality.
- Link form controls to labels and error/help text, and use appropriate ARIA attributes when semantic HTML alone is not enough.
- For form dialogs where the expected next action is immediate data entry, add explicit `autoFocus` to the first meaningful editable field. Do not add autofocus when users should read or confirm context first, such as destructive actions, sensitive flows, review screens, or dialogs where focusing a field would trigger an unwanted keyboard or scroll jump.
- Use semantic landmarks and roles where they improve navigation or announce dynamic states correctly.
- Prefer the shared theme tokens in `app/globals.css` for reusable colors, surfaces, borders, and interactive states.
- When editing UI styles, always account for both themes. Use light styles as the default Tailwind classes and `dark:` variants for dark-specific differences. Verify that the edited component remains readable and visually consistent in both light and dark themes before finishing.
- Do not change the dark theme unintentionally when improving light theme styles. If a change touches shared tokens, primitives, or theme-sensitive classes, explicitly check that the dark rendering remains unchanged unless the task asks for a dark-theme update.
- When the design language evolves, update the global CSS variables instead of scattering new hardcoded values across components.
- Use one-off color values only for intentionally local experiments or page-specific exceptions.
- If a color or surface treatment starts repeating, promote it into the shared theme tokens.
- Prefer `rem` over raw `px` for UI dimensions, spacing, radii, breakpoints, shadows, and arbitrary Tailwind values so layouts respect browser font-size changes.
- Avoid fixed heights for interactive controls and content containers. Prefer padding, line-height, min/max constraints, aspect ratios, or content-driven layout so text can adapt to browser font-size and localization.
- Accept fixed heights only for deliberately fixed-format surfaces: charts, skeleton placeholders, icons, avatars, square icon buttons, dividers, media/canvas areas, and stable measurement containers where resizing would break the intended layout.
- Accept `px` only for true device-pixel details: 1px dividers/borders, `h-px`/`w-px`, tiny optical offsets like `translate-y-px`, and unavoidable third-party/API values.
- When using Tailwind arbitrary values, write font-relative values such as `h-[17.5rem]`, `rounded-[1.5rem]`, `min-[47.5rem]`, or `calc(var(--radius-lg)-0.25rem)` instead of pixel equivalents.
- Dialogs and drawers must not unmount their visible body content as soon as `open` becomes false. Keep content mounted through the close animation, preferably with the shared dialog primitives and `usePersistentDialogState`, so users never see an empty animated shell.

## Testing and Validation

- Always add tests when introducing or changing behavior.
- Choose the right level of coverage for the change: unit or component tests for isolated logic and UI, integration tests for database or policy seams, and end-to-end tests for user-facing flows.
- When changing an existing feature, review and update the tests that already cover that behavior.
- Do not leave stale assertions, fixtures, or mocks behind.
- For bug fixes, reproduce the failure with a regression test when feasible, then show that the same test passes. Assert the resulting values and identities of persisted records, especially for partial imports.
- Investigate failures before changing app behavior. Never weaken assertions, extend timeouts or add retries just to turn CI green. Repeat suspected flaky cases without retries and report any first-attempt failures.
- In Playwright, wait for observable readiness instead of fixed delays. For geometry checks, wait for hydration and fonts when relevant and read related rectangles in one browser frame.
- Do not skip tests (`.skip`, `xit`, `xdescribe`, `test.skip`) without explicit user approval.
- Run the relevant full test slice before finishing, not just the single test file that was edited, when the change touches shared behavior or contracts.
- Before finishing a task that changes TypeScript code, run the relevant static checks explicitly.
- At minimum, run `npm run typecheck` when the change can affect typings, shared contracts, or runtime wiring.
- Run `npm run lint` when the change affects application code, shared UI, hooks, services, validation, or runtime wiring.

## Documentation and Text

- Keep repository text files in UTF-8 and preserve readable French copy.
- When editing user-visible text, verify that accents and apostrophes remain valid UTF-8 and do not introduce mojibake sequences.
- Explain constraints, side effects and non-obvious decisions. Avoid comments that merely repeat the implementation.
- Every server action, exported function, service entry point, validation parser, repository function, and meaningful business helper should have concise documentation explaining its responsibility.
- Use full JSDoc with `@param`, `@returns`, and when relevant `@throws` on non-trivial exported functions, services, parsers, repositories, and policy helpers.
- Keep shorter comments or no comments for trivial local UI glue where TypeScript and the implementation are already self-explanatory.
- Add file-level documentation with `@fileoverview` when a file defines a policy, shared contract, server-action surface, repository, validation module, or other important module-level responsibility.
- Document types when they encode real business meaning, lifecycle state, or persistence contracts rather than obvious structural data.
- When existing documentation is present but no longer explains the real behavior or tradeoffs, update it in the same change instead of leaving stale comments in place.
- Update `README.md` when a change affects setup, configuration, environment variables, architecture, or important workflows.

## Delivery Hygiene

- Keep local agent skills, credentials and personal tooling configuration out of version control.
- Optimize for billed runner minutes first. Batch related commits into one push when practical. Preserve test isolation, coverage and reproducible builds. Compare total rounded job minutes as well as elapsed time before adding parallel jobs.
- Preserve CI reuse only for a verified, identical merge tree. Direct pushes and missing or inconsistent evidence must still receive full validation.
- Prefer commit messages with a short subject and a brief body explaining intent when the change is more than a trivial one-line fix or formatting-only update.

## Git Workflow

- Treat `main` as the production branch.
- Create a task branch with the `codex/` prefix from up-to-date `origin/main` and open its PR directly against `main`. The private app no longer uses staging.
- Do not commit or push directly to production. Use English commit and PR text.
- Only merge with explicit user approval, using a merge commit unless requested otherwise.
- When creating a pull request, always include an English description with `Summary`, `Changes`, and `Checks` sections.
- Before opening a pull request, run the relevant checks for the change.
- Verify the remote PR head after pushing. For substantial changes, request Codex code and security reviews on the latest substantive revision. Investigate findings even when CI passes. Flag confirmed unresolved business or security defects as merge blockers.
- After merging, verify the resulting commit on `main` and report whether CI reused valid evidence or ran the full workflow.
- Vercel production deploys only from `main`, so only merge pull requests after CI is green.
