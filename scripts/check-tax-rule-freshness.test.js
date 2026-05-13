const { execFileSync, spawnSync } = require('node:child_process');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '..');
const scriptArgs = [
  '--no-warnings',
  '--require',
  'ts-node/register/transpile-only',
  path.join(repoRoot, 'scripts', 'check-tax-rule-freshness.js'),
];

describe('check-tax-rule-freshness', () => {
  it('passes for the current reviewed tax-rule date', () => {
    const output = execFileSync(
      process.execPath,
      [...scriptArgs, '--checked-at=2026-05-11'],
      {
        cwd: repoRoot,
        encoding: 'utf8',
      },
    );

    expect(output).toContain('Tax-rule freshness OK for 2026-05-11');
  });

  it('fails when tax-rule sources are stale', () => {
    const result = spawnSync(
      process.execPath,
      [...scriptArgs, '--checked-at=2027-06-01'],
      {
        cwd: repoRoot,
        encoding: 'utf8',
      },
    );

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('Tax-rule freshness check failed');
    expect(result.stderr).toContain('Source stale');
  });

  it('rejects invalid checked-at dates', () => {
    const result = spawnSync(
      process.execPath,
      [...scriptArgs, '--checked-at=2026-5-1'],
      {
        cwd: repoRoot,
        encoding: 'utf8',
      },
    );

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('Invalid --checked-at value');
  });
});
