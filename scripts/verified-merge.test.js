/** @jest-environment node */
const { hasVerifiedMerge } = require('./verified-merge.cjs');
const repository = 'owner/project';
function check({
  parents = ['base', 'head'],
  tree = 'tested',
  conclusion = 'success',
  merged = true,
} = {}) {
  const read = jest
    .fn()
    .mockResolvedValueOnce({
      parents: parents.map((sha) => ({ sha })),
      tree: { sha: tree },
    })
    .mockResolvedValueOnce(
      merged
        ? [
            {
              merged_at: 'today',
              number: 123,
              merge_commit_sha: 'merge',
              head: { sha: 'head', repo: { full_name: repository } },
              base: { ref: 'main' },
            },
          ]
        : [],
    )
    .mockResolvedValueOnce({
      artifacts: [
        {
          name: 'verified-pr-123-tested',
          workflow_run: { id: 42, head_sha: 'head' },
        },
      ],
    })
    .mockResolvedValueOnce({
      head_sha: 'head',
      head_repository: { full_name: repository },
      path: '.github/workflows/ci.yml',
      event: 'pull_request',
      status: 'completed',
      conclusion,
    });
  return hasVerifiedMerge({ sha: 'merge', before: 'base', repository, read });
}
test('reuses a successful run on exactly the merged tree', async () =>
  expect(await check()).toBe(true));
test.each([
  { parents: ['base'] },
  { parents: ['different', 'head'] },
  { tree: 'changed' },
  { conclusion: 'failure' },
  { merged: false },
])(
  'requires full checks without trustworthy merge evidence %#',
  async (input) => expect(await check(input)).toBe(false),
);
