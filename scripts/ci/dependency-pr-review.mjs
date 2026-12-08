const manifestPath = /^(?:package\.json|(?:apps|packages)\/[a-z0-9_-]+\/package\.json)$/i;
const workflowPath = /^\.github\/(?:workflows|actions)\//;
const dependencyKeys = ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies'];
const packageLockFiles = new Set(['pnpm-lock.yaml', 'pnpm-workspace.yaml']);
const shaPattern = /^[a-f0-9]{40}$/i;

function code(value) {
  return '`' + String(value).slice(0, 180).replace(/[\x00-\x1f\x7f]/g, ' ').replaceAll('`', "'").replaceAll('|', '\\|') + '`';
}

function versionChange(before, after) {
  if (before === undefined) return 'Added';
  if (after === undefined) return 'Removed';
  const version = /^[~^=]?v?(\d+)\.(\d+)\.(\d+)$/;
  const previous = version.exec(before);
  const next = version.exec(after);
  if (!previous || !next) return 'Review range';
  if (previous[1] !== next[1]) return 'Major';
  if (previous[2] !== next[2]) return next[1] === '0' ? '0.x minor' : 'Minor';
  return previous[3] !== next[3] ? 'Patch' : 'Range changed';
}

function affectedArea(name) {
  if (/^(?:next$|next-intl$|react(?:-dom)?$|@next\/|@react-three\/)/.test(name)) return 'Web rendering and browser flows';
  if (/^(?:prisma$|@prisma\/|pg$)/.test(name)) return 'Prisma, PostgreSQL and migrations';
  if (/^(?:@nestjs\/|zod$)/.test(name)) return 'API contracts and staff workflows';
  if (/^(?:typescript(?:-eslint)?$|vitest$|eslint(?:-|$)|@typescript-eslint\/|turbo$|@playwright\/)/.test(name)) return 'Build, lint or test tooling';
  return null;
}

function manifestChanges(path, previous, next) {
  const changes = [];
  for (const section of dependencyKeys) {
    const before = new Map(Object.entries(previous[section] ?? {}));
    const after = new Map(Object.entries(next[section] ?? {}));
    for (const name of new Set([...before.keys(), ...after.keys()])) {
      const from = before.get(name);
      const to = after.get(name);
      if (from !== to) changes.push({path, section, name, from, to, kind: versionChange(from, to)});
    }
  }
  const fields = new Set([...Object.keys(previous), ...Object.keys(next)]);
  const otherSettings = [...fields].filter(field => !dependencyKeys.includes(field) && JSON.stringify(previous[field]) !== JSON.stringify(next[field]));
  return {changes, otherSettings};
}

async function readManifest(read, path, sha) {
  const url = `contents/${path.split('/').map(encodeURIComponent).join('/')}?ref=${sha}`;
  const file = await read(url);
  if (file?.encoding !== 'base64' || typeof file.content !== 'string') throw new Error('Invalid package manifest response');
  const manifest = JSON.parse(Buffer.from(file.content, 'base64').toString('utf8'));
  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) throw new Error('Invalid package manifest');
  return manifest;
}

function evaluateAutoMerge({
  baseRef,
  files,
  manifests,
  changes,
  workflows,
  otherFiles,
  hasOtherSettings,
}) {
  if (baseRef && baseRef !== 'main') {
    return { eligible: false, reason: 'non-main-base' };
  }
  if (files.length === 0 || files.length >= 300) {
    return { eligible: false, reason: 'unverified-diff' };
  }
  if (workflows.length > 0) {
    return { eligible: false, reason: 'workflow-files-changed' };
  }
  if (files.includes('pnpm-workspace.yaml')) {
    return { eligible: false, reason: 'workspace-config-changed' };
  }
  if (otherFiles.length > 0) {
    return { eligible: false, reason: 'non-manifest-files-changed' };
  }
  if (manifests.length === 0 || hasOtherSettings) {
    return { eligible: false, reason: 'manifest-settings-changed' };
  }
  if (changes.length === 0) {
    return { eligible: false, reason: 'no-direct-manifest-changes' };
  }
  if (changes.some(change => change.kind !== 'Patch' && change.kind !== 'Minor')) {
    return { eligible: false, reason: 'major-or-non-routine-change' };
  }
  return { eligible: true, reason: 'eligible-minor-patch-npm' };
}

export async function analyzeDependencyPr(pr, repository, read) {
  if (pr.user?.login !== 'dependabot[bot]' || pr.head?.repo?.full_name !== repository) return null;
  const prFiles = `https://github.com/${repository}/pull/${pr.number}/files`;
  const fallbackLines = ['#### Dependency review', '', `Dependency details could not be verified. Review [Files changed](${prFiles}) and the Dependabot release notes before merging.`];
  const fallback = { lines: fallbackLines, autoMergeEligible: false, autoMergeReason: 'unverified-diff' };

  try {
    const base = pr.base?.sha;
    const head = pr.head?.sha;
    if (!shaPattern.test(base ?? '') || !shaPattern.test(head ?? '')) return fallback;
    const diff = await read(`compare/${base}...${head}`);
    const mergeBase = diff?.merge_base_commit?.sha;
    if (!shaPattern.test(mergeBase ?? '') || !Array.isArray(diff?.files)) return fallback;

    const files = diff.files.map(file => file.filename);
    const manifests = diff.files.filter(file => manifestPath.test(file.filename) && file.status === 'modified');
    if (manifests.length > 16) return fallback;
    const comparisons = await Promise.all(manifests.map(async ({filename}) => {
      const [before, after] = await Promise.all([readManifest(read, filename, mergeBase), readManifest(read, filename, head)]);
      return manifestChanges(filename, before, after);
    }));
    const changes = comparisons.flatMap(comparison => comparison.changes);
    const hasOtherSettings = comparisons.some(comparison => comparison.otherSettings.length > 0);
    const areas = new Set(changes.map(change => affectedArea(change.name)).filter(Boolean));
    const workflows = files.filter(path => workflowPath.test(path));
    if (workflows.length) areas.add('GitHub Actions runners, permissions and release checks');
    if (hasOtherSettings) areas.add('Other package manifest settings');
    const comparedPaths = new Set(manifests.map(file => file.filename));
    const otherFiles = files.filter(path => !comparedPaths.has(path) && !packageLockFiles.has(path) && !workflowPath.test(path));
    if (otherFiles.length) areas.add('Files outside package manifests, locks and Actions');
    if (files.includes('pnpm-workspace.yaml')) areas.add('Workspace configuration and dependency policy');

    const autoMerge = evaluateAutoMerge({
      baseRef: pr.base?.ref,
      files,
      manifests,
      changes,
      workflows,
      otherFiles,
      hasOtherSettings,
    });

    const unknownDiff = files.length === 0 || files.length >= 300 || changes.length === 0;
    const extended = unknownDiff || areas.size > 0 || changes.some(change => !['Patch', 'Minor'].includes(change.kind));
    const lines = ['#### Dependency review', '',
      `- **Review level** ${extended ? 'Extended review' : 'Routine dependency review'}`,
      autoMerge.eligible
        ? '- **Auto-merge** Eligible (routine minor/patch npm update; squash-merges automatically after `PR Gate` passes).'
        : `- **Auto-merge** Disabled — manual owner review required (${code(autoMerge.reason)}).`,
      `- **Changes** [Files changed](${prFiles}) · review Dependabot release notes. Passing CI covers the checks above.`,
    ];
    if (areas.size) lines.push(`- **Check** ${[...areas].join('; ')}`);
    if (workflows.length) lines.push(`- **Actions files** ${workflows.slice(0, 8).map(code).join(', ')}${workflows.length > 8 ? ', and more' : ''}.`);
    if (files.includes('pnpm-lock.yaml')) lines.push('- `pnpm-lock.yaml` changed. Check the resolved versions in the diff.');
    if (files.length >= 300) lines.push('- GitHub may have truncated the changed file list. Review the full diff.');
    if (changes.length) {
      lines.push('', '| Package | Manifest | Declared before | Declared after | Change |', '| :--- | :--- | :--- | :--- | :--- |');
      for (const {name, path, section, from, to, kind} of changes.slice(0, 25)) {
        lines.push(`| ${code(name)} | ${code(path)} (${code(section)}) | ${from === undefined ? '—' : code(from)} | ${to === undefined ? '—' : code(to)} | ${kind} |`);
      }
      if (changes.length > 25) lines.push(`\nShowing 25 of ${changes.length} manifest changes.`);
    } else {
      lines.push('- No direct package version changes were verified. Review the lockfile or Actions revisions in the diff.');
    }
    if (otherFiles.length) lines.push('', `Other files to review: ${otherFiles.slice(0, 8).map(code).join(', ')}${otherFiles.length > 8 ? ', and more' : ''}.`);
    return {
      lines,
      autoMergeEligible: autoMerge.eligible,
      autoMergeReason: autoMerge.reason,
    };
  } catch {
    return fallback;
  }
}

export async function dependencyPrReview(pr, repository, read) {
  const analysis = await analyzeDependencyPr(pr, repository, read);
  return analysis ? analysis.lines : null;
}
