# Production Runbook

Patriviz is a private financial dashboard. Treat production data as sensitive:
limit access, keep backups tested, and avoid ad hoc data changes outside
reviewed migrations or repository/service code.

## Required Environment

Server runtime validation requires these variables:

- `DATABASE_URL`: production Postgres connection string.
- `AUTH_SECRET`: Auth.js secret generated with strong randomness.
- `AUTH_GOOGLE_ID`: Google OAuth client id.
- `AUTH_GOOGLE_SECRET`: Google OAuth client secret.

Optional server variables:

- `AUTH_URL`: canonical production app URL when the deployment platform does
  not infer it correctly.
- `ADMIN_EMAIL`: one-time bootstrap admin email. Leave unset after the first
  owner has signed in and been persisted unless a deliberate bootstrap path is
  still needed.

Local-only Neon helper variables from `.env.example` are not production runtime
requirements: `NEON_API_KEY`, `NEON_PROJECT_ID`, and `BRANCH_ID`.

## Deployment Prerequisites

- Use a production Postgres database separate from local, test, and preview
  databases.
- Configure Google OAuth redirect URIs for the exact production origin,
  including `/api/auth/callback/google`.
- Store secrets in the deployment platform secret manager, not in committed
  files or shell history.
- Run the same Node, package manager, and lockfile versions used in CI.
- Confirm `npm run typecheck`, `npm run lint`, `npm run test:run`, and
  `npm run build` pass before release.

## Migrations

- Review Prisma migrations before deployment, especially `ALTER TABLE`,
  `DROP`, data rewrite, and constraint changes.
- Back up production before applying migrations.
- Apply migrations with `npx prisma migrate deploy` against the production
  database.
- Do not use `prisma migrate dev` or schema push against production.
- If a migration adds constraints with `NOT VALID`, schedule validation after
  existing data has been checked or repaired.

## Backup And Restore

- Keep automated database backups enabled with retention appropriate for a
  private financial product.
- Test restore into a non-production database before relying on backups for a
  launch.
- Document the restore target, operator, timestamp, and validation checks after
  every restore drill.
- Never restore production data into a broadly accessible preview environment.

## Rollback

- Prefer rolling back the application build before rolling back database
  schema.
- If a migration is not backward-compatible, prepare a forward-fix migration
  before launch.
- Keep the previous production build deployable until smoke tests pass on the
  new build.
- If a bad release writes incorrect financial data, stop writes first, preserve
  logs and database snapshots, then repair through reviewed scripts or
  migrations.

## Launch Smoke Tests

Run these checks after deployment:

- Open `/` signed out and confirm Google sign-in is available.
- Sign in with an allowlisted Google account.
- Confirm `/dashboard`, `/accounts`, and `/settings` render without server
  errors.
- Create, edit, and archive a disposable portfolio account in a production test
  profile if one is available.
- Add a valuation and confirm account and dashboard totals update.
- Stage and apply a small fiscal import in a test account, then confirm fiscal
  history appears once after refresh.
- Confirm a non-allowlisted account cannot sign in.
- Confirm response headers include the production CSP and security headers.

## Deferred Operational Work

Production observability, health checks, and alerting are intentionally deferred
for the current remediation scope. Add them before broader release or before
operating with multiple real users.
