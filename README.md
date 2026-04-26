This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

### Database

This project is set up to use [Neon Local](https://neon.com/docs/local/neon-local) for local database access. Neon Local runs a Docker proxy on `localhost:5432` and connects it to a persistent Neon development branch, so local writes do not hit `main`.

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
```

`BRANCH_ID` should be your persistent `dev` branch ID. This keeps local development data across container and PC restarts while keeping `main` untouched.

Start the local database proxy:

```bash
docker compose up db
# or, if your Docker install uses the legacy Compose command:
docker-compose up db
```

Use this local connection string from the app:

```bash
DATABASE_URL=postgres://neon:npg@localhost:5432/neondb?sslmode=require
```

Replace `neondb` if your Neon database uses a different database name.

### Prisma

Prisma ORM is configured for the same Postgres database URL:

```bash
npx prisma generate
npx prisma migrate dev
npx prisma studio
```

Keep `DATABASE_URL` pointed at the local Neon proxy during development:

```bash
DATABASE_URL=postgres://neon:npg@localhost:5432/neondb?sslmode=require
```

### Authentication

Auth.js / NextAuth is configured with Prisma and a Google provider.

Add these values to `.env`:

```bash
AUTH_SECRET=...
AUTH_GOOGLE_ID=...
AUTH_GOOGLE_SECRET=...
```

Then apply the Prisma schema changes:

```bash
npx prisma migrate dev --name auth
```

Auth routes are exposed at `/api/auth/*`, the public entry page is `/`, and the
protected example route is `/dashboard`.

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

### Testing

Unit tests use Jest and browser smoke tests use Playwright.

For local Playwright runs, use the dedicated test database instead of your main
development database:

```bash
cp .env.test.example .env.test
docker compose up -d test-db
npm run db:test:migrate
npm run test:e2e
```

This starts a separate Postgres instance on `localhost:5433` and keeps browser
tests isolated from your normal development data. `playwright.config.ts` loads
`.env.test` using Next's `@next/env` loader, and `prisma.test.config.ts` uses
the same file for test migrations, so browser tests and test DB setup follow
the same environment variable rules as the app.

Database-backed integration tests use the same `.env.test` database and can be
run separately from the fast unit suite:

```bash
npm run test:integration
```

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
