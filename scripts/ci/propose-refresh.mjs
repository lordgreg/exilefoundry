#!/usr/bin/env node
/**
 * Propose a generated-data refresh on a bot-owned rolling branch.
 *
 * The producer workflows (`refresh-economy.yml`, `refresh-feedback.yml`) run the
 * refresh scripts, validate the result, and hand the changed generated paths to
 * this helper. The helper keeps one branch per category, merges the latest
 * `develop` into it, and pushes only when the freshly produced output differs.
 *
 * GitHub App-authenticated publication triggers normal pull-request CI.
 * The compatibility path using GITHUB_TOKEN explicitly dispatches CI.
 *
 * Usage:
 *   node scripts/ci/propose-refresh.mjs \
 *     --category economy \
 *     --branch automation/refresh-economy \
 *     --title "chore(economy): refresh tiers" \
 *     --paths src/generated/poe1/economy.json,src/generated/poe1/presets.json \
 *     --body-file /tmp/body.md
 *
 * Environment: GH_TOKEN, GITHUB_REPOSITORY (owner/repo).
 */
import { spawnSync } from 'node:child_process';
import { copyFile, cp, mkdir, mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

// This flag is set only by publisher workflows after minting the App token.
export function shouldDispatchCI(mode = process.env.AUTOMATION_CI_TRIGGER) {
  if (!mode || mode === 'workflow_dispatch') return true;
  if (mode === 'pull_request') return false;
  throw new Error(`Invalid automation CI trigger: ${mode}`);
}

export const BOT_EMAIL = '41898282+github-actions[bot]@users.noreply.github.com';
export const AUTOMATION_BRANCH_PREFIX = 'automation/refresh-';
export const BASE_BRANCH = 'develop';
export const CI_WORKFLOW = 'ci.yml';

const COMMIT_FIELD_SEPARATOR = '\u001f';
const CATEGORY_PATTERN = /^[a-z0-9][a-z0-9-]*$/;

/** Normalize a repository-relative path and reject absolute or escaping paths. */
export function normalizeRepoPath(value) {
  if (typeof value !== 'string') {
    throw new TypeError('Repository path must be a string.');
  }
  const normalized = value
    .trim()
    .replaceAll('\\', '/')
    .replace(/^(?:\.\/)+/, '')
    .replace(/\/{2,}/g, '/')
    .replace(/\/+$/, '');
  if (!normalized) {
    throw new Error(`Repository path is empty: ${JSON.stringify(value)}`);
  }
  if (normalized.startsWith('/') || /^[a-zA-Z]:/.test(normalized)) {
    throw new Error(`Repository path must be relative: ${value}`);
  }
  const segments = normalized.split('/').filter((segment) => segment !== '.');
  if (segments.length === 0) {
    throw new Error(`Repository path is empty: ${JSON.stringify(value)}`);
  }
  if (segments.some((segment) => segment === '' || segment === '..')) {
    throw new Error(`Unsafe repository path: ${value}`);
  }
  return segments.join('/');
}

/** Split and normalize the comma-separated `--paths` value. */
export function parseAllowlist(value) {
  if (typeof value !== 'string') {
    throw new TypeError('--paths must be a comma-separated string.');
  }
  const paths = value
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map(normalizeRepoPath);
  return [...new Set(paths)];
}

/**
 * A changed path is allowed when it equals an allowlisted path or sits inside
 * an allowlisted directory. Prefix entries are treated as directories because
 * the producer list contains both files and generated directories.
 */
export function isAllowedPath(changedPath, allowlist) {
  const normalized = normalizeRepoPath(changedPath);
  return allowlist.some(
    (allowed) => normalized === allowed || normalized.startsWith(`${allowed}/`),
  );
}

/** Return the changed paths that the allowlist does not cover. */
export function unexpectedPaths(changedPaths, allowlist) {
  return changedPaths
    .map(normalizeRepoPath)
    .filter((changedPath) => !isAllowedPath(changedPath, allowlist));
}

/** Refresh branches are bot-owned; anything else must not be rewritten. */
export function isAutomationBranch(branch) {
  return typeof branch === 'string' &&
    branch.startsWith(AUTOMATION_BRANCH_PREFIX) &&
    branch.length > AUTOMATION_BRANCH_PREFIX.length;
}

/** Deterministic fallback used when no explicit title is supplied. */
export function deterministicTitle(category) {
  if (typeof category !== 'string' || !CATEGORY_PATTERN.test(category)) {
    throw new Error(`Invalid category: ${JSON.stringify(category)}`);
  }
  return `chore(${category}): refresh generated data`;
}

/** Parse `git log --format=%H%x1f%ae%x1f%ce` output. */
export function parseCommitLines(output) {
  if (typeof output !== 'string') {
    throw new TypeError('Commit log output must be a string.');
  }
  return output
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [hash, authorEmail, committerEmail] = line.split(COMMIT_FIELD_SEPARATOR);
      return {
        hash: hash ?? '',
        authorEmail: authorEmail ?? '',
        committerEmail: committerEmail ?? '',
      };
    });
}

/** A commit is bot-authored only when both identities are the Actions bot. */
export function isBotCommit(commit, botEmail = BOT_EMAIL) {
  return commit.authorEmail === botEmail && commit.committerEmail === botEmail;
}

/** Return every commit that is not fully bot-authored. */
export function findNonBotCommits(commits, botEmail = BOT_EMAIL) {
  return commits.filter((commit) => !isBotCommit(commit, botEmail));
}

function requireOption(options, name) {
  const value = options[name];
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`Missing required option --${name}.`);
  }
  return value.trim();
}

function parseArgs(args) {
  const options = {};
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (!arg.startsWith('--')) {
      throw new Error(`Unexpected argument: ${arg}`);
    }
    const name = arg.slice(2);
    const value = args[index + 1];
    if (name === '' || value === undefined || value.startsWith('--')) {
      throw new Error(`Option --${name} requires a value.`);
    }
    options[name] = value;
    index += 1;
  }
  return options;
}

function run(command, args, { allowFailure = false } = {}) {
  const result = spawnSync(command, args, { encoding: 'utf8' });
  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0 && !allowFailure) {
    const detail = (result.stderr || result.stdout || '').trim();
    throw new Error(`${command} ${args.join(' ')} failed${detail ? `: ${detail}` : ''}`);
  }
  return result;
}

function text(result) {
  return (result.stdout ?? '').trim();
}

function splitLines(value) {
  return value.split('\n').map((line) => line.trim()).filter(Boolean);
}

async function copyPath(source, target) {
  const info = await stat(source);
  if (info.isDirectory()) {
    await cp(source, target, { recursive: true, force: true });
  } else {
    await mkdir(dirname(target), { recursive: true });
    await copyFile(source, target);
  }
}

/** Copy each existing allowlisted path into the temp directory before checkout. */
async function copyPaths(repoRoot, paths, tempRoot) {
  const copied = [];
  for (const relative of paths) {
    const source = join(repoRoot, relative);
    let info;
    try {
      info = await stat(source);
    } catch {
      console.warn(`propose-refresh: skipping missing generated path ${relative}`);
      continue;
    }
    const target = join(tempRoot, relative);
    if (info.isDirectory()) {
      await mkdir(target, { recursive: true });
    } else {
      await mkdir(dirname(target), { recursive: true });
    }
    await copyPath(source, target);
    copied.push(relative);
  }
  return copied;
}

async function restorePaths(tempRoot, repoRoot, paths) {
  for (const relative of paths) {
    const source = join(tempRoot, relative);
    const target = join(repoRoot, relative);
    const info = await stat(source);
    if (info.isDirectory()) {
      await rm(target, { recursive: true, force: true });
    }
    await copyPath(source, target);
  }
}

function coversPath(copied, path) {
  return copied.some((entry) => path === entry || path.startsWith(`${entry}/`));
}

/**
 * Keep only copied paths whose working-tree content differs from the base.
 * A missing producer leaves the base content in the checkout; restoring that
 * over the rolling branch would revert a pending change from an earlier run.
 */
function freshPaths(paths, base) {
  const tracked = splitLines(
    text(run('git', ['diff', '--name-only', base, '--', ...paths], { allowFailure: true })),
  );
  const untracked = splitLines(
    text(run('git', ['ls-files', '--others', '--exclude-standard', '--', ...paths])),
  );
  const changed = [...new Set([...tracked, ...untracked].map(normalizeRepoPath))];
  return paths.filter((path) => changed.some((entry) => coversPath([path], entry)));
}

function worktreeChanges() {
  const tracked = splitLines(text(run('git', ['diff', '--name-only', 'HEAD'], {
    allowFailure: true,
  })));
  const untracked = splitLines(text(run('git', ['ls-files', '--others', '--exclude-standard'])));
  return [...new Set([...tracked, ...untracked].map(normalizeRepoPath))];
}

function assertCleanWorktree(allowlist) {
  const changes = worktreeChanges();
  const unexpected = unexpectedPaths(changes, allowlist);
  if (unexpected.length > 0) {
    throw new Error(
      'The working tree contains changes outside the refresh allowlist; ' +
        `refusing to switch branches: ${unexpected.join(', ')}`,
    );
  }
}

function remoteBranchExists(branch) {
  const result = run(
    'git',
    ['ls-remote', '--exit-code', '--heads', 'origin', `refs/heads/${branch}`],
    { allowFailure: true },
  );
  if (result.status === 0) {
    return true;
  }
  if (result.status === 2) {
    return false;
  }
  const detail = (result.stderr || result.stdout || '').trim();
  throw new Error(`Unable to check remote branch ${branch}${detail ? `: ${detail}` : ''}`);
}

function verifyBranchHistory(branch, allowlist) {
  const commits = parseCommitLines(
    text(run('git', ['log', `--format=%H${COMMIT_FIELD_SEPARATOR}%ae${COMMIT_FIELD_SEPARATOR}%ce`,
      `origin/${BASE_BRANCH}..origin/${branch}`])),
  );
  const foreign = findNonBotCommits(commits);
  if (foreign.length > 0) {
    const hashes = foreign.map((commit) => commit.hash.slice(0, 12)).join(', ');
    throw new Error(
      `Remote branch ${branch} contains ${foreign.length} commit(s) not authored and ` +
        `committed by the Actions bot (${hashes}). Refusing to overwrite human work.`,
    );
  }

  const mergeBase = text(run('git', ['merge-base', `origin/${BASE_BRANCH}`, `origin/${branch}`]));
  const changed = splitLines(
    text(run('git', ['diff', '--name-only', `${mergeBase}..origin/${branch}`])),
  ).map(normalizeRepoPath);
  const unexpected = unexpectedPaths(changed, allowlist);
  if (unexpected.length > 0) {
    throw new Error(
      `Remote branch ${branch} changes paths outside the refresh allowlist: ` +
        unexpected.join(', '),
    );
  }
}

function mergeDevelop(branch, allowlist, copied) {
  const merge = run('git', ['merge', '--no-edit', `origin/${BASE_BRANCH}`], { allowFailure: true });
  if (merge.status === 0) {
    return;
  }
  const conflicts = splitLines(
    text(run('git', ['diff', '--name-only', '--diff-filter=U'], { allowFailure: true })),
  ).map(normalizeRepoPath);
  const resolvable = conflicts.length > 0 &&
    conflicts.every((path) => isAllowedPath(path, allowlist) && coversPath(copied, path));
  if (!resolvable) {
    run('git', ['merge', '--abort'], { allowFailure: true });
    throw new Error(
      `Merging origin/${BASE_BRANCH} into ${branch} conflicted outside the freshly ` +
        `generated paths${conflicts.length > 0 ? `: ${conflicts.join(', ')}` : ''}. ` +
        'Refusing to push.',
    );
  }
  return { conflicts };
}

async function resolveMergeConflicts({ conflicts, copied, tempRoot, repoRoot }) {
  await restorePaths(tempRoot, repoRoot, copied);
  // Leave the merge in progress: the final commit records both the merge and
  // the freshly copied automation output in one step.
  run('git', ['add', '--', ...conflicts]);
}

function findOrCreatePullRequest({ branch, title, bodyFile }) {
  const listed = text(run('gh', ['pr', 'list', '--head', branch, '--base', BASE_BRANCH,
    '--state', 'open', '--json', 'number']));
  const open = listed ? JSON.parse(listed) : [];
  if (open.length > 0) {
    const number = String(open[0].number);
    run('gh', ['pr', 'edit', number, '--title', title, '--body-file', bodyFile]);
    console.log(`propose-refresh: updated open pull request #${number} for ${branch}.`);
    return;
  }
  run('gh', [
    'pr', 'create',
    '--base', BASE_BRANCH,
    '--head', branch,
    '--title', title,
    '--body-file', bodyFile,
  ]);
}

async function propose(options) {
  const category = requireOption(options, 'category');
  if (!CATEGORY_PATTERN.test(category)) {
    throw new Error(`Invalid --category: ${JSON.stringify(category)}`);
  }
  const branch = requireOption(options, 'branch');
  if (!isAutomationBranch(branch)) {
    throw new Error(
      `Refusing to refresh branch ${JSON.stringify(branch)}; expected a branch starting ` +
        `with ${JSON.stringify(AUTOMATION_BRANCH_PREFIX)}.`,
    );
  }
  const allowlist = parseAllowlist(requireOption(options, 'paths'));
  if (allowlist.length === 0) {
    throw new Error('--paths must list at least one repository path.');
  }
  const bodyFile = resolve(requireOption(options, 'body-file'));
  // Read the body up front so a missing file fails before any branch work.
  await readFile(bodyFile, 'utf8');
  const title = (options.title ?? '').trim() || deterministicTitle(category);

  const repoRoot = text(run('git', ['rev-parse', '--show-toplevel']));
  process.chdir(repoRoot);
  assertCleanWorktree(allowlist);

  const tempRoot = await mkdtemp(join(tmpdir(), 'propose-refresh-'));
  try {
    const copied = await copyPaths(repoRoot, allowlist, join(tempRoot, 'files'));
    if (copied.length === 0) {
      console.log('propose-refresh: no generated paths exist; nothing to propose.');
      return;
    }

    run('git', ['config', 'user.name', 'github-actions[bot]']);
    run('git', ['config', 'user.email', BOT_EMAIL]);

    run('git', ['fetch', 'origin', BASE_BRANCH]);
    const publish = freshPaths(copied, `origin/${BASE_BRANCH}`);
    if (publish.length === 0) {
      console.log(
        'propose-refresh: no generated output differs from ' +
          `${BASE_BRANCH}; no commit, push, or pull request was created.`,
      );
      return;
    }
    const exists = remoteBranchExists(branch);
    if (exists) {
      run('git', ['fetch', 'origin', branch]);
      verifyBranchHistory(branch, allowlist);
      run('git', ['checkout', '-f', '-B', branch, `origin/${branch}`]);
      const conflict = mergeDevelop(branch, allowlist, publish);
      if (conflict) {
        await resolveMergeConflicts({
          conflicts: conflict.conflicts,
          copied: publish,
          tempRoot: join(tempRoot, 'files'),
          repoRoot,
        });
      }
    } else {
      run('git', ['checkout', '-f', '-B', branch, `origin/${BASE_BRANCH}`]);
    }

    await restorePaths(join(tempRoot, 'files'), repoRoot, publish);
    run('git', ['add', '--', ...publish]);

    const staged = run('git', ['diff', '--cached', '--quiet'], { allowFailure: true });
    if (staged.status === 0) {
      console.log(
        'propose-refresh: generated output matches the target branch; ' +
          'no commit, push, or pull request was created.',
      );
      return;
    }

    const stagedPaths = splitLines(text(run('git', ['diff', '--cached', '--name-only'])))
      .map(normalizeRepoPath);
    const unexpected = unexpectedPaths(stagedPaths, allowlist);
    if (unexpected.length > 0) {
      throw new Error(`Staged paths fall outside the refresh allowlist: ${unexpected.join(', ')}`);
    }

    run('git', ['commit', '-m', title]);
    // Normal fast-forward push only: a diverged branch fails instead of rewriting history.
    run('git', ['push', 'origin', `HEAD:refs/heads/${branch}`]);
    console.log(`propose-refresh: pushed ${branch}.`);

    findOrCreatePullRequest({ branch, title, bodyFile });

    if (shouldDispatchCI()) {
      run('gh', ['workflow', 'run', CI_WORKFLOW, '--ref', branch]);
      console.log(`propose-refresh: dispatched ${CI_WORKFLOW} on ${branch}.`);
    } else {
      console.log('propose-refresh: GitHub App publication triggers pull-request CI automatically.');
    }
  } finally {
    await rm(tempRoot, { recursive: true, force: true });
  }
}

const entry = process.argv[1];
if (entry && pathToFileURL(entry).href === import.meta.url) {
  propose(parseArgs(process.argv.slice(2))).catch((error) => {
    console.error(`propose-refresh: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  });
}
