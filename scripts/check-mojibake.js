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
  return findLikelyMojibakeLocations(text).map((finding) => finding.match);
}

function findLikelyMojibakeLocations(text) {
  const matches = new Set();
  const findings = [];

  for (const pattern of MOJIBAKE_PATTERNS) {
    for (const match of text.matchAll(pattern)) {
      const matchedText = match[0];

      if (matches.has(`${match.index}:${matchedText}`)) {
        continue;
      }

      matches.add(`${match.index}:${matchedText}`);
      findings.push({
        match: matchedText,
        ...getLineAndColumn(text, match.index ?? 0),
        codePoints: getCodePoints(matchedText),
      });
    }
  }

  return findings.sort((left, right) =>
    left.line === right.line
      ? left.column - right.column
      : left.line - right.line,
  );
}

function getLineAndColumn(text, index) {
  let line = 1;
  let column = 1;

  for (let currentIndex = 0; currentIndex < index; currentIndex += 1) {
    if (text[currentIndex] === '\n') {
      line += 1;
      column = 1;
      continue;
    }

    column += 1;
  }

  return { column, line };
}

function getCodePoints(value) {
  return [...value].map((character) => {
    const codePoint = character.codePointAt(0);

    if (codePoint === undefined) {
      return 'U+0000';
    }

    return `U+${codePoint.toString(16).toUpperCase().padStart(4, '0')}`;
  });
}

function toAsciiEscapes(value) {
  return [...value]
    .map((character) => {
      const codePoint = character.codePointAt(0);

      if (codePoint !== undefined && codePoint >= 0x20 && codePoint <= 0x7e) {
        return character;
      }

      return `\\u{${(codePoint ?? 0).toString(16).toUpperCase().padStart(4, '0')}}`;
    })
    .join('');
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
    const locations = findLikelyMojibakeLocations(text);

    if (matches.length > 0) {
      findings.push({
        filePath,
        matches,
        locations,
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
    console.error(`- ${path.relative(process.cwd(), finding.filePath)}`);

    for (const location of finding.locations) {
      console.error(
        `  ${location.line}:${location.column} ${toAsciiEscapes(location.match)} (${location.codePoints.join(' ')})`,
      );
    }
  }

  process.exitCode = 1;
}

if (require.main === module) {
  run();
}

module.exports = {
  collectTextFiles,
  findLikelyMojibake,
  findLikelyMojibakeLocations,
  scanRepository,
  toAsciiEscapes,
};
