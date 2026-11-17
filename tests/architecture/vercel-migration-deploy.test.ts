/**
 * @fileoverview Prevents Vercel deployments from silently omitting committed
 * Prisma migrations or running them before the production build succeeds.
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from '@jest/globals';

const PACKAGE_JSON_PATH = join(process.cwd(), 'package.json');
const VERCEL_CONFIG_PATH = join(process.cwd(), 'vercel.json');

describe('Vercel migration deployment', () => {
  it('does not schedule the retired billing recovery while retaining maintenance jobs', () => {
    const vercelConfig = JSON.parse(
      readFileSync(VERCEL_CONFIG_PATH, 'utf8'),
    ) as { crons?: Array<{ path: string }> };

    expect(vercelConfig.crons?.map((cron) => cron.path)).toEqual([
      '/api/cron/portfolio-import-cleanup',
      '/api/cron/session-cleanup',
      '/api/cron/legal-acceptance-purge',
    ]);
  });

  it('deploys Prisma migrations only after a successful application build', () => {
    const packageJson = JSON.parse(readFileSync(PACKAGE_JSON_PATH, 'utf8')) as {
      scripts?: Record<string, unknown>;
    };
    const vercelConfig = JSON.parse(
      readFileSync(VERCEL_CONFIG_PATH, 'utf8'),
    ) as { buildCommand?: unknown };

    expect(packageJson.scripts?.['db:deploy']).toBe('prisma migrate deploy');
    expect(vercelConfig.buildCommand).toBe(
      'npm run build && npm run db:deploy',
    );
  });
});
