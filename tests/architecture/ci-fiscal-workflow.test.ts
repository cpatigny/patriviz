import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from '@jest/globals';

const CI_WORKFLOW_PATH = join(process.cwd(), '.github', 'workflows', 'ci.yml');

describe('CI fiscal workflow coverage', () => {
  it('runs fiscal checks and browser E2E coverage in CI', () => {
    const workflow = readFileSync(CI_WORKFLOW_PATH, 'utf8');

    expect(workflow).toContain('npm run check:tax-freshness');
    expect(workflow).toContain('workflow_dispatch:');
    expect(workflow).toContain("needs.verify.result == 'success'");
    expect(
      readFileSync(join(process.cwd(), 'playwright.config.ts'), 'utf8'),
    ).toContain('npm run build &&');
    expect(workflow).toContain('npm run test:run');
    expect(workflow).toContain('npm run test:integration');
    expect(workflow).toContain('npm run test:e2e');
    expect(workflow).toContain('npx prisma migrate deploy');
    expect(workflow).toContain(
      'APP_ALLOWED_HOSTS: 127.0.0.1:3001,localhost:3001',
    );
  });
});
