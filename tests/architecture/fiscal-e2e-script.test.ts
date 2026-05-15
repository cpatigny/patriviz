import { describe, expect, it } from '@jest/globals';

import packageJson from '../../package.json';

describe('fiscal E2E script coverage', () => {
  it('keeps tax-critical account scenarios in the fiscal E2E selection', () => {
    const script = packageJson.scripts['test:e2e:fiscal'];

    expect(script).toContain('tests/e2e/portfolio-tax-estimates.spec.ts');
    expect(script).toContain('tests/e2e/portfolio-tax-imports.spec.ts');
    expect(script).toContain('after-tax estimates');
    expect(script).toContain('PEL and CEL');
    expect(script).toContain('employee savings estimates');
    expect(script).toContain('missing fiscal assumptions');
    expect(script).toContain('marginal income tax rate');
    expect(script).toContain('household tax settings');
    expect(script).toContain('capital loss carryforward');
    expect(script).toContain('mature assurance-vie');
    expect(script).toContain('latent gain tax estimate gaps');
    expect(script).toContain('partial tax scenarios');
    expect(script).toContain('account fiscal drawers');
    expect(script).toContain('crypto fiscal import');
    expect(script).toContain('CTO fiscal import');
    expect(script).toContain('assurance-vie fiscal import');
    expect(script).toContain('employee savings fiscal import');
  });
});
