# Patriviz

Patriviz is a private French wealth dashboard for tracking investment accounts
such as PEA, CTO, assurance-vie, and crypto portfolios.

## Local setup

### Database

This project uses [Neon Local](https://neon.com/docs/local/neon-local) for
local database access. Neon Local runs a Docker proxy on `localhost:5432` and
connects it to a persistent Neon development branch, so local writes do not hit
`main`.

1. Create a Neon project on the free tier.
2. Create a persistent `dev` branch in Neon.
3. Create a Neon API key in the Neon console.
4. Copy the project ID and `dev` branch ID from the Neon console.
5. Copy the example environment file:

```bash
cp .env.example .env
```

6. Fill in these values in `.env`:

```bash
NEON_API_KEY=...
NEON_PROJECT_ID=...
BRANCH_ID=...
DATABASE_URL=postgres://neon:npg@localhost:5432/neondb?sslmode=require
AUTH_SECRET=...
AUTH_GOOGLE_ID=...
AUTH_GOOGLE_SECRET=...
```

`BRANCH_ID` should be your persistent `dev` branch ID. Replace `neondb` in
`DATABASE_URL` if your Neon database uses a different database name.

Start the local database proxy:

```bash
docker compose up db
# or, if your Docker install uses the legacy Compose command:
docker-compose up db
```

### Prisma

Prisma ORM uses the same Postgres database URL:

```bash
npx prisma generate
npx prisma migrate dev
npx prisma studio
```

### Authentication

Auth.js / NextAuth is configured with Prisma and a Google provider.

Auth routes are exposed at `/api/auth/*`, the public entry page is `/`, and the
protected application starts at `/dashboard`.

Only allowlisted email addresses can sign in. Add approved users to the
`AllowedUser` table with lowercase email addresses, for example through Prisma
Studio:

```bash
npx prisma studio
```

If an account is not in `AllowedUser`, Google sign-in is denied and the user is
sent back to `/`.

For the very first owner, you can also set `ADMIN_EMAIL` in `.env`. If that
email signs in, it bypasses `AllowedUser` once and the corresponding `User`
record is promoted to `ADMIN`. After that bootstrap path, `AllowedUser`
continues to act only as an allowed-email list.

Administrators can review the current allowlist from `/admin/allowlist`. That
screen is restricted to persisted `ADMIN` users.

### Run the app

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Testing

### Unit tests

```bash
npm run test:run
```

### Integration tests

Database-backed integration tests use the dedicated test database from
`.env.test`:

```bash
cp .env.test.example .env.test
docker compose up -d test-db
npm run db:test:migrate
npm run test:integration
```

### End-to-end tests

Playwright uses the same `.env.test` database setup:

```bash
cp .env.test.example .env.test
docker compose up -d test-db
npm run db:test:migrate
npm run test:e2e
```

`playwright.config.ts` loads `.env.test` through Next's `@next/env` loader, and
`prisma.test.config.ts` uses the same file for test migrations so browser tests
and DB-backed test setup stay aligned.
