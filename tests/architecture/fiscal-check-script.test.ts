import { describe, expect, it } from '@jest/globals';

import packageJson from '../../package.json';

const REQUIRED_FISCAL_CHECK_PATHS = [
  'lib/portfolio/portfolio-tax-money.test.ts',
  'lib/portfolio/portfolio-tax-carryforwards.test.ts',
  'lib/portfolio/portfolio-cost-basis.test.ts',
  'lib/portfolio/portfolio-tax-assumptions.test.ts',
  'lib/portfolio/portfolio-tax-estimates.test.ts',
  'lib/portfolio/portfolio-tax-diagnostics.test.ts',
  'lib/portfolio/crypto-tax-import-validation.test.ts',
  'lib/portfolio/portfolio-tax-import-csv.test.ts',
  'lib/portfolio/portfolio-tax-imports.test.ts',
  'lib/portfolio/portfolio-tax-import-repository.test.ts',
  'lib/portfolio/portfolio-tax-lot-repository.test.ts',
  'lib/validation/portfolio-tax-assumptions.test.ts',
  'lib/validation/portfolio-tax-history.test.ts',
  'lib/validation/profile-tax-settings.test.ts',
  'lib/auth/profile-tax-settings.test.ts',
  'app/accounts/actions.test.ts',
  'app/accounts/[accountId]/account-tax-assumptions-card.test.tsx',
  'app/settings/actions.test.ts',
  'app/settings/profile-tax-settings-form.test.tsx',
  'app/dashboard/current-wealth-card.test.tsx',
  'app/dashboard/unrealized-gain-loss-card.test.tsx',
  'app/accounts/[accountId]/account-summary-cards.test.tsx',
  'app/accounts/[accountId]/account-tax-history-card.test.tsx',
  'app/accounts/[accountId]/account-tax-import-card.test.tsx',
  'app/accounts/[accountId]/tax-history-actions.test.ts',
  'tests/architecture/ci-fiscal-workflow.test.ts',
  'tests/architecture/fiscal-check-script.test.ts',
  'tests/architecture/fiscal-e2e-script.test.ts',
  'tests/architecture/tax-persistence.test.ts',
] as const;

describe('fiscal check script coverage', () => {
  it('keeps tax-critical unit, repository, action, and UI suites in check:fiscal', () => {
    const script = packageJson.scripts['check:fiscal'];

    expect(script).toContain('npm run check:tax-rules');
    expect(script).toContain('npm run check:tax-freshness');

    for (const requiredPath of REQUIRED_FISCAL_CHECK_PATHS) {
      expect(script).toContain(requiredPath);
    }
  });
});
