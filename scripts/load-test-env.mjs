import targets from './local-targets.js';
import * as nextEnv from '@next/env';

const { loadEnvConfig } = nextEnv.default ?? nextEnv;

// Playwright and Prisma test config run outside the Next.js runtime.
// Force test mode here so @next/env resolves .env.test consistently.
if (!process.env.NODE_ENV) {
  process.env.NODE_ENV = 'test';
}

loadEnvConfig(process.cwd());
targets.assertTestTargets(process.env);
