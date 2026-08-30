# Task 10 — account-detail regression report

## Scope delivered

- Added account-detail E2E coverage for direct fiscal-tab URLs, unsupported
  balance-account fallback, position/support/balance onboarding completion,
  the real negative-cash warning boundary, header action-menu flows, mobile
  pending-state selection, full PEA FAQ content, and active/archived phone
  actions with read-only sections and restore/delete reachability.
- Added a unit regression for a supported fiscal tab and a presentation-only
  dashboard-link helper. Account fiscal anchors now navigate to
  `?tab=fiscal#…`, while non-account URLs and null values are preserved.
- Fixed the mobile account-section Popover so a selected section closes the
  selector before focus returns to its trigger. This is presentation/navigation
  state only; fiscal calculations and account business actions are unchanged.

## Verification

All commands were run from this worktree using the local test database. The
Playwright runs used only test-safe host and cron values.

| Command                                          | Result                                                                                                              |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| `npm run test:run -- "app/accounts/[accountId]"` | 359 suites, 2,348 tests passed (146.252 s)                                                                          |
| `npm run test:integration`                       | 10 suites, 49 tests passed                                                                                          |
| `npm run check:fiscal`                           | 29 suites, 384 tests passed; encoding and tax-rule freshness checks passed                                          |
| `npm run typecheck`                              | passed                                                                                                              |
| mobile navigation unit regression                | 1 suite, 7 tests passed; verifies close, reopen, and a second selection                                             |
| `npm run lint`                                   | exit 0; one pre-existing warning in `app/accounts/[accountId]/_components/account-detail-loading-shell.test.tsx:55` |
| exact Jest annual-performance repetition         | 5/5 passed; exit 0 each; 7.232–8.119 s per command                                                                  |
| final mandated four-spec Chromium run            | 64/64 passed (3.0 m)                                                                                                |

The final mandated E2E command was:

```text
npx playwright test tests/e2e/portfolio-accounts.spec.ts tests/e2e/portfolio-valuations.spec.ts tests/e2e/portfolio-tax-estimates.spec.ts tests/e2e/auth-shell.spec.ts --project=chromium --reporter=line
```

## Failure diagnosis and limitations

- An initial four-spec baseline had 53/59 passing. Four failures were stale
  direct-button selectors after the visual redesign moved account actions into
  the accessible action menu. One fiscal-link failure exposed the missing
  `tab=fiscal` query parameter and is covered by a regression test. The sixth,
  a dashboard tax drawer, passed when isolated without a code change and also
  passed in the final 59/59 run; its cause was not proven, so no out-of-scope
  drawer change was made.
- The annual-performance timeout investigation used the exact affected Jest
  path and name: `app/accounts/[accountId]/_components/positions-section.test.tsx`
  with `--testNamePattern "opens annual performance for one position from the
graph action"`. Five focused runs passed without changing the 15-second test
  timeout. This does not reproduce the intermittent failure and does not
  establish its cause; it remains unresolved. The previously repeated
  Playwright manual-positions row scenario is separate and is not evidence for
  this Jest timeout.
- The phone selector had a separately reproduced pointer defect. The RED E2E
  trace shows that selecting Opérations kept the Base UI Popover open; focus
  then returned to its trigger. The following trigger click closed the still
  open Popover, leaving its exit-animation links visible but non-interactive
  (`data-closed` and `pointer-events: none`), so the next locator click became
  unstable and detached. The narrow fix controls the mobile Popover state and
  closes it after a primary section selection. The RED trace and the fixed
  normal-pointer E2E run are retained below; the final four-spec run includes
  the fixed flow.
- Raw verification logs are retained in the ignored SDD workspace:
  `.superpowers/sdd/2026-08-30-account-detail-visual-redesign/` (including
  `task-10-round2-positions-section-annual-performance-repeat.log`,
  `task-10-round3-phone-pointer-red-trace.log`,
  `task-10-round3-phone-pointer-red-trace.zip`,
  `task-10-round3-phone-pointer-fixed-e2e.log`, and
  `task-10-round3-final-four-specs-normal-clicks-e2e.log`).
- Playwright server logs intermittently emitted `The destination stream closed
early` (digest `1860954052`) and one analytics recomputation warning after an
  archive mutation. Neither produced assertion failures; both were left
  unchanged because they are outside Task 10 and require separate diagnosis.
- `npm run db:test:up` could not bind the compose Redis host port because port
  6380 was already in use. Test migrations nevertheless completed against the
  local test PostgreSQL endpoint, and all DB-backed test commands above passed.
