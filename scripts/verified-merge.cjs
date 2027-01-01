/** @fileoverview Reuse only successful CI evidence for an identical GitHub PR merge. */

/** Direct pushes, changed bases and missing evidence always run full CI. */
async function hasVerifiedMerge({ sha, before, repository, read }) {
  const commit = await read('/git/commits/' + sha);
  if (commit.parents.length !== 2 || commit.parents[0].sha !== before)
    return false;
  const head = commit.parents[1].sha;
  const prs = await read('/commits/' + sha + '/pulls');
  const pr = prs.find(
    (p) =>
      p.merged_at &&
      p.merge_commit_sha === sha &&
      p.base.ref === 'main' &&
      p.head.sha === head &&
      p.head.repo?.full_name === repository,
  );
  if (!pr) return false;
  const name = 'verified-pr-' + pr.number + '-' + commit.tree.sha;
  const { artifacts } = await read('/actions/artifacts?name=' + name);
  for (const artifact of artifacts) {
    if (
      artifact.expired ||
      artifact.name !== name ||
      artifact.workflow_run?.head_sha !== head
    )
      continue;
    const run = await read('/actions/runs/' + artifact.workflow_run.id);
    if (
      run.path === '.github/workflows/ci.yml' &&
      run.event === 'pull_request' &&
      run.status === 'completed' &&
      run.conclusion === 'success' &&
      run.head_sha === head &&
      run.head_repository?.full_name === repository
    )
      return true;
  }
  return false;
}
module.exports = { hasVerifiedMerge };
if (require.main === module) {
  const repository = process.env.GITHUB_REPOSITORY;
  const read = async (path) => {
    const response = await fetch(
      'https://api.github.com/repos/' + repository + path,
      {
        headers: { Authorization: 'Bearer ' + process.env.GH_TOKEN },
        signal: AbortSignal.timeout(5000),
        redirect: 'error',
      },
    );
    if (!response.ok) throw new Error('GitHub API unavailable');
    return response.json();
  };
  hasVerifiedMerge({
    sha: process.env.GITHUB_SHA,
    before: process.env.PREVIOUS_SHA,
    repository,
    read,
  })
    .then(async (reuse) => {
      const { appendFile } = await import('node:fs/promises');
      await appendFile(process.env.GITHUB_OUTPUT, 'reuse=' + reuse + '\n');
    })
    .catch(() =>
      console.warn('No verified merge evidence available. Running full CI.'),
    );
}
