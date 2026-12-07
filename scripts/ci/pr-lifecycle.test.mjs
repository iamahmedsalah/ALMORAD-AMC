import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { load as parseYaml } from 'js-yaml';
import {
  cleanupClosedPrBranch,
  encodeGitRefPath,
  formatStatusComment,
  isProtectedBranch,
  pruneClosedDependabotBranches,
  STATUS_COMMENT_MARKER,
  syncPrStatusComment,
} from './pr-lifecycle.mjs';
import { dependencyPrReview } from './dependency-pr-review.mjs';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const repository = 'iamahmedsalah/ALMORAD-AMC';
const originalSha = '1'.repeat(40);
const baseSha = '2'.repeat(40);
const updateSha = '3'.repeat(40);
const dependencyPr = {number: 15, user: {login: 'dependabot[bot]'}, base: {sha: baseSha}, head: {sha: updateSha, repo: {full_name: repository}}};
const manifest = value => ({encoding: 'base64', content: Buffer.from(JSON.stringify(value)).toString('base64')});

test('dependency review reads version ranges at the merge base and PR head', async () => {
  const paths = [];
  const lines = await dependencyPrReview(dependencyPr, repository, async path => {
    paths.push(path);
    if (path === `compare/${baseSha}...${updateSha}`) return {merge_base_commit: {sha: originalSha}, files: [{filename: 'apps/web/package.json', status: 'modified'}, {filename: 'pnpm-lock.yaml'}]};
    if (path === `contents/apps/web/package.json?ref=${originalSha}`) return manifest({dependencies: {next: '16.4.5', zod: '^4.1.0'}});
    if (path === `contents/apps/web/package.json?ref=${updateSha}`) return manifest({dependencies: {next: '17.0.0', zod: '^4.1.1'}});
    throw new Error(`Unexpected review request ${path}`);
  });
  assert.equal(paths.length, 3);
  const review = lines.join('\n');
  assert.match(review, /Extended review/);
  assert.match(review, /`next`.*`16\.4\.5`.*`17\.0\.0`.*Major/);
  assert.match(review, /`zod`.*`\^4\.1\.0`.*`\^4\.1\.1`.*Patch/);
  assert.match(review, /Web rendering and browser flows/);
  assert.match(review, /pnpm-lock\.yaml/);
  assert.match(review, /pull\/15\/files/);
});

test('dependency review treats unknown, lockfile-only and Actions changes cautiously', async () => {
  const fork = {...dependencyPr, head: {...dependencyPr.head, repo: {full_name: 'another/fork'}}};
  assert.equal(await dependencyPrReview(fork, repository, () => assert.fail('no fetch for fork')), null);
  const compare = () => ({merge_base_commit: {sha: originalSha}, files: [{filename: '.github/workflows/ci.yml'}, {filename: 'pnpm-lock.yaml'}]});
  const workflowReview = (await dependencyPrReview(dependencyPr, repository, compare)).join('\n');
  assert.match(workflowReview, /Extended review/);
  assert.match(workflowReview, /GitHub Actions runners, permissions and release checks/);
  assert.match(workflowReview, /No direct package version changes were verified/);

  const fallback = await dependencyPrReview(dependencyPr, repository, () => {throw new Error('GitHub unavailable');});
  assert.match(fallback.join('\n'), /details could not be verified/);
});

test('isProtectedBranch and encodeGitRefPath validate branches and preserve nested slash segments', () => {
  assert.equal(
    encodeGitRefPath('dependabot/npm_and_yarn/nextjs-and-frontend'),
    'dependabot/npm_and_yarn/nextjs-and-frontend'
  );
  assert.equal(encodeGitRefPath('feat/seo #1'), 'feat/seo%20%231');

  for (const invalid of ['', 'feat..fix', '/feat', 'feat/', 'feat.lock', 'feat\\bar', 'a//b']) {
    assert.throws(() => encodeGitRefPath(invalid));
  }

  assert.equal(isProtectedBranch('main'), true);
  assert.equal(isProtectedBranch('staging'), true);
  assert.equal(isProtectedBranch('release/v1'), true);
  assert.equal(isProtectedBranch('feature/target', 'feature/target'), true);
  assert.equal(isProtectedBranch('custom-default', 'main', 'custom-default'), true);
  assert.equal(isProtectedBranch(''), true);

  assert.equal(isProtectedBranch('feat/seo-meta', 'main', 'main'), false);
  assert.equal(
    isProtectedBranch('dependabot/npm_and_yarn/nextjs-and-frontend', 'main', 'main'),
    false
  );
});

test('syncPrStatusComment creates sticky comment on normal PR and patches existing comment via commit lookup for dependabot PRs', async () => {
  const headSha = updateSha;
  const env = {
    GITHUB_TOKEN: 'ghs_test_token',
    GITHUB_REPOSITORY: 'iamahmedsalah/ALMORAD-AMC',
  };

  // Case 1: Create new comment when workflow_run.pull_requests contains PR #12
  const createdRequests = [];
  const createResult = await syncPrStatusComment({
    env,
    eventPayload: {
      workflow_run: {
        id: 501,
        run_number: 42,
        event: 'pull_request',
        conclusion: 'success',
        head_sha: headSha,
        html_url: 'https://github.com/iamahmedsalah/ALMORAD-AMC/actions/runs/501',
        pull_requests: [{ number: 12 }],
      },
    },
    fetchImpl: async (url, options = {}) => {
      const target = String(url);
      const method = options.method || 'GET';
      createdRequests.push({ method, target, body: options.body ? JSON.parse(options.body) : null });

      if (target === 'https://api.github.com/repos/iamahmedsalah/ALMORAD-AMC/pulls/12') {
        return Response.json({
          number: 12,
          state: 'open',
          base: { ref: 'main', repo: { full_name: 'iamahmedsalah/ALMORAD-AMC' } },
          head: { ref: 'feat/seo-meta', sha: headSha },
        });
      }
      if (
        target ===
        'https://api.github.com/repos/iamahmedsalah/ALMORAD-AMC/actions/runs/501/jobs?per_page=100'
      ) {
        return Response.json({
          jobs: [
            {
              name: 'Validate workspace / checks',
              conclusion: 'success',
              status: 'completed',
              html_url: 'https://github.com/iamahmedsalah/ALMORAD-AMC/actions/runs/501/job/1',
            },
            {
              name: 'PR Gate',
              conclusion: 'success',
              status: 'completed',
              html_url: 'https://github.com/iamahmedsalah/ALMORAD-AMC/actions/runs/501/job/2',
            },
          ],
        });
      }
      if (
        target ===
        'https://api.github.com/repos/iamahmedsalah/ALMORAD-AMC/issues/12/comments?per_page=100'
      ) {
        return Response.json([{ id: 1, body: 'Human review note' }]);
      }
      if (
        method === 'POST' &&
        target === 'https://api.github.com/repos/iamahmedsalah/ALMORAD-AMC/issues/12/comments'
      ) {
        return Response.json({ id: 99 }, { status: 201 });
      }
      throw new Error(`Unexpected request: ${method} ${target}`);
    },
  });

  assert.deepEqual(createResult, {
    ok: true,
    skipped: null,
    updatedPrs: [{ number: 12, action: 'created', commentId: 99 }],
  });
  const posted = createdRequests.find((req) => req.method === 'POST');
  assert.ok(posted);
  assert.match(posted.body.body, new RegExp(`^${STATUS_COMMENT_MARKER}`));
  assert.match(posted.body.body, /Ready for Review & Merge/);
  assert.match(posted.body.body, /Validate workspace \/ checks/);

  // Case 2: Dependabot PR where workflow_run.pull_requests is [] -> fallback to /commits/{sha}/pulls & PATCH existing
  const patchRequests = [];
  const patchResult = await syncPrStatusComment({
    env,
    eventPayload: {
      workflow_run: {
        id: 502,
        run_number: 43,
        event: 'pull_request',
        conclusion: 'failure',
        head_sha: headSha,
        html_url: 'https://github.com/iamahmedsalah/ALMORAD-AMC/actions/runs/502',
        pull_requests: [],
      },
    },
    fetchImpl: async (url, options = {}) => {
      const target = String(url);
      const method = options.method || 'GET';
      patchRequests.push({ method, target, body: options.body ? JSON.parse(options.body) : null });

      if (
        target ===
        `https://api.github.com/repos/iamahmedsalah/ALMORAD-AMC/commits/${headSha}/pulls`
      ) {
        return Response.json([
          {
            ...dependencyPr,
            number: 15,
            state: 'open',
            base: { ...dependencyPr.base, ref: 'main', repo: { full_name: repository } },
            head: { ...dependencyPr.head, ref: 'dependabot/npm_and_yarn/packages-major-review' },
          },
        ]);
      }
      if (target.endsWith(`/compare/${baseSha}...${headSha}`)) {
        return Response.json({merge_base_commit: {sha: originalSha}, files: [{filename: 'package.json', status: 'modified'}]});
      }
      if (target.endsWith(`/contents/package.json?ref=${originalSha}`)) return Response.json(manifest({devDependencies: {vitest: '^4.0.0'}}));
      if (target.endsWith(`/contents/package.json?ref=${headSha}`)) return Response.json(manifest({devDependencies: {vitest: '^5.0.0'}}));
      if (
        target ===
        'https://api.github.com/repos/iamahmedsalah/ALMORAD-AMC/actions/runs/502/jobs?per_page=100'
      ) {
        return Response.json({
          jobs: [
            {
              name: 'Security gates / secrets',
              conclusion: 'failure',
              status: 'completed',
              html_url: 'https://github.com/iamahmedsalah/ALMORAD-AMC/actions/runs/502/job/9',
            },
          ],
        });
      }
      if (
        target ===
        'https://api.github.com/repos/iamahmedsalah/ALMORAD-AMC/issues/15/comments?per_page=100'
      ) {
        return Response.json([{ id: 777, body: `${STATUS_COMMENT_MARKER}\nold body` }]);
      }
      if (
        method === 'PATCH' &&
        target === 'https://api.github.com/repos/iamahmedsalah/ALMORAD-AMC/issues/comments/777'
      ) {
        return Response.json({ id: 777 });
      }
      throw new Error(`Unexpected request: ${method} ${target}`);
    },
  });

  assert.deepEqual(patchResult, {
    ok: true,
    skipped: null,
    updatedPrs: [{ number: 15, action: 'updated', commentId: 777 }],
  });
  const patched = patchRequests.find((req) => req.method === 'PATCH');
  assert.ok(patched);
  assert.match(patched.body.body, /Checks Did Not Pass/);
  assert.match(patched.body.body, /❌ Failed/);
  assert.match(patched.body.body, /`vitest`.*`\^4\.0\.0`.*`\^5\.0\.0`.*Major/);
});

test('syncPrStatusComment skips non-PR runs and stale or closed PRs cleanly', async () => {
  const env = {
    GITHUB_TOKEN: 'ghs_test_token',
    GITHUB_REPOSITORY: 'iamahmedsalah/ALMORAD-AMC',
  };

  const pushSkipped = await syncPrStatusComment({
    env,
    eventPayload: { workflow_run: { event: 'push' } },
    fetchImpl: async () => {
      throw new Error('Should not fetch for push events');
    },
  });
  assert.deepEqual(pushSkipped, {
    ok: true,
    skipped: 'not-pull-request-run',
    updatedPrs: [],
  });

  const staleSkipped = await syncPrStatusComment({
    env,
    eventPayload: {
      workflow_run: {
        id: 600,
        run_number: 50,
        event: 'pull_request',
        conclusion: 'success',
        head_sha: 'oldsha111',
        pull_requests: [{ number: 20 }],
      },
    },
    fetchImpl: async (url) => {
      const target = String(url);
      if (target.endsWith('/pulls/20')) {
        return Response.json({
          number: 20,
          state: 'open',
          base: { ref: 'main', repo: { full_name: 'iamahmedsalah/ALMORAD-AMC' } },
          head: { ref: 'feat/x', sha: 'newsha222' },
        });
      }
      if (target.endsWith('/commits/oldsha111/pulls')) {
        return Response.json([
          {
            number: 20,
            state: 'closed',
            base: { ref: 'main', repo: { full_name: 'iamahmedsalah/ALMORAD-AMC' } },
            head: { ref: 'feat/x', sha: 'oldsha111' },
          },
        ]);
      }
      throw new Error(`Unexpected URL: ${target}`);
    },
  });
  assert.deepEqual(staleSkipped, {
    ok: true,
    skipped: 'no-matching-open-pr',
    updatedPrs: [],
  });
});

test('cleanupClosedPrBranch deletes merged and closed dependabot branches safely and blocks unsafe deletions', async () => {
  const env = {
    GITHUB_TOKEN: 'ghs_test_token',
    GITHUB_REPOSITORY: 'iamahmedsalah/ALMORAD-AMC',
  };

  // 1. Merged human PR deletes branch
  const deleteCalls = [];
  const mergedResult = await cleanupClosedPrBranch({
    env,
    eventPayload: {
      action: 'closed',
      pull_request: {
        merged: true,
        user: { login: 'iamahmedsalah' },
        base: { ref: 'main', repo: { default_branch: 'main', full_name: 'iamahmedsalah/ALMORAD-AMC' } },
        head: { ref: 'feat/seo-meta', repo: { full_name: 'iamahmedsalah/ALMORAD-AMC' } },
      },
    },
    fetchImpl: async (url, options = {}) => {
      const target = String(url);
      const method = options.method || 'GET';
      if (
        method === 'GET' &&
        target ===
          'https://api.github.com/repos/iamahmedsalah/ALMORAD-AMC/pulls?state=open&head=iamahmedsalah%3Afeat%2Fseo-meta&per_page=10'
      ) {
        return Response.json([]);
      }
      if (
        method === 'DELETE' &&
        target === 'https://api.github.com/repos/iamahmedsalah/ALMORAD-AMC/git/refs/heads/feat/seo-meta'
      ) {
        deleteCalls.push(target);
        return new Response(null, { status: 204 });
      }
      throw new Error(`Unexpected request: ${method} ${target}`);
    },
  });
  assert.deepEqual(mergedResult, {
    ok: true,
    deleted: true,
    branch: 'feat/seo-meta',
    reason: 'deleted',
  });
  assert.equal(deleteCalls.length, 1);

  // 2. Closed unmerged dependabot PR deletes branch & handles 404/422 idempotently
  for (const status of [204, 404, 422]) {
    const depResult = await cleanupClosedPrBranch({
      env,
      eventPayload: {
        action: 'closed',
        pull_request: {
          merged: false,
          user: { login: 'dependabot[bot]' },
          base: { ref: 'main', repo: { default_branch: 'main', full_name: 'iamahmedsalah/ALMORAD-AMC' } },
          head: {
            ref: 'dependabot/github_actions/github-actions-123',
            repo: { full_name: 'iamahmedsalah/ALMORAD-AMC' },
          },
        },
      },
      fetchImpl: async (url, options = {}) => {
        const target = String(url);
        const method = options.method || 'GET';
        if (method === 'GET') return Response.json([]);
        if (
          method === 'DELETE' &&
          target ===
            'https://api.github.com/repos/iamahmedsalah/ALMORAD-AMC/git/refs/heads/dependabot/github_actions/github-actions-123'
        ) {
          return new Response(null, { status });
        }
        throw new Error(`Unexpected request: ${method} ${target}`);
      },
    });
    assert.equal(depResult.ok, true);
    assert.equal(depResult.deleted, status === 204);
    assert.equal(depResult.reason, status === 204 ? 'deleted' : 'already-deleted');
  }

  // 3. Refuses external fork, protected branches, unmerged human PR, and active open PR branch
  const forkResult = await cleanupClosedPrBranch({
    env,
    eventPayload: {
      action: 'closed',
      pull_request: {
        merged: true,
        user: { login: 'contributor' },
        base: { ref: 'main', repo: { default_branch: 'main' } },
        head: { ref: 'feat/fork', repo: { full_name: 'contributor/ALMORAD-AMC' } },
      },
    },
    fetchImpl: async () => {
      throw new Error('Must not call GitHub API for external fork');
    },
  });
  assert.equal(forkResult.reason, 'external-repository');

  for (const branch of ['main', 'staging', 'release/1.0']) {
    const protectedRes = await cleanupClosedPrBranch({
      env,
      eventPayload: {
        action: 'closed',
        pull_request: {
          merged: true,
          user: { login: 'iamahmedsalah' },
          base: { ref: 'main', repo: { default_branch: 'main' } },
          head: { ref: branch, repo: { full_name: 'iamahmedsalah/ALMORAD-AMC' } },
        },
      },
      fetchImpl: async () => {
        throw new Error(`Must not delete protected branch ${branch}`);
      },
    });
    assert.equal(protectedRes.reason, 'protected-branch');
  }

  const unmergedHuman = await cleanupClosedPrBranch({
    env,
    eventPayload: {
      action: 'closed',
      pull_request: {
        merged: false,
        user: { login: 'iamahmedsalah' },
        base: { ref: 'main', repo: { default_branch: 'main' } },
        head: { ref: 'feat/wip', repo: { full_name: 'iamahmedsalah/ALMORAD-AMC' } },
      },
    },
    fetchImpl: async () => {
      throw new Error('Must not delete unmerged human branch');
    },
  });
  assert.equal(unmergedHuman.reason, 'unmerged-human-pr');

  const activeOpenPr = await cleanupClosedPrBranch({
    env,
    eventPayload: {
      action: 'closed',
      pull_request: {
        merged: true,
        user: { login: 'iamahmedsalah' },
        base: { ref: 'main', repo: { default_branch: 'main' } },
        head: { ref: 'feat/shared', repo: { full_name: 'iamahmedsalah/ALMORAD-AMC' } },
      },
    },
    fetchImpl: async (_url, options = {}) => {
      if ((options.method || 'GET') === 'GET') {
        return Response.json([{ number: 88 }]);
      }
      throw new Error('Must not delete branch with another open PR');
    },
  });
  assert.equal(activeOpenPr.reason, 'open-pr-still-uses-branch');
});

test('workflow and governance files enforce manual review gate, PR status reporting, and safe branch cleanup', () => {
  const ciCd = readFileSync(resolve(REPO_ROOT, '.github/workflows/ci-cd.yml'), 'utf8');
  const prLifecycle = readFileSync(
    resolve(REPO_ROOT, '.github/workflows/pr-lifecycle.yml'),
    'utf8'
  );
  const codeowners = readFileSync(resolve(REPO_ROOT, '.github/CODEOWNERS'), 'utf8');

  assert.match(ciCd, /\n\s{2}pr-gate:\r?\n/);
  assert.match(ciCd, /name:\s*PR Gate/);
  assert.match(ciCd, /needs:\s*\[validate,\s*security\]/);
  assert.match(ciCd, /release:\r?\n\s+name:.*\r?\n\s+needs:\s*\[validate,\s*security\]/);

  assert.match(prLifecycle, /workflow_run:/);
  assert.match(prLifecycle, /pull_request_target:/);
  assert.match(prLifecycle, /node scripts\/ci\/pr-lifecycle\.mjs status-comment/);
  assert.match(prLifecycle, /node scripts\/ci\/pr-lifecycle\.mjs cleanup-branch/);
  assert.doesNotMatch(prLifecycle, /^\s+ref:/m);

  assert.match(codeowners, /^\*\s+@iamahmedsalah$/m);

  const rendered = formatStatusComment({
    prNumber: 7,
    baseRef: 'main',
    headRef: 'feat/sample',
    headSha: '1234567890abcdef',
    runNumber: 10,
    runHtmlUrl: 'https://github.com/iamahmedsalah/ALMORAD-AMC/actions/runs/10',
    runConclusion: 'success',
    jobs: [],
  });
  assert.match(rendered, /Manual owner review required before merge to `main`/);
});

test('Dependabot keeps an owner assigned and groups security updates separately', () => {
  const config = parseYaml(readFileSync(resolve(REPO_ROOT, '.github/dependabot.yml'), 'utf8'));

  for (const ecosystem of ['github-actions', 'npm']) {
    const updates = config.updates.filter(update => update['package-ecosystem'] === ecosystem);
    assert.ok(updates.length > 0, `Missing Dependabot configuration for ${ecosystem}`);

    for (const update of updates) {
      assert.ok(update.assignees?.includes('iamahmedsalah'), `Missing owner assignee for ${ecosystem}`);
      assert.equal(Object.hasOwn(update, 'reviewers'), false, `Configure ${ecosystem} reviewers through CODEOWNERS`);
      assert.ok(Object.values(update.groups ?? {}).some(group =>
        group['applies-to'] === 'security-updates' && group.patterns?.includes('*')
      ), `Missing security update group for ${ecosystem}`);
    }
  }
});

test('pruneClosedDependabotBranches deletes superseded closed Dependabot branches and keeps open or brand-new branches', async () => {
  const env = {
    GITHUB_TOKEN: 'ghs_test_token',
    GITHUB_REPOSITORY: repository,
  };

  const deletedUrls = [];
  const result = await pruneClosedDependabotBranches({
    env,
    fetchImpl: async (url, options = {}) => {
      const target = String(url);
      const method = options.method || 'GET';

      if (
        method === 'GET' &&
        target === `https://api.github.com/repos/${repository}/git/matching-refs/heads/dependabot/`
      ) {
        return Response.json([
          { ref: 'refs/heads/dependabot/npm_and_yarn/apps/web/fullcalendar/core-7.1.5' },
          { ref: 'refs/heads/dependabot/npm_and_yarn/packages-routine-9ae0d5215e' },
          { ref: 'refs/heads/dependabot/npm_and_yarn/packages-routine-fb76b7c65d' },
          { ref: 'refs/heads/dependabot/npm_and_yarn/brand-new-branch' },
        ]);
      }

      if (
        method === 'GET' &&
        target === `https://api.github.com/repos/${repository}/pulls?state=open&per_page=100`
      ) {
        return Response.json([
          { number: 24, state: 'open', head: { ref: 'dependabot/npm_and_yarn/packages-routine-fb76b7c65d' } },
        ]);
      }

      if (
        method === 'GET' &&
        target.startsWith(`https://api.github.com/repos/${repository}/pulls?state=all&head=`)
      ) {
        if (target.includes('core-7.1.5') || target.includes('9ae0d5215e')) {
          return Response.json([{ number: 21, state: 'closed' }]);
        }
        if (target.includes('brand-new-branch')) {
          return Response.json([]);
        }
      }

      if (method === 'DELETE') {
        deletedUrls.push(target);
        if (target.endsWith('9ae0d5215e')) {
          return new Response(null, { status: 422 });
        }
        return new Response(null, { status: 204 });
      }

      throw new Error(`Unexpected request: ${method} ${target}`);
    },
  });

  assert.deepEqual(result.deletedBranches, [
    'dependabot/npm_and_yarn/apps/web/fullcalendar/core-7.1.5',
  ]);
  assert.deepEqual(result.skippedBranches, [
    { branch: 'dependabot/npm_and_yarn/packages-routine-9ae0d5215e', reason: 'already-deleted' },
    { branch: 'dependabot/npm_and_yarn/packages-routine-fb76b7c65d', reason: 'open-pr' },
    { branch: 'dependabot/npm_and_yarn/brand-new-branch', reason: 'no-pr-yet' },
  ]);
  assert.deepEqual(deletedUrls, [
    `https://api.github.com/repos/${repository}/git/refs/heads/dependabot/npm_and_yarn/apps/web/fullcalendar/core-7.1.5`,
    `https://api.github.com/repos/${repository}/git/refs/heads/dependabot/npm_and_yarn/packages-routine-9ae0d5215e`,
  ]);
});
