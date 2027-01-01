import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from '@jest/globals';

const CI_WORKFLOW_PATH = join(process.cwd(), '.github', 'workflows', 'ci.yml');

describe('CI fiscal workflow coverage', () => {
  it('pins actions and keeps Git credentials out of the checked-out tree', () => {
    const workflow = readFileSync(CI_WORKFLOW_PATH, 'utf8');
    const actions = workflow.split(/^(?: +)(?:- )?uses: /m).slice(1);
    expect(actions.length).toBeGreaterThan(0);
    for (const action of actions) {
      expect(action).toMatch(/^actions\/[\w-]+@[0-9a-f]{40}(?:\s|$)/);
      if (action.startsWith('actions/checkout@')) {
        const step = action.split(/\n +-(?: |$)/)[0];
        expect(step).toMatch(/^ +persist-credentials: false\s*$/m);
      }
    }
    expect(workflow).not.toContain('pull_request_target');
  });

  it('only uses the main base classifier before installing PR dependencies', () => {
    const workflow = readFileSync(CI_WORKFLOW_PATH, 'utf8');
    const scope = workflow
      .split('id: scope')[1]
      ?.split('- name: Install dependencies')[0];
    expect(scope).toContain("github.base_ref == 'main'");
    expect(scope).toContain('github.event.pull_request.base.sha');
    expect(scope).toContain(
      'git diff --quiet --no-renames "$PR_BASE_SHA" HEAD -- .github scripts tests',
    );
    expect(scope).toContain(
      'git cat-file blob "$PR_BASE_SHA:scripts/ci-docs-only.cjs"',
    );
    expect(scope).toContain(
      'result=$(node "$classifier") && [[ "$result" == true ]]',
    );
    expect(workflow).not.toContain('node scripts/ci-docs-only.cjs');
  });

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
