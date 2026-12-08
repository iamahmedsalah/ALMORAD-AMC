import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { analyzeDependencyPr, dependencyPrReview } from './dependency-pr-review.mjs';

export const STATUS_COMMENT_MARKER = '<!-- amc-pr-status-comment -->';
export const PROTECTED_BRANCHES = new Set([
  'main',
  'master',
  'staging',
  'develop',
  'production',
]);

const GITHUB_API_BASE = 'https://api.github.com';
const REPO_SEGMENT_PATTERN = /^[A-Za-z0-9_.-]+$/;

/**
 * Returns true if a branch name must never be deleted automatically.
 */
export function isProtectedBranch(branchName, baseRef = '', defaultBranch = 'main') {
  if (!branchName || typeof branchName !== 'string') {
    return true;
  }
  if (PROTECTED_BRANCHES.has(branchName)) {
    return true;
  }
  if (branchName === baseRef || branchName === defaultBranch) {
    return true;
  }
  if (branchName.startsWith('release/')) {
    return true;
  }
  return false;
}

/**
 * Validates a Git branch name and encodes each path segment while preserving
 * literal `/` separators required by GitHub's `git/refs/heads/{+ref}` route.
 */
export function encodeGitRefPath(branchName) {
  if (typeof branchName !== 'string' || branchName.length === 0) {
    throw new Error('Branch name must be a non-empty string.');
  }
  if (
    /[\u0000-\u001f\u007f]/.test(branchName) ||
    branchName.includes('\\') ||
    branchName.includes('@{') ||
    branchName.includes('..') ||
    branchName.startsWith('/') ||
    branchName.endsWith('/') ||
    branchName.endsWith('.lock')
  ) {
    throw new Error(`Invalid Git branch name: ${branchName}`);
  }

  const segments = branchName.split('/');
  for (const segment of segments) {
    if (!segment || segment === '.' || segment === '..') {
      throw new Error(`Invalid Git branch segment in: ${branchName}`);
    }
  }

  return segments.map(encodeURIComponent).join('/');
}

function sanitizeInline(value) {
  return String(value ?? '')
    .replace(/[\r\n]+/g, ' ')
    .replaceAll('`', "'")
    .replaceAll('|', '\\|');
}

function formatJobStatus(job) {
  const conclusion = job?.conclusion;
  if (conclusion === 'success') return '✅ Passed';
  if (conclusion === 'failure') return '❌ Failed';
  if (conclusion === 'cancelled') return '⚠️ Cancelled';
  if (conclusion === 'skipped') return '⏭️ Skipped on PR';
  return `⏳ ${sanitizeInline(job?.status || 'pending')}`;
}

/**
 * Builds the sticky Markdown summary comment posted/updated on each PR.
 */
export function formatStatusComment({
  prNumber,
  baseRef,
  headRef,
  headSha,
  runNumber,
  runHtmlUrl,
  runConclusion,
  jobs = [],
  dependencyReview,
}) {
  const heading =
    runConclusion === 'success'
      ? '### ✅ PR Status: Ready for Review & Merge'
      : '### ❌ PR Status: Checks Did Not Pass — Review Required';

  const workflowLink =
    typeof runHtmlUrl === 'string' && runHtmlUrl.startsWith('https://github.com/')
      ? `[CI/CD - Vercel monorepo #${sanitizeInline(runNumber)}](${runHtmlUrl})`
      : `CI/CD - Vercel monorepo #${sanitizeInline(runNumber)}`;

  const lines = [
    STATUS_COMMENT_MARKER,
    heading,
    '',
    `- **PR:** #${prNumber} (\`${sanitizeInline(headRef)}\` -> \`${sanitizeInline(baseRef)}\`)`,
    `- **Commit:** \`${sanitizeInline(String(headSha ?? '').slice(0, 7))}\``,
    `- **Workflow Run:** ${workflowLink}`,
    `- **Policy:** Manual owner review required before merge to \`${sanitizeInline(baseRef)}\`. The production release workflow runs from \`main\`. Head branch deletes automatically once merged.`,
    '',
    '| Check | Status | Details |',
    '| :--- | :--- | :--- |',
  ];

  if (jobs.length === 0) {
    lines.push('| CI/CD Workflow | ' + formatJobStatus({ conclusion: runConclusion }) + ' | - |');
  } else {
    for (const job of jobs) {
      const name = sanitizeInline(job?.name || 'Check');
      const status = formatJobStatus(job);
      const details =
        typeof job?.html_url === 'string' && job.html_url.startsWith('https://github.com/')
          ? `[Logs](${job.html_url})`
          : '-';
      lines.push(`| ${name} | ${status} | ${details} |`);
    }
  }

  if (dependencyReview) lines.push('', ...dependencyReview);

  return `${lines.join('\n')}\n`;
}

function parseRepoContext(env) {
  const token = typeof env.GITHUB_TOKEN === 'string' ? env.GITHUB_TOKEN.trim() : '';
  if (!token) {
    throw new Error('GitHub PR lifecycle failed: GITHUB_TOKEN is missing or empty.');
  }

  const repository =
    typeof env.GITHUB_REPOSITORY === 'string' ? env.GITHUB_REPOSITORY.trim() : '';
  const parts = repository.split('/');
  if (
    parts.length !== 2 ||
    !REPO_SEGMENT_PATTERN.test(parts[0]) ||
    !REPO_SEGMENT_PATTERN.test(parts[1])
  ) {
    throw new Error('GitHub PR lifecycle failed: GITHUB_REPOSITORY must be owner/repo.');
  }

  return { token, repository, owner: parts[0], repo: parts[1] };
}

function readEventPayload(env, eventPayload) {
  if (eventPayload !== undefined) {
    return eventPayload;
  }
  const eventPath = typeof env.GITHUB_EVENT_PATH === 'string' ? env.GITHUB_EVENT_PATH.trim() : '';
  if (!eventPath) {
    throw new Error('GitHub PR lifecycle failed: GITHUB_EVENT_PATH is missing.');
  }
  return JSON.parse(readFileSync(eventPath, 'utf8'));
}

function githubHeaders(token, hasJsonBody = false) {
  const headers = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'almorad-amc-pr-lifecycle',
  };
  if (hasJsonBody) {
    headers['Content-Type'] = 'application/json; charset=utf-8';
  }
  return headers;
}

async function fetchJson(fetchImpl, url, token, { method = 'GET', body } = {}) {
  const hasBody = body !== undefined;
  const response = await fetchImpl(url, {
    method,
    headers: githubHeaders(token, hasBody),
    ...(hasBody ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(20000),
  });

  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(`GitHub API ${method} failed (${response.status}) for ${url}.`);
  }

  return response.json();
}

async function findMatchingOpenPrs({ owner, repo, repository, workflowRun, headSha, token, fetchImpl }) {
  const matchedPrs = new Map();
  const candidates = Array.isArray(workflowRun.pull_requests) ? workflowRun.pull_requests : [];

  for (const candidate of candidates) {
    if (!candidate?.number) continue;
    const prUrl = `${GITHUB_API_BASE}/repos/${owner}/${repo}/pulls/${encodeURIComponent(String(candidate.number))}`;
    const pr = await fetchJson(fetchImpl, prUrl, token);
    if (
      pr?.state === 'open' &&
      pr?.head?.sha === headSha &&
      pr?.base?.repo?.full_name === repository
    ) {
      matchedPrs.set(pr.number, pr);
    }
  }

  if (matchedPrs.size === 0) {
    const commitPrsUrl = `${GITHUB_API_BASE}/repos/${owner}/${repo}/commits/${encodeURIComponent(String(headSha))}/pulls`;
    const commitPrs = await fetchJson(fetchImpl, commitPrsUrl, token);
    if (Array.isArray(commitPrs)) {
      for (const pr of commitPrs) {
        if (
          pr?.state === 'open' &&
          pr?.head?.sha === headSha &&
          pr?.base?.repo?.full_name === repository
        ) {
          matchedPrs.set(pr.number, pr);
        }
      }
    }
  }

  return matchedPrs;
}

async function deleteGitBranchRef({ owner, repo, branch, token, fetchImpl }) {
  const encodedRef = encodeGitRefPath(branch);
  const deleteUrl = `${GITHUB_API_BASE}/repos/${owner}/${repo}/git/refs/heads/${encodedRef}`;
  const response = await fetchImpl(deleteUrl, {
    method: 'DELETE',
    headers: githubHeaders(token),
    signal: AbortSignal.timeout(20000),
  });
  await response.body?.cancel();

  if (response.status === 200 || response.status === 204) {
    return { deleted: true, reason: 'deleted' };
  }

  if (response.status === 404 || response.status === 422) {
    return { deleted: false, reason: 'already-deleted' };
  }

  throw new Error(`GitHub branch delete failed (${response.status}) for ${branch}.`);
}

async function tryEnableNativeAutoMerge({ nodeId, token, fetchImpl }) {
  if (typeof nodeId !== 'string' || nodeId.trim().length === 0) {
    return false;
  }
  const response = await fetchImpl(`${GITHUB_API_BASE}/graphql`, {
    method: 'POST',
    headers: githubHeaders(token, true),
    body: JSON.stringify({
      query:
        'mutation($pullRequestId: ID!) { enablePullRequestAutoMerge(input: { pullRequestId: $pullRequestId, mergeMethod: SQUASH }) { pullRequest { autoMergeRequest { enabledAt } } } }',
      variables: { pullRequestId: nodeId },
    }),
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) {
    await response.body?.cancel();
    return false;
  }
  const payload = await response.json();
  if (Array.isArray(payload?.errors) && payload.errors.length > 0) {
    return false;
  }
  return Boolean(payload?.data?.enablePullRequestAutoMerge?.pullRequest?.autoMergeRequest);
}

/**
 * Posts or updates a sticky PR status summary comment once the CI/CD workflow
 * completes for a pull request (including `dependabot[bot]` PRs).
 */
export async function syncPrStatusComment({
  env = process.env,
  eventPayload,
  fetchImpl = globalThis.fetch,
} = {}) {
  const payload = readEventPayload(env, eventPayload);
  const workflowRun = payload?.workflow_run;
  if (workflowRun?.event !== 'pull_request') {
    return { ok: true, skipped: 'not-pull-request-run', updatedPrs: [] };
  }

  const { token, repository, owner, repo } = parseRepoContext(env);
  const runId = workflowRun.id;
  const runNumber = workflowRun.run_number;
  const runHtmlUrl = workflowRun.html_url;
  const runConclusion = workflowRun.conclusion;
  const headSha = workflowRun.head_sha;

  if (!runId || !headSha) {
    throw new Error('GitHub PR lifecycle failed: workflow_run id or head_sha is missing.');
  }

  const matchedPrs = await findMatchingOpenPrs({
    owner,
    repo,
    repository,
    workflowRun,
    headSha,
    token,
    fetchImpl,
  });

  if (matchedPrs.size === 0) {
    return { ok: true, skipped: 'no-matching-open-pr', updatedPrs: [] };
  }

  const jobsUrl = `${GITHUB_API_BASE}/repos/${owner}/${repo}/actions/runs/${encodeURIComponent(String(runId))}/jobs?per_page=100`;
  const jobsPayload = await fetchJson(fetchImpl, jobsUrl, token);
  const jobs = Array.isArray(jobsPayload?.jobs) ? jobsPayload.jobs : [];

  const updatedPrs = [];

  for (const pr of matchedPrs.values()) {
    const dependencyReview = await dependencyPrReview(pr, repository, path => fetchJson(fetchImpl, `${GITHUB_API_BASE}/repos/${owner}/${repo}/${path}`, token));
    const body = formatStatusComment({
      prNumber: pr.number,
      baseRef: pr.base?.ref || '',
      headRef: pr.head?.ref || '',
      headSha,
      runNumber,
      runHtmlUrl,
      runConclusion,
      jobs,
      dependencyReview,
    });

    const commentsUrl = `${GITHUB_API_BASE}/repos/${owner}/${repo}/issues/${encodeURIComponent(String(pr.number))}/comments?per_page=100`;
    const comments = await fetchJson(fetchImpl, commentsUrl, token);
    const existing = Array.isArray(comments)
      ? comments.find(
          (comment) =>
            typeof comment?.body === 'string' && comment.body.includes(STATUS_COMMENT_MARKER)
        )
      : null;

    if (existing?.id) {
      const updateUrl = `${GITHUB_API_BASE}/repos/${owner}/${repo}/issues/comments/${encodeURIComponent(String(existing.id))}`;
      const updated = await fetchJson(fetchImpl, updateUrl, token, {
        method: 'PATCH',
        body: { body },
      });
      updatedPrs.push({
        number: pr.number,
        action: 'updated',
        commentId: updated?.id ?? existing.id,
      });
    } else {
      const createUrl = `${GITHUB_API_BASE}/repos/${owner}/${repo}/issues/${encodeURIComponent(String(pr.number))}/comments`;
      const created = await fetchJson(fetchImpl, createUrl, token, {
        method: 'POST',
        body: { body },
      });
      updatedPrs.push({
        number: pr.number,
        action: 'created',
        commentId: created?.id ?? null,
      });
    }
  }

  return { ok: true, skipped: null, updatedPrs };
}

/**
 * Deletes the head branch safely when a PR finishes (merged PRs, or closed
 * Dependabot PRs) while protecting core branches, forks, and active PRs.
 */
export async function cleanupClosedPrBranch({
  env = process.env,
  eventPayload,
  fetchImpl = globalThis.fetch,
} = {}) {
  const payload = readEventPayload(env, eventPayload);
  if (payload?.action !== 'closed' || !payload?.pull_request) {
    return { ok: true, deleted: false, reason: 'not-closed-pr' };
  }

  const { token, repository, owner, repo } = parseRepoContext(env);
  const pr = payload.pull_request;
  const headRef = pr.head?.ref || '';
  const baseRef = pr.base?.ref || '';
  const defaultBranch = pr.base?.repo?.default_branch || 'main';

  if (pr.head?.repo?.full_name !== repository) {
    return { ok: true, deleted: false, reason: 'external-repository' };
  }

  if (isProtectedBranch(headRef, baseRef, defaultBranch)) {
    return { ok: true, deleted: false, reason: 'protected-branch' };
  }

  const isMerged = pr.merged === true;
  const isDependabotClosed = headRef.startsWith('dependabot/');

  if (!isMerged && !isDependabotClosed) {
    return { ok: true, deleted: false, reason: 'unmerged-human-pr' };
  }

  const openPrsUrl = `${GITHUB_API_BASE}/repos/${owner}/${repo}/pulls?state=open&head=${encodeURIComponent(`${owner}:${headRef}`)}&per_page=10`;
  const openPrs = await fetchJson(fetchImpl, openPrsUrl, token);
  if (Array.isArray(openPrs) && openPrs.length > 0) {
    return { ok: true, deleted: false, reason: 'open-pr-still-uses-branch' };
  }

  const branchDelete = await deleteGitBranchRef({
    owner,
    repo,
    branch: headRef,
    token,
    fetchImpl,
  });

  return {
    ok: true,
    deleted: branchDelete.deleted,
    branch: headRef,
    reason: branchDelete.reason,
  };
}

/**
 * Squash-merges verified routine minor/patch npm Dependabot PRs targeting
 * `main` strictly after `CI/CD - Vercel monorepo` and its `PR Gate` succeed.
 * Major updates, `0.x` minors, workflow edits, non-manifest changes, drafts,
 * and human/fork PRs always remain manual.
 */
export async function autoMergeDependabotPr({
  env = process.env,
  eventPayload,
  fetchImpl = globalThis.fetch,
} = {}) {
  const payload = readEventPayload(env, eventPayload);
  const workflowRun = payload?.workflow_run;
  if (workflowRun?.event !== 'pull_request') {
    return { ok: true, skipped: 'not-pull-request-run', results: [] };
  }
  if (workflowRun?.conclusion !== 'success') {
    return { ok: true, skipped: 'workflow-not-succeeded', results: [] };
  }

  const { token, repository, owner, repo } = parseRepoContext(env);
  const runId = workflowRun.id;
  const headSha = workflowRun.head_sha;

  if (!runId || !headSha) {
    throw new Error('GitHub PR lifecycle failed: workflow_run id or head_sha is missing.');
  }

  const jobsUrl = `${GITHUB_API_BASE}/repos/${owner}/${repo}/actions/runs/${encodeURIComponent(String(runId))}/jobs?per_page=100`;
  const jobsPayload = await fetchJson(fetchImpl, jobsUrl, token);
  const jobs = Array.isArray(jobsPayload?.jobs) ? jobsPayload.jobs : [];

  const prGatePassed = jobs.some(
    (job) => job?.name === 'PR Gate' && job?.conclusion === 'success'
  );
  const hasUnsuccessfulJob = jobs.some(
    (job) =>
      job?.conclusion !== 'success' &&
      job?.conclusion !== 'skipped' &&
      job?.conclusion !== 'neutral'
  );

  if (!prGatePassed || hasUnsuccessfulJob) {
    return { ok: true, skipped: 'pr-gate-not-passed', results: [] };
  }

  const matchedPrs = await findMatchingOpenPrs({
    owner,
    repo,
    repository,
    workflowRun,
    headSha,
    token,
    fetchImpl,
  });

  if (matchedPrs.size === 0) {
    return { ok: true, skipped: 'no-matching-open-pr', results: [] };
  }

  const results = [];

  for (const pr of matchedPrs.values()) {
    const headRef = pr.head?.ref || '';
    const baseRef = pr.base?.ref || '';
    const defaultBranch = pr.base?.repo?.default_branch || 'main';

    if (pr.user?.login !== 'dependabot[bot]') {
      results.push({ number: pr.number, action: 'skipped', reason: 'not-dependabot' });
      continue;
    }
    if (pr.draft === true) {
      results.push({ number: pr.number, action: 'skipped', reason: 'draft-pr' });
      continue;
    }
    if (baseRef !== 'main') {
      results.push({ number: pr.number, action: 'skipped', reason: 'non-main-base' });
      continue;
    }
    if (pr.head?.repo?.full_name !== repository) {
      results.push({ number: pr.number, action: 'skipped', reason: 'external-repository' });
      continue;
    }
    if (!headRef.startsWith('dependabot/') || isProtectedBranch(headRef, baseRef, defaultBranch)) {
      results.push({ number: pr.number, action: 'skipped', reason: 'non-dependabot-branch' });
      continue;
    }

    const analysis = await analyzeDependencyPr(pr, repository, (path) =>
      fetchJson(fetchImpl, `${GITHUB_API_BASE}/repos/${owner}/${repo}/${path}`, token)
    );
    if (!analysis?.autoMergeEligible) {
      results.push({
        number: pr.number,
        action: 'skipped',
        reason: analysis?.autoMergeReason || 'not-eligible',
      });
      continue;
    }

    const mergeUrl = `${GITHUB_API_BASE}/repos/${owner}/${repo}/pulls/${encodeURIComponent(String(pr.number))}/merge`;
    const mergeResponse = await fetchImpl(mergeUrl, {
      method: 'PUT',
      headers: githubHeaders(token, true),
      body: JSON.stringify({ sha: headSha, merge_method: 'squash' }),
      signal: AbortSignal.timeout(20000),
    });

    if (mergeResponse.ok) {
      await mergeResponse.body?.cancel();
      const openPrsUrl = `${GITHUB_API_BASE}/repos/${owner}/${repo}/pulls?state=open&head=${encodeURIComponent(`${owner}:${headRef}`)}&per_page=10`;
      const openPrs = await fetchJson(fetchImpl, openPrsUrl, token);
      let branchDeleted = false;
      if (!Array.isArray(openPrs) || openPrs.length === 0) {
        const deleted = await deleteGitBranchRef({
          owner,
          repo,
          branch: headRef,
          token,
          fetchImpl,
        });
        branchDeleted = deleted.deleted;
      }
      results.push({ number: pr.number, action: 'merged', sha: headSha, branchDeleted });
      continue;
    }

    await mergeResponse.body?.cancel();
    if (mergeResponse.status === 405 || mergeResponse.status === 409 || mergeResponse.status === 422) {
      const enabled = await tryEnableNativeAutoMerge({
        nodeId: pr.node_id,
        token,
        fetchImpl,
      });
      if (enabled) {
        results.push({ number: pr.number, action: 'auto-merge-enabled', sha: headSha });
      } else {
        results.push({
          number: pr.number,
          action: 'blocked',
          status: mergeResponse.status,
          reason: 'manual-merge-or-approval-required',
        });
      }
      continue;
    }

    throw new Error(`GitHub PR merge failed (${mergeResponse.status}) for #${pr.number}.`);
  }

  return { ok: true, skipped: null, results };
}

/**
 * Sweeps orphaned `dependabot/*` branches whose pull requests have already
 * been closed (for example, superseded PRs closed directly by Dependabot).
 * Never deletes a branch that has an open PR or has no PR created yet.
 */
export async function pruneClosedDependabotBranches({
  env = process.env,
  fetchImpl = globalThis.fetch,
} = {}) {
  const { token, owner, repo } = parseRepoContext(env);
  const refsUrl = `${GITHUB_API_BASE}/repos/${owner}/${repo}/git/matching-refs/heads/dependabot/`;
  const refsResponse = await fetchImpl(refsUrl, {
    method: 'GET',
    headers: githubHeaders(token),
    signal: AbortSignal.timeout(20000),
  });

  if (refsResponse.status === 404) {
    await refsResponse.body?.cancel();
    return { ok: true, deletedBranches: [], skippedBranches: [] };
  }
  if (!refsResponse.ok) {
    await refsResponse.body?.cancel();
    throw new Error(`GitHub API GET failed (${refsResponse.status}) for ${refsUrl}.`);
  }

  const refsPayload = await refsResponse.json();
  const dependabotBranches = (Array.isArray(refsPayload) ? refsPayload : [])
    .map((item) => (typeof item?.ref === 'string' ? item.ref : ''))
    .filter((ref) => ref.startsWith('refs/heads/dependabot/'))
    .map((ref) => ref.slice('refs/heads/'.length))
    .filter((branch) => !isProtectedBranch(branch));

  if (dependabotBranches.length === 0) {
    return { ok: true, deletedBranches: [], skippedBranches: [] };
  }

  const openPrsUrl = `${GITHUB_API_BASE}/repos/${owner}/${repo}/pulls?state=open&per_page=100`;
  const openPrs = await fetchJson(fetchImpl, openPrsUrl, token);
  const openHeadRefs = new Set(
    (Array.isArray(openPrs) ? openPrs : [])
      .map((pr) => (typeof pr?.head?.ref === 'string' ? pr.head.ref : ''))
      .filter(Boolean)
  );

  const deletedBranches = [];
  const skippedBranches = [];

  for (const branch of dependabotBranches) {
    if (openHeadRefs.has(branch)) {
      skippedBranches.push({ branch, reason: 'open-pr' });
      continue;
    }

    const branchPrsUrl = `${GITHUB_API_BASE}/repos/${owner}/${repo}/pulls?state=all&head=${encodeURIComponent(`${owner}:${branch}`)}&per_page=10`;
    const branchPrs = await fetchJson(fetchImpl, branchPrsUrl, token);

    if (!Array.isArray(branchPrs) || branchPrs.length === 0) {
      skippedBranches.push({ branch, reason: 'no-pr-yet' });
      continue;
    }
    if (branchPrs.some((pr) => pr?.state === 'open')) {
      skippedBranches.push({ branch, reason: 'open-pr' });
      continue;
    }

    const encodedRef = encodeGitRefPath(branch);
    const deleteUrl = `${GITHUB_API_BASE}/repos/${owner}/${repo}/git/refs/heads/${encodedRef}`;
    const deleteRes = await fetchImpl(deleteUrl, {
      method: 'DELETE',
      headers: githubHeaders(token),
      signal: AbortSignal.timeout(20000),
    });
    await deleteRes.body?.cancel();

    if (deleteRes.status === 200 || deleteRes.status === 204) {
      deletedBranches.push(branch);
    } else if (deleteRes.status === 404 || deleteRes.status === 422) {
      skippedBranches.push({ branch, reason: 'already-deleted' });
    } else {
      throw new Error(`GitHub branch delete failed (${deleteRes.status}) for ${branch}.`);
    }
  }

  return { ok: true, deletedBranches, skippedBranches };
}

const invokedDirectly =
  typeof process.argv[1] === 'string' &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (invokedDirectly) {
  const command = process.argv[2];
  try {
    let result;
    if (command === 'status-comment') {
      result = await syncPrStatusComment();
    } else if (command === 'auto-merge') {
      result = await autoMergeDependabotPr();
    } else if (command === 'cleanup-branch') {
      const direct = await cleanupClosedPrBranch();
      const pruned = await pruneClosedDependabotBranches();
      result = { ...direct, prunedDependabotBranches: pruned.deletedBranches };
    } else if (command === 'prune-branches') {
      result = await pruneClosedDependabotBranches();
    } else {
      throw new Error(
        'Usage: node scripts/ci/pr-lifecycle.mjs <status-comment|auto-merge|cleanup-branch|prune-branches>'
      );
    }
    console.log(JSON.stringify(result));
  } catch (error) {
    const message = error instanceof Error ? error.message : 'PR lifecycle command failed.';
    console.error(message);
    process.exitCode = 1;
  }
}
