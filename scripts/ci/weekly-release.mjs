#!/usr/bin/env node
/**
 * Weekly release automation.
 *
 * Runs only when develop differs from the latest released tag on master.
 * Bumps the version (minor for feat commits, patch otherwise), writes a
 * generated CHANGELOG section, merges a release PR into develop, promotes
 * develop to master after CI, and pushes the v* tag with the GitHub App token
 * so release.yml can deploy production and create the GitHub Release.
 */
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const RELEASE_SUBJECT = /^chore\(release\): /;
const DATA_SUBJECT = /^chore\((?:market|repoe|pob|ggg|feedback|economy)[^)]*\): /;
const CONVENTIONAL = /^([a-z]+)(?:\(([^)]+)\))?(!)?:\s+(.+)$/i;
const TAG_PATTERN = /^v(\d+)\.(\d+)\.(\d+)$/;

export function parseVersionTag(tag) {
  const match = TAG_PATTERN.exec(String(tag));
  if (!match) return null;
  return { major: Number(match[1]), minor: Number(match[2]), patch: Number(match[3]) };
}

export function latestVersionTag(tags) {
  const parsed = tags
    .map((tag) => ({ tag, version: parseVersionTag(tag) }))
    .filter((entry) => entry.version);
  if (parsed.length === 0) throw new Error('No v* release tags found on master.');
  parsed.sort((left, right) =>
    left.version.major - right.version.major ||
    left.version.minor - right.version.minor ||
    left.version.patch - right.version.patch);
  return parsed.at(-1).tag;
}

export function nextReleaseVersion(latestTag, subjects) {
  const version = parseVersionTag(latestTag);
  if (!version) throw new Error(`Invalid latest release tag: ${latestTag}`);
  const conventional = subjects
    .filter((subject) => !RELEASE_SUBJECT.test(subject) && !DATA_SUBJECT.test(subject))
    .map((subject) => CONVENTIONAL.exec(subject))
    .filter(Boolean);
  if (conventional.some((match) => match[3])) {
    throw new Error('Breaking-change commit found; run a manual minor/major release.');
  }
  const hasFeature = conventional.some((match) => match[1].toLowerCase() === 'feat');
  return hasFeature
    ? `${version.major}.${version.minor + 1}.0`
    : `${version.major}.${version.minor}.${version.patch + 1}`;
}

export function formatSubject(subject) {
  const match = CONVENTIONAL.exec(subject);
  if (!match) return `**Change:** ${subject}`;
  const [, type, scope, breaking, message] = match;
  const label = scope ?? type;
  return `**${label}:** ${message}${breaking ? ' (breaking)' : ''}`;
}

export function buildReleaseNotes(subjects, { limit = 25 } = {}) {
  const commits = subjects
    .map((subject) => subject.trim())
    .filter(Boolean)
    .filter((subject) => !RELEASE_SUBJECT.test(subject));
  const dataCount = commits.filter((subject) => DATA_SUBJECT.test(subject)).length;
  const notes = commits
    .filter((subject) => !DATA_SUBJECT.test(subject))
    .map(formatSubject);
  if (dataCount > 0) {
    notes.push(
      `**Data:** Upstream market, RePoE, PoB and asset snapshots refreshed (${dataCount} update${dataCount === 1 ? '' : 's'}).`,
    );
  }
  if (notes.length === 0) notes.push('**Maintenance:** Weekly release.');
  if (notes.length > limit) {
    const hidden = notes.length - limit;
    notes.length = limit;
    notes.push(`**Maintenance:** ${hidden} additional change${hidden === 1 ? '' : 's'} included.`);
  }
  return notes;
}

export function buildReleaseSection({ version, date, title = 'Weekly release', notes }) {
  if (!version || !date || !notes?.length) throw new Error('Release section needs version, date and notes.');
  return `## ${version} — ${date}\n\n${title}\n\n${notes.map((note) => `- ${note}`).join('\n')}`;
}

export function insertReleaseSection(markdown, section) {
  const index = markdown.indexOf('\n## ');
  if (index === -1) return `${markdown.trimEnd()}\n\n${section}\n`;
  return `${markdown.slice(0, index)}\n${section}\n\n${markdown.slice(index + 1)}`;
}

export function changelogHasVersion(markdown, version) {
  return new RegExp(`^## ${version.replaceAll('.', '\\.')} `, 'm').test(markdown);
}

export function bumpPackageJson(source, version) {
  const next = source.replace(/("version":\s*")[^"]+(")/, `$1${version}$2`);
  if (next === source) throw new Error('package.json has no version line.');
  return next;
}

export function bumpPackageLock(source, version) {
  const lock = JSON.parse(source);
  if (!lock || typeof lock !== 'object' || !lock.packages?.['']) {
    throw new Error('package-lock.json has no root package entry.');
  }
  lock.version = version;
  lock.packages[''].version = version;
  return `${JSON.stringify(lock, null, 2)}\n`;
}

function spawn(name, args, { env = process.env, allowFailure = false } = {}) {
  const result = spawnSync(name, args, {
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
    env,
  });
  if (result.error) throw result.error;
  if (!allowFailure && result.status !== 0) {
    throw new Error(
      `${name} ${args.join(' ')} failed: ${(result.stderr || result.stdout || '').slice(-4000)}`,
    );
  }
  return result;
}

const git = (...args) => spawn('git', args).stdout.trim();
const gh = (...args) => spawn('gh', args).stdout.trim();
const ghJson = (...args) => JSON.parse(gh(...args));

function isAncestor(ancestor, descendant) {
  const result = spawn('git', ['merge-base', '--is-ancestor', ancestor, descendant], { allowFailure: true });
  if (result.status === 0) return true;
  if (result.status === 1) return false;
  throw new Error(`Unable to check whether ${ancestor} is an ancestor of ${descendant}.`);
}

function sleep(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function waitForRequiredChecks(prNumber, repository, checkToken, {
  timeoutMs = 30 * 60 * 1000,
  intervalMs = 15_000,
} = {}) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const result = spawn('gh', [
      'pr', 'checks', String(prNumber),
      '--repo', repository,
      '--required',
      '--json', 'name,state,bucket',
    ], { env: { ...process.env, GH_TOKEN: checkToken }, allowFailure: true });
    const raw = result.stdout.trim();
    let checks = [];
    if (raw) {
      try { checks = JSON.parse(raw); } catch { checks = []; }
    }
    if (Array.isArray(checks) && checks.length > 0) {
      const failed = checks.filter((check) =>
        check.bucket === 'fail' || check.bucket === 'cancel');
      if (failed.length > 0) {
        throw new Error(
          `Required check failed on PR #${prNumber}: ${failed.map((check) => check.name).join(', ')}`,
        );
      }
      if (checks.every((check) => check.bucket === 'pass')) return;
    }
    if (Date.now() >= deadline) {
      throw new Error(`Timed out waiting for required checks on PR #${prNumber}.`);
    }
    sleep(intervalMs);
  }
}

function createPr(repository, base, head, title, body) {
  const url = gh(
    'pr', 'create',
    '--repo', repository,
    '--base', base,
    '--head', head,
    '--title', title,
    '--body', body,
  );
  const match = /\/pull\/(\d+)$/.exec(url);
  if (!match) throw new Error(`Unexpected PR URL: ${url}`);
  return { number: Number(match[1]), url };
}

function mergePr(repository, prNumber, headSha) {
  gh(
    'pr', 'merge', String(prNumber),
    '--repo', repository,
    '--merge',
    '--match-head-commit', headSha,
  );
}

function mergeAfterChecks(repository, pr, checkToken) {
  waitForRequiredChecks(pr.number, repository, checkToken);
  const headSha = gh(
    'pr', 'view', String(pr.number),
    '--repo', repository,
    '--json', 'headRefOid',
    '--jq', '.headRefOid',
  );
  mergePr(repository, pr.number, headSha);
  console.log(`Merged PR #${pr.number}: ${pr.url}`);
}

function releaseBody(version, notes) {
  return [
    `Automated weekly release ${version}.`,
    '',
    ...notes.map((note) => `- ${note}`),
  ].join('\n');
}

export function main(env = process.env) {
  const repository = env.GITHUB_REPOSITORY;
  const token = env.GH_TOKEN;
  const checkToken = env.CHECK_TOKEN || token;
  if (!repository) throw new Error('GITHUB_REPOSITORY is required.');
  if (!token) throw new Error('GH_TOKEN is required.');

  spawn('git', ['fetch', '--tags', 'origin', 'develop', 'master']);
  if (git('status', '--porcelain')) throw new Error('Weekly release checkout is not clean.');
  git('checkout', '--detach', 'origin/develop');
  const tags = git('tag', '--list', 'v*', '--merged', 'origin/master').split('\n').filter(Boolean);
  const latestTag = latestVersionTag(tags);
  const latestVersion = latestTag.slice(1);
  const currentVersion = JSON.parse(git('show', 'origin/develop:package.json')).version;
  const parsedCurrent = parseVersionTag(`v${currentVersion}`);
  const parsedLatest = parseVersionTag(latestTag);
  if (!parsedCurrent) throw new Error(`Invalid package.json version on develop: ${currentVersion}`);
  const comparison =
    parsedCurrent.major - parsedLatest.major ||
    parsedCurrent.minor - parsedLatest.minor ||
    parsedCurrent.patch - parsedLatest.patch;
  if (comparison < 0) {
    throw new Error(`develop version ${currentVersion} is older than latest release ${latestVersion}.`);
  }

  let version;
  if (comparison === 0) {
    if (!isAncestor('origin/develop', 'origin/master')) {
      const diff = spawn('git', ['diff', '--quiet', `${latestTag}..origin/develop`], { allowFailure: true });
      if (diff.status === 0) {
        console.log(`No changes since ${latestTag}; skipping weekly release.`);
        return { released: false, version: latestVersion };
      }
      if (diff.status !== 1) throw new Error('Unable to compare develop with the latest release tag.');
    } else {
      console.log(`master already includes develop since ${latestTag}; skipping weekly release.`);
      return { released: false, version: latestVersion };
    }
    const subjects = git('log', '--no-merges', '--format=%s', `${latestTag}..origin/develop`)
      .split('\n').filter(Boolean);
    version = nextReleaseVersion(latestTag, subjects);
    const notes = buildReleaseNotes(subjects);
    const date = env.RELEASE_DATE || new Date().toISOString().slice(0, 10);
    const changelog = readFileSync('CHANGELOG.md', 'utf8');
    if (changelogHasVersion(changelog, version)) {
      throw new Error(`CHANGELOG.md already contains ${version}.`);
    }
    const branch = `chore/release-${version}`;
    git('switch', '-c', branch, 'origin/develop');
    writeFileSync('CHANGELOG.md', insertReleaseSection(
      changelog,
      buildReleaseSection({ version, date, notes }),
    ));
    writeFileSync('package.json', bumpPackageJson(
      readFileSync('package.json', 'utf8'),
      version,
    ));
    writeFileSync('package-lock.json', bumpPackageLock(
      readFileSync('package-lock.json', 'utf8'),
      version,
    ));
    spawn(process.execPath, [resolve('scripts/changelog/build-changelog.mjs')]);
    git('add', 'CHANGELOG.md', 'package.json', 'package-lock.json', 'src/generated/changelog.json');
    git('commit', '-m', `chore(release): ${version}`);
    git('push', 'origin', `HEAD:refs/heads/${branch}`);
    const pr = createPr(
      repository,
      'develop',
      branch,
      `chore(release): ${version}`,
      releaseBody(version, notes),
    );
    mergeAfterChecks(repository, pr, checkToken);
    spawn('gh', [
      'api', '-X', 'DELETE',
      `repos/${repository}/git/refs/heads/${branch}`,
    ], { allowFailure: true });
    spawn('git', ['fetch', '--tags', 'origin', 'develop', 'master']);
  } else {
    version = currentVersion;
    const changelog = readFileSync('CHANGELOG.md', 'utf8');
    if (!changelogHasVersion(changelog, version)) {
      throw new Error(`develop already has version ${version} but CHANGELOG.md has no matching section.`);
    }
    spawn(process.execPath, [resolve('scripts/changelog/build-changelog.mjs'), '--check']);
  }

  if (!isAncestor('origin/develop', 'origin/master')) {
    const pr = createPr(
      repository,
      'master',
      'develop',
      `chore(release): promote ${version} to master`,
      `Promote validated develop history to master for the ${version} release.`,
    );
    mergeAfterChecks(repository, pr, checkToken);
    spawn('git', ['fetch', '--tags', 'origin', 'develop', 'master']);
  }
  if (!isAncestor('origin/develop', 'origin/master')) {
    throw new Error('master does not include the merged develop release commit.');
  }

  const tag = `v${version}`;
  const existing = git('ls-remote', '--tags', 'origin', `refs/tags/${tag}`).trim();
  if (existing) {
    console.log(`Tag ${tag} already exists; nothing further to release.`);
    return { released: false, version };
  }
  const masterVersion = JSON.parse(git('show', 'origin/master:package.json')).version;
  if (masterVersion !== version) {
    throw new Error(`master package.json is ${masterVersion}, expected ${version}.`);
  }
  git('tag', tag, 'origin/master');
  git('push', 'origin', `refs/tags/${tag}`);
  console.log(`Pushed ${tag} at ${git('rev-parse', 'origin/master')}; release.yml is deploying.`);
  return { released: true, version, tag };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
