const fs = require('fs');
const path = require('path');

const TEXT_EXTENSIONS = new Set([
  '.ts',
  '.tsx',
  '.js',
  '.jsx',
  '.mjs',
  '.cjs',
  '.json',
  '.md',
  '.css',
  '.yml',
  '.yaml',
]);

const IGNORED_DIRECTORIES = new Set([
  '.git',
  '.next',
  'node_modules',
  'playwright-report',
  'test-results',
]);

const MOJIBAKE_PATTERNS = [
  /\u00C3./g,
  /\u00C2/g,
  /\u00E2\u20AC[\u2122\u0153\u009D\u009C\u201D\u201C\u2014\u2013]?/g,
];

function findLikelyMojibake(text) {
  const matches = new Set();

  for (const pattern of MOJIBAKE_PATTERNS) {
    for (const match of text.matchAll(pattern)) {
      matches.add(match[0]);
    }
  }

  return [...matches];
}

function shouldScanFile(filePath) {
  return TEXT_EXTENSIONS.has(path.extname(filePath));
}

function collectTextFiles(dir, results = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORED_DIRECTORIES.has(entry.name)) {
      continue;
    }

    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      collectTextFiles(fullPath, results);
      continue;
    }

    if (shouldScanFile(fullPath)) {
      results.push(fullPath);
    }
  }

  return results;
}

function scanRepository(rootDir) {
  const findings = [];

  for (const filePath of collectTextFiles(rootDir)) {
    const text = fs.readFileSync(filePath, 'utf8');
    const matches = findLikelyMojibake(text);

    if (matches.length > 0) {
      findings.push({
        filePath,
        matches,
      });
    }
  }

  return findings;
}

function run() {
  const findings = scanRepository(process.cwd());

  if (findings.length === 0) {
    console.log('No likely mojibake detected.');
    return;
  }

  console.error('Likely mojibake detected in:');

  for (const finding of findings) {
    console.error(
      `- ${path.relative(process.cwd(), finding.filePath)} (${finding.matches.join(', ')})`,
    );
  }

  process.exitCode = 1;
}

if (require.main === module) {
  run();
}

module.exports = {
  collectTextFiles,
  findLikelyMojibake,
  scanRepository,
};
