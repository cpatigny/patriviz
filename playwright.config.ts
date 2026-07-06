import './scripts/load-test-env.mjs';
import { defineConfig, devices } from '@playwright/test';

const baseURL = 'http://127.0.0.1:3001';
const e2eAllowedHosts = '127.0.0.1:3001,localhost:3001';
const e2eCronSecret = 'test-cron-secret-with-at-least-32-chars';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL,
    trace: 'on-first-retry',
  },
  webServer: {
    command: 'npm run build && npm run start:test:e2e',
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
