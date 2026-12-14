#!/usr/bin/env node
/** Transactional upstream refresh in a disposable Actions checkout. */
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { BOT_EMAIL, findNonBotCommits, parseCommitLines, shouldDispatchCI, unexpectedPaths } from './propose-refresh.mjs';
import { sources } from './upstream-sources.mjs';

const base = 'develop';
const legacyBranch = 'automation/refresh-economy'; // Preserve existing rolling PR.
const branchPrefix = 'automation/refresh-upstream-';
const title = 'chore(data): synchronize upstream sources';
const git = (...args) => command('git', args);
function command(name, args, allowed = [0]) {
  const result = spawnSync(name, args, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
  if (result.error) throw result.error;
  if (!allowed.includes(result.status)) throw new Error(`${name} ${args.join(' ')} failed: ${(result.stderr || result.stdout || '').slice(-4000)}`);
  return result.stdout.trim();
}
const statePath = () => join(process.env.RUNNER_TEMP, 'upstream-state.json');
const bodyPath = () => join(process.env.RUNNER_TEMP, 'upstream-body.md');
const readState = () => JSON.parse(readFileSync(statePath(), 'utf8'));
const saveState = state => writeFileSync(statePath(), JSON.stringify(state));
const remoteHead = ref => command('git', ['ls-remote', '--heads', 'origin', 'refs/heads/' + ref]).split(/\s+/)[0] || null;
const prs = ref => JSON.parse(command('gh', ['pr', 'list', '--head', ref, '--base', base, '--state', 'open', '--json', 'number,headRefOid']));
const rollingPrs = () => JSON.parse(command('gh', ['pr', 'list', '--base', base, '--state', 'open', '--limit', '1000',
  '--json', 'number,headRefName,headRefOid,isCrossRepository'])).filter(pr =>
    !pr.isCrossRepository && (pr.headRefName === legacyBranch || pr.headRefName.startsWith(branchPrefix)));
const stagedPaths = () => git('diff', '--cached', '--name-only', '--no-renames', '-z').split('\0').filter(Boolean);
const allPaths = () => [...new Set(sources.flatMap(source => [...source.paths, ...(source.dirs || [])]))];
function clean() {
  if (git('status', '--porcelain', '--untracked-files=all')) throw new Error('Refresh checkout is not clean.');
}
function checkHistory(baseSha, head) {
  const foreign = findNonBotCommits(parseCommitLines(git('log', '--format=%H%x1f%ae%x1f%ce', `${baseSha}..${head}`)));
  if (foreign.length) throw new Error('Rolling branch contains non-bot commits; refusing to modify human work.');
  const mergeBase = git('merge-base', baseSha, head);
  const paths = git('diff', '--name-only', '--no-renames', '-z', mergeBase, head).split('\0').filter(Boolean);
  const unexpected = unexpectedPaths(paths, allPaths());
  if (unexpected.length) throw new Error('Rolling branch contains unexpected paths: ' + unexpected.join(', '));
}
function prepare() {
  clean();
  git('config', 'user.name', 'github-actions[bot]');
  git('config', 'user.email', BOT_EMAIL);
  git('fetch', '--no-tags', 'origin', base);
  const baseSha = git('rev-parse', 'FETCH_HEAD');
  if (baseSha !== git('rev-parse', 'HEAD')) throw new Error('develop advanced since checkout; retry on latest develop.');
  const legacy = prs('automation/refresh-assets');
  if (legacy.length) throw new Error('Close or merge the legacy asset refresh PR before consolidating (no automatic closure).');
  const open = rollingPrs();
  if (open.length > 1) throw new Error('Multiple rolling PRs; resolve duplicates manually.');
  // If a previous bot PR was closed or squash-merged without deleting its
  // branch, start a new branch instead of rewriting or resurrecting it.
  let branch = open[0]?.headRefName ?? legacyBranch;
  let remote = remoteHead(branch);
  if (!open.length && remote) {
    branch = branchPrefix + (process.env.GITHUB_RUN_ID || Date.now()) + '-' + (process.env.GITHUB_RUN_ATTEMPT || '1');
    remote = remoteHead(branch);
    if (remote) throw new Error('New rolling branch name already exists.');
  }
  if (open.length && remote !== open[0].headRefOid) throw new Error('Rolling branch changed during preparation.');
  if (remote) {
    git('fetch', '--no-tags', 'origin', branch);
    if (git('rev-parse', 'FETCH_HEAD') !== remote) throw new Error('Rolling branch advanced during preparation.');
    checkHistory(baseSha, remote);
    git('checkout', '--detach', remote);
    try { git('merge', '--no-edit', baseSha); }
    catch (error) { command('git', ['merge', '--abort'], [0, 128]); throw error; }
  }
  saveState({ baseSha, branch, remote, pr: open[0]?.number ?? null, prepared: git('rev-parse', 'HEAD') });
  clean();
}

export function assertSourcePaths(source, paths) {
  const allowed = new Set(source.paths);
  const unexpected = paths.filter(path => !allowed.has(path) && !(source.dirs || []).some(dir => path.startsWith(dir + '/')));
  if (unexpected.length) throw new Error('Changes outside source allowlist: ' + unexpected.join(', '));
}

export async function runSource(source) {
  clean();
  const start = git('rev-parse', 'HEAD');
  try {
    const report = await source.run();
    git('add', '-A');
    const paths = stagedPaths();
    assertSourcePaths(source, paths);
    if (paths.length) {
      git('commit', '-m', `chore(${source.id}): synchronize upstream data`);
      return { ...report, id: source.id, commit: git('rev-parse', '--short', 'HEAD'), paths: paths.length };
    }
    return { ...report, id: source.id, paths: 0 };
  } catch (error) {
    // All tracked/untracked edits belong to this transaction; ignored caches
    // are intentionally preserved for retries. Never run on a dirty checkout.
    git('reset', '--hard', start);
    git('clean', '-fd');
    console.error(`${source.id}: ${error.message}`);
    return { id: source.id, status: 'failed (rolled back)', detail: String(error.message).slice(0, 800), paths: 0 };
  }
}

const cell = value => String(value ?? '—').replace(/[\r\n]+/g, ' ').replaceAll('|', '\\|').replaceAll('<', '&lt;');
export function reportBody(reports, commits) {
  return [
    'Automated upstream synchronization for PoE1 and PoE2. Review generated data before merging; no auto-merge.',
    '',
    '| Source | Previous | Detected / proposed | Status | Changes / notes |',
    '|---|---|---|---|---|',
    ...reports.map(r => `| ${cell(r.id)} | ${cell(r.before)} | ${cell(r.after)} | ${cell(r.status || (r.commit ? 'updated' : 'unchanged'))} | ${cell([r.commit, r.paths ? `${r.paths} files` : '', r.detail].filter(Boolean).join('; '))} |`),
    '',
    'Pending commits (including earlier runs):', '', ...commits.map(c => '- ' + cell(c)),
    '',
    'Validation: source changes are isolated, path-checked and committed independently. Failed source transactions are rolled back. Publication requires successful full build/tests and pinned PoB1/PoB2 export checks on the combined result.',
    'Authored guides, manually reviewed approvals and game configurations are not rewritten. Review-required source movements are reported without changing their approved pins.',
    'CI runs automatically with the GitHub App; otherwise it is dispatched explicitly on the rolling branch after publication.',
  ].join('\n') + '\n';
}
async function generate() {
  clean();
  const state = readState();
  if (git('rev-parse', 'HEAD') !== state.prepared) throw new Error('Prepared checkout changed.');
  const reports = [];
  for (const source of sources) reports.push(await runSource(source));
  const head = git('rev-parse', 'HEAD');
  const commits = git('log', '--no-merges', '--format=%h %s', `${state.baseSha}..${head}`).split('\n').filter(Boolean);
  const changed = Boolean(git('diff', '--name-only', state.baseSha, head));
  const body = reportBody(reports, commits);
  writeFileSync(bodyPath(), body);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, body);
  saveState({ ...state, head, changed });
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `changed=${changed}\n`);
  clean();
  // No PR on an entirely empty run. A pending PR is revalidated and its
  // report updated even when no new upstream source changed.
}
function publish() {
  const state = readState();
  const { branch } = state;
  if (branch !== legacyBranch && !branch.startsWith(branchPrefix)) throw new Error('Unexpected rolling branch.');
  clean();
  if (!state.changed) return;
  if (git('rev-parse', 'HEAD') !== state.head) throw new Error('Validated head mismatch.');
  if (remoteHead(base) !== state.baseSha || remoteHead(branch) !== state.remote) throw new Error('Remote advanced; retry instead of publishing stale data.');
  const open = rollingPrs();
  if ((open[0]?.number ?? null) !== state.pr || open.length > 1) throw new Error('Rolling PR changed since preparation.');
  checkHistory(state.baseSha, state.head);
  if (git('merge-base', state.baseSha, state.head) !== state.baseSha) throw new Error('Validated commits are not based on prepared develop.');
  if (state.remote && git('merge-base', state.remote, state.head) !== state.remote) throw new Error('Refusing non-fast-forward push.');
  if (state.head !== state.remote) git('push', 'origin', `HEAD:refs/heads/${branch}`);
  if (state.pr) command('gh', ['pr', 'edit', String(state.pr), '--title', title, '--body-file', bodyPath()]);
  else command('gh', ['pr', 'create', '--base', base, '--head', branch, '--title', title, '--body-file', bodyPath()]);
  if (shouldDispatchCI()) command('gh', ['workflow', 'run', 'ci.yml', '--ref', branch]);
  else console.log('GitHub App publication triggers pull-request CI automatically.');
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    if (!process.env.RUNNER_TEMP) throw new Error('RUNNER_TEMP is required (disposable checkout).');
    switch (process.argv[2]) {
      case '--prepare': prepare(); break;
      case '--generate': await generate(); break;
      case '--publish': publish(); break;
      default: throw new Error('Expected --prepare, --generate or --publish');
    }
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
