import './scripts/load-test-env.mjs';
import { defineConfig, devices } from '@playwright/test';

const e2ePort = process.env.PLAYWRIGHT_PORT ?? '3001';

if (!/^\d+$/u.test(e2ePort)) {
  throw new Error('PLAYWRIGHT_PORT must be a numeric TCP port.');
}

const baseURL = `http://127.0.0.1:${e2ePort}`;
const e2eAllowedHosts = `127.0.0.1:${e2ePort},localhost:${e2ePort}`;
const e2eCronSecret = 'test-cron-secret-with-at-least-32-chars';
const e2eStartCommand =
  e2ePort === '3001'
    ? 'npm run build && npm run start:test:e2e'
    : `npm run build && npm run start -- --port ${e2ePort}`;

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: e2eStartCommand,
    env: {
      ...process.env,
      APP_ALLOWED_HOSTS: process.env.APP_ALLOWED_HOSTS ?? e2eAllowedHosts,
      CRON_SECRET: process.env.CRON_SECRET ?? e2eCronSecret,
      NEXT_PUBLIC_POSTHOG_HOST:
        process.env.NEXT_PUBLIC_POSTHOG_HOST ?? 'https://eu.i.posthog.com',
      NEXT_PUBLIC_POSTHOG_KEY:
        process.env.NEXT_PUBLIC_POSTHOG_KEY ?? 'phc_e2e_public_project_key',
      NODE_ENV: 'production',
    },
    url: baseURL,
    reuseExistingServer: false,
    timeout: 240_000,
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
