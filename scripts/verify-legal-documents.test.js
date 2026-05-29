const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '..');
const scriptPath = path.join(repoRoot, 'scripts', 'verify-legal-documents.mjs');

function sha256Hex(bytes) {
  return crypto.createHash('sha256').update(bytes).digest('hex');
}

function createTempLegalRoot() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'patriviz-legal-'));
}

function runVerify(rootDir) {
  return spawnSync(process.execPath, [scriptPath], {
    cwd: rootDir,
    encoding: 'utf8',
  });
}

function writeLegalFixture(rootDir, overrides = {}) {
  const termsPath = path.join(rootDir, 'legal', 'archive', 'terms');
  const subscriptionTermsPath = path.join(
    rootDir,
    'legal',
    'archive',
    'subscription-terms',
  );
  const privacyPath = path.join(rootDir, 'legal', 'archive', 'privacy');
  fs.mkdirSync(termsPath, { recursive: true });
  fs.mkdirSync(subscriptionTermsPath, { recursive: true });
  fs.mkdirSync(privacyPath, { recursive: true });

  const termsContent = Buffer.from('Terms fixture\n', 'utf8');
  const subscriptionTermsContent = Buffer.from(
    'Subscription terms fixture\n',
    'utf8',
  );
  const privacyContent = Buffer.from('Privacy fixture\n', 'utf8');
  fs.writeFileSync(path.join(termsPath, '2026-05-29.md'), termsContent);
  fs.writeFileSync(
    path.join(subscriptionTermsPath, '2026-05-29.md'),
    subscriptionTermsContent,
  );
  fs.writeFileSync(path.join(privacyPath, '2026-05-29.md'), privacyContent);

  const metadata = {
    privacy: {
      archivePath: 'legal/archive/privacy/2026-05-29.md',
      hash: sha256Hex(privacyContent),
      version: '2026-05-29',
    },
    subscriptionTerms: {
      archivePath: 'legal/archive/subscription-terms/2026-05-29.md',
      hash: sha256Hex(subscriptionTermsContent),
      version: '2026-05-29',
    },
    terms: {
      archivePath: 'legal/archive/terms/2026-05-29.md',
      hash: sha256Hex(termsContent),
      version: '2026-05-29',
    },
    ...overrides,
  };

  fs.mkdirSync(path.join(rootDir, 'legal'), { recursive: true });
  fs.writeFileSync(
    path.join(rootDir, 'legal', 'current-documents.json'),
    JSON.stringify(metadata, null, 2),
  );
}

describe('verify legal documents script', () => {
  let tempDirs = [];

  afterEach(() => {
    for (const tempDir of tempDirs) {
      fs.rmSync(tempDir, { force: true, recursive: true });
    }

    tempDirs = [];
  });

  it('accepts the current repository legal archives', () => {
    const result = runVerify(repoRoot);

    expect(result.status).toBe(0);
    expect(result.stdout).toContain('Legal document archives verified.');
  });

  it('fails when an archive is missing', () => {
    const rootDir = createTempLegalRoot();
    tempDirs.push(rootDir);
    writeLegalFixture(rootDir);
    fs.rmSync(path.join(rootDir, 'legal', 'archive', 'terms', '2026-05-29.md'));

    const result = runVerify(rootDir);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain(
      'Missing current terms archive: legal/archive/terms/2026-05-29.md',
    );
  });

  it('fails when a hash does not match exact file bytes', () => {
    const rootDir = createTempLegalRoot();
    tempDirs.push(rootDir);
    writeLegalFixture(rootDir, {
      terms: {
        archivePath: 'legal/archive/terms/2026-05-29.md',
        hash: '0'.repeat(64),
        version: '2026-05-29',
      },
    });

    const result = runVerify(rootDir);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('Invalid terms hash');
  });

  it('fails when the subscription terms archive is missing', () => {
    const rootDir = createTempLegalRoot();
    tempDirs.push(rootDir);
    writeLegalFixture(rootDir);
    fs.rmSync(
      path.join(
        rootDir,
        'legal',
        'archive',
        'subscription-terms',
        '2026-05-29.md',
      ),
    );

    const result = runVerify(rootDir);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain(
      'Missing current subscriptionTerms archive: legal/archive/subscription-terms/2026-05-29.md',
    );
  });

  it('fails when the subscription terms hash does not match exact file bytes', () => {
    const rootDir = createTempLegalRoot();
    tempDirs.push(rootDir);
    writeLegalFixture(rootDir, {
      subscriptionTerms: {
        archivePath: 'legal/archive/subscription-terms/2026-05-29.md',
        hash: '0'.repeat(64),
        version: '2026-05-29',
      },
    });

    const result = runVerify(rootDir);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('Invalid subscriptionTerms hash');
  });

  it('fails when a current version does not point to its archive path', () => {
    const rootDir = createTempLegalRoot();
    tempDirs.push(rootDir);
    writeLegalFixture(rootDir, {
      privacy: {
        archivePath: 'legal/archive/privacy/custom.md',
        hash: '0'.repeat(64),
        version: '2026-05-29',
      },
    });

    const result = runVerify(rootDir);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain(
      'privacy archive path must be legal/archive/privacy/2026-05-29.md, got legal/archive/privacy/custom.md',
    );
  });
});
