/** @fileoverview Limit lightweight CI to editorial changes in the tested PR tree. */
const { execFileSync } = process.getBuiltinModule('node:child_process');
const { appendFileSync } = process.getBuiltinModule('node:fs');

const guides = new Set(['AGENTS.md', 'CLAUDE.md', 'DESIGN.md', 'PRODUCT.md']);

/** Compare the synthetic merge to its actual base, including both sides of renames. */
function isDocsOnly(base, git = readGit) {
  if (!/^[a-f0-9]{40}$/.test(base)) return false;
  try {
    if (git('rev-parse', 'HEAD^1').trim() !== base) return false;
    const diff = git(
      'diff',
      '--name-only',
      '--no-renames',
      '-z',
      base,
      'HEAD',
      '--',
    );
    if (!diff.endsWith('\0')) return false;
    return diff
      .slice(0, -1)
      .split('\0')
      .every(
        (file) => guides.has(file) || /^docs\/engineering\/.+\.md$/.test(file),
      );
  } catch {
    console.warn('Cannot verify the PR diff. Running full CI.');
    return false;
  }
}

function readGit(...args) {
  return execFileSync('git', args, { encoding: 'utf8' });
}

module.exports = { isDocsOnly };

if (require.main === module) {
  const docs = isDocsOnly(process.env.PR_BASE_SHA);
  appendFileSync(process.env.GITHUB_OUTPUT, `docs=${docs}\n`);
}
