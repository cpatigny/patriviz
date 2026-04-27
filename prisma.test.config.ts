import './scripts/load-test-env.mjs';
import { defineConfig } from 'prisma/config';

function requireEnv(name: 'DATABASE_URL') {
  const value = process.env[name];

  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: requireEnv('DATABASE_URL'),
  },
});
