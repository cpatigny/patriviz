/** @jest-environment node */
const { isDocsOnly } = require('./ci-docs-only.cjs');

const base = 'a'.repeat(40);

function classify(paths) {
  const git = jest
    .fn()
    .mockReturnValueOnce(base + '\n')
    .mockReturnValueOnce(paths);
  return isDocsOnly(base, git);
}

test('allows only editorial guides and nested engineering Markdown', () => {
  expect(
    classify(
      'AGENTS.md\0CLAUDE.md\0DESIGN.md\0PRODUCT.md\0docs/engineering/a b/guide.md\0',
    ),
  ).toBe(true);
});

test.each([
  'README.md',
  'legal/archive/privacy/notice.md',
  'docs/tax-rule-update-workflow.md',
  'docs/portfolio-analytics-aggregates.md',
  '.github/workflows/ci.yml',
  'scripts/ci-docs-only.cjs',
  'scripts/ci-docs-only.test.js',
  'tests/architecture/ci-fiscal-workflow.test.ts',
  'docs/engineering/example.mdx',
  'app/page.tsx',
  'app/page.tsx\nAGENTS.md',
])('keeps full coverage when an editorial PR also touches %s', (file) => {
  expect(classify('AGENTS.md\0' + file + '\0')).toBe(false);
});

test('falls back to full checks for missing, incomplete or mismatched evidence', () => {
  expect(classify('')).toBe(false);
  expect(classify('AGENTS.md')).toBe(false);
  expect(isDocsOnly(undefined)).toBe(false);
  expect(isDocsOnly(base, () => 'b'.repeat(40))).toBe(false);
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  try {
    expect(
      isDocsOnly(base, () => {
        throw new Error('missing parent');
      }),
    ).toBe(false);
  } finally {
    warn.mockRestore();
  }
});
