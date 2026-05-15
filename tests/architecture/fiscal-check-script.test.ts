import { describe, expect, it } from '@jest/globals';

import packageJson from '../../package.json';

const REQUIRED_FISCAL_CHECK_PATHS = [
  'lib/portfolio/tax/shared/portfolio-tax-money.test.ts',
  'lib/portfolio/tax/shared/portfolio-tax-carryforwards.test.ts',
  'lib/portfolio/tax/estimates/portfolio-cost-basis.test.ts',
  'lib/portfolio/tax/shared/portfolio-tax-assumptions.test.ts',
  'lib/portfolio/tax/estimates/portfolio-tax-estimates.test.ts',
  'lib/portfolio/tax/estimates/portfolio-tax-diagnostics.test.ts',
  'lib/portfolio/tax/imports/crypto-tax-import-validation.test.ts',
  'lib/portfolio/tax/imports/portfolio-tax-import-csv.test.ts',
  'lib/portfolio/tax/imports/portfolio-tax-imports.test.ts',
  'lib/portfolio/tax/imports/portfolio-tax-import-repository.test.ts',
  'lib/portfolio/tax/lots/portfolio-tax-lot-repository.test.ts',
  'lib/validation/portfolio-tax-assumptions.test.ts',
  'lib/validation/portfolio-tax-history.test.ts',
  'lib/validation/profile-tax-settings.test.ts',
  'lib/auth/profile-tax-settings.test.ts',
  'app/accounts/actions.test.ts',
  'app/accounts/[accountId]/_tax/account-tax-assumptions-card.test.tsx',
  'app/settings/actions.test.ts',
  'app/settings/profile-tax-settings-form.test.tsx',
  'app/dashboard/_components/current-wealth-card.test.tsx',
  'app/dashboard/_components/unrealized-gain-loss-card.test.tsx',
  'app/accounts/[accountId]/_components/account-summary-cards.test.tsx',
  'app/accounts/[accountId]/_tax/account-tax-history-card.test.tsx',
  'app/accounts/[accountId]/_tax/account-tax-import-card.test.tsx',
  'app/accounts/[accountId]/_actions/tax-history-actions.test.ts',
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
