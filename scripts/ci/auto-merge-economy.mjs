#!/usr/bin/env node
/**
 * Merge an automation PR when it contains only market-snapshot updates.
 *
 * Triggered after a successful CI run. The workflow runs this trusted copy
 * from develop; it never checks out or executes PR code. Anything other than
 * economy snapshots (plus the compiled PoE 1 presets they feed) stays a manual
 * review PR.
 */
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const AUTOMATION_BRANCH = /^automation\/refresh-(?:economy|upstream-.+)$/;
const ECONOMY_PATHS = new Set([
  'src/generated/poe1/economy.json',
  'src/generated/poe1/presets.json',
  'src/generated/poe2/economy.json',
]);
const ECONOMY_SNAPSHOTS = new Set([
  'src/generated/poe1/economy.json',
  'src/generated/poe2/economy.json',
]);

export function isEconomyAutomationBranch(branch) {
  return typeof branch === 'string' && AUTOMATION_BRANCH.test(branch);
}

/** True only for a non-empty market snapshot change set. */
export function isEconomyOnlyPathSet(paths) {
  if (!Array.isArray(paths) || paths.length === 0) return false;
  const unique = new Set(paths);
  return [...unique].every((path) => ECONOMY_PATHS.has(path)) &&
    [...unique].some((path) => ECONOMY_SNAPSHOTS.has(path));
}

export function isBotAuthor(author) {
  const login = author?.login;
  return typeof login === 'string' &&
    (login === 'github-actions' ||
      login.endsWith('[bot]') ||
      login.startsWith('app/'));
}

export function selectMatchingPr(prs, headBranch, headSha) {
  if (!Array.isArray(prs) || !isEconomyAutomationBranch(headBranch)) return null;
  const matches = prs.filter(
    (pr) =>
      pr &&
      pr.headRefOid === headSha &&
      pr.isCrossRepository === false &&
      isBotAuthor(pr.author),
  );
  return matches.length === 1 ? matches[0] : null;
}

function command(name, args, { allowFailure = false } = {}) {
  const result = spawnSync(name, args, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  if (result.error) throw result.error;
  if (!allowFailure && result.status !== 0) {
    throw new Error(
      `${name} ${args.join(' ')} failed: ${(result.stderr || result.stdout || '').slice(-2000)}`,
    );
  }
  return result.stdout.trim();
}

function ghJson(args) {
  return JSON.parse(command('gh', args));
}

export function main(env = process.env) {
  const branch = env.HEAD_BRANCH;
  const headSha = env.HEAD_SHA;
  const repository = env.GITHUB_REPOSITORY;
  if (!repository) throw new Error('GITHUB_REPOSITORY is required');
  if (!isEconomyAutomationBranch(branch)) {
    console.log(`Skipping non-economy automation branch ${JSON.stringify(branch)}.`);
    return { merged: false, reason: 'branch' };
  }
  const prs = ghJson([
    'pr', 'list',
    '--repo', repository,
    '--base', 'develop',
    '--state', 'open',
    '--head', branch,
    '--json', 'number,headRefOid,isCrossRepository,author,url',
  ]);
  const pr = selectMatchingPr(prs, branch, headSha);
  if (!pr) {
    console.log('No single matching bot PR at the validated commit; skipping.');
    return { merged: false, reason: 'pr' };
  }
  const files = command('gh', [
    'api',
    '--paginate',
    `repos/${repository}/pulls/${pr.number}/files?per_page=100`,
    '--jq', '.[].filename',
  ]).split('\n').map((line) => line.trim()).filter(Boolean);
  if (!isEconomyOnlyPathSet(files)) {
    console.log(`PR #${pr.number} includes non-economy paths; leaving for manual review.`);
    return { merged: false, reason: 'paths', pr: pr.number };
  }
  command('gh', [
    'pr', 'merge', String(pr.number),
    '--repo', repository,
    '--merge',
    '--match-head-commit', headSha,
    '--delete-branch',
  ]);
  console.log(`Auto-merged economy-only PR #${pr.number}: ${pr.url}`);
  return { merged: true, pr: pr.number, url: pr.url };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
