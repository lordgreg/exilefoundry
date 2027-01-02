#!/usr/bin/env node
/** Transactional upstream refresh in a disposable Actions checkout. */
import { spawnSync, execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, appendFileSync, existsSync } from 'node:fs';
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
const reportsPath = () => join(process.env.RUNNER_TEMP, 'upstream-reports.json');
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
const pathExists = (rev, path) => git('ls-tree', '--name-only', rev, '--', path).length > 0;
function checkHistory(baseSha, head, { allowRetired = false } = {}) {
  const foreign = findNonBotCommits(parseCommitLines(git('log', '--format=%H%x1f%ae%x1f%ce', `${baseSha}..${head}`)));
  if (foreign.length) throw new Error('Rolling branch contains non-bot commits; refusing to modify human work.');
  const mergeBase = git('merge-base', baseSha, head);
  const paths = git('diff', '--name-only', '--no-renames', '-z', mergeBase, head).split('\0').filter(Boolean);
  const unexpected = unexpectedPaths(paths, allPaths());
  if (!unexpected.length) return [];
  // Retiring a synchronized path on develop (for example removing a golden
  // snapshot) turns historical bot edits to it into obsolete changes. Drop
  // those instead of rejecting the whole rolling branch.
  const retired = allowRetired
    ? unexpected.filter(path => pathExists(mergeBase, path) && !pathExists(baseSha, path))
    : [];
  const invalid = unexpected.filter(path => !retired.includes(path));
  if (invalid.length) throw new Error('Rolling branch contains unexpected paths: ' + invalid.join(', '));
  return retired;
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
    const retired = checkHistory(baseSha, remote, { allowRetired: true });
    git('checkout', '--detach', remote);
    const present = retired.filter(path => pathExists('HEAD', path));
    if (present.length) {
      git('--literal-pathspecs', 'rm', '--', ...present);
      git('commit', '-m', 'chore: drop retired synchronized paths');
    }
    try { git('merge', '--no-edit', baseSha); }
    catch (error) { command('git', ['merge', '--abort'], [0, 128]); throw error; }
    checkHistory(baseSha, git('rev-parse', 'HEAD'));
  }
  saveState({ baseSha, branch, remote, pr: open[0]?.number ?? null, prepared: git('rev-parse', 'HEAD') });
  clean();
}

export function assertSourcePaths(source, paths) {
  const allowed = new Set(source.paths);
  const unexpected = paths.filter(path => !allowed.has(path) && !(source.dirs || []).some(dir => path.startsWith(dir + '/')));
  if (unexpected.length) throw new Error('Changes outside source allowlist: ' + unexpected.join(', '));
}

// Each candidate is staged before validation, so we can detect any accidental
// writes by the validation commands themselves before committing.
function validateCandidate(source) {
  const run = (name, args) => execFileSync(name, args, { stdio: 'inherit', timeout: 30 * 60 * 1000,
    env: { ...process.env, GITHUB_TOKEN: '', GH_TOKEN: '' } });
  run('npm', ['test']);
  if (!source.id.startsWith('market-')) {
    run('bash', ['scripts/ci/setup-pob-runtimes.sh', 'both']);
    run('npm', ['run', 'pob:metadata:refresh:poe1', '--', process.env.POB1_SOURCE, process.env.POB1_LUAJIT, '--check']);
    run('npm', ['run', 'pob:check:poe1']);
    run('npm', ['run', 'pob:check:poe2']);
  }
}
function marketMetrics(id) {
  if (!id.startsWith('market-') || !process.env.RUNNER_TEMP) return undefined;
  const path = join(process.env.RUNNER_TEMP, `upstream-market-${id.slice(7)}.json`);
  if (!existsSync(path)) return undefined;
  try { return JSON.parse(readFileSync(path, 'utf8')); }
  catch { return undefined; }
}
export async function runSource(source, { validate } = {}) {
  clean();
  const start = git('rev-parse', 'HEAD');
  const started = Date.now();
  let report = {}, paths = [], validation = 'not run';
  const observe = fields => { report = { ...report, ...fields }; };
  const finish = outcome => ({ ...report, ...outcome, id: source.id,
    durationMs: Date.now() - started, market: marketMetrics(source.id) });
  try {
    observe(await source.run({ observe }));
    git('add', '-A');
    paths = stagedPaths();
    assertSourcePaths(source, paths);
    if (paths.length) {
      if (validate && report.status !== 'review-required') {
        const tree = git('write-tree');
        validation = 'failed';
        await validate(source);
        if (git('write-tree') !== tree || git('diff', '--name-only') || git('ls-files', '--others', '--exclude-standard')) {
          throw new Error('Candidate validation changed the staged tree or working files');
        }
        validation = 'passed';
      } else if (report.status === 'review-required') validation = 'not applicable (review signal only)';
      git('commit', '-m', `chore(${source.id}): synchronize upstream data`);
      return finish({ commit: git('rev-parse', '--short', 'HEAD'), paths: paths.length, changedFiles: paths, validation });
    }
    return finish({ paths: 0, changedFiles: [], validation: 'not applicable (no changes)' });
  } catch (error) {
    // All tracked/untracked edits belong to this transaction; ignored caches
    // are intentionally preserved for retries. Never run on a dirty checkout.
    git('reset', '--hard', start);
    git('clean', '-fd');
    console.error(`${source.id}: ${error.message}`);
    return finish({ status: 'failed (rolled back)', detail: String(error.message).slice(0, 800),
      paths: 0, changedFiles: [], attemptedFiles: paths, validation });
  }
}

const cell = value => String(value ?? '—').replace(/[\r\n]+/g, ' ').replaceAll('&', '&amp;').replaceAll('|', '\\|').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const duration = ms => Number.isFinite(ms) ? `${(ms / 1000).toFixed(1)} s` : '—';
const status = r => r.status || (r.commit ? 'updated' : 'unchanged');
const league = m => m?.league ? [m.league.name, m.league.id && m.league.id !== m.league.name ? `(${m.league.id})` : ''].filter(Boolean).join(' ') : null;
function marketTable(reports) {
  const markets = reports.filter(r => r.id.startsWith('market-'));
  if (!markets.length) return [];
  return ['', '### Market synchronization', '',
    '| Source | Resolved league | Prices retrieved | Changed prices | Added / removed | Changed tiers | Freshness | Snapshot | Snapshot timestamp (refresher) |',
    '|---|---|---:|---:|---|---:|---|---|---|',
    ...markets.map(r => { const m = r.market; return `| ${cell(r.id)} | ${cell(league(m))} | ${cell(m?.pricesRetrieved)} | ${cell(m?.changedPrices)} | ${cell(m?.addedPrices)} / ${cell(m?.removedPrices)} | ${cell(m?.changedTiers)} | ${cell(m?.freshness)} | ${cell(r.status?.includes('rolled back') && m?.snapshotDisposition === 'updated' ? 'rolled back' : m?.snapshotDisposition)} | ${cell(m?.snapshotFetchedAt)} |`; }),
    '', '— = unavailable/not measured; zero = measured with no changes. Price changes use comparable cached endpoint data, not the committed tier snapshot.',
    ...markets.flatMap(r => (r.market?.requests || []).map(q => `- ${cell(r.id)} / ${cell(q.endpoint)}: ${cell(q.status)}, ${cell(q.pricesRetrieved)} prices, ${cell(q.changedPrices)} changed; checked ${cell(q.checkedAt)}, cache ${cell(q.cacheStoredAt)}, comparison baseline ${cell(q.baselineStoredAt)}${q.error ? `; ${cell(q.error)}` : ''}`))];
}
export function reportBody(reports, commits) {
  const notes = reports.flatMap(r => [
    r.detail ? `- **${cell(r.id)}**: ${cell(r.detail)}` : null,
    r.market?.error ? `- **${cell(r.id)}**: ${cell(r.market.error)}` : null,
  ].filter(Boolean));
  return [
    'Automated upstream synchronization for PoE1 and PoE2. Pure economy snapshot PRs auto-merge after Required validation; other generated data and code changes remain manual review PRs.',
    '',
    '| Source | Old / New | Status | Duration | Candidate validation |',
    '|---|---|---|---|---|',
    ...reports.map(r => `| ${cell(r.id)} | ${cell(r.before)} → ${cell(r.after)} | ${cell(status(r))} | ${duration(r.durationMs)} | ${cell(r.validation)} |`),
    ...(notes.length ? ['', 'Notes:', '', ...notes] : []),
    ...marketTable(reports),
    '', 'Pending commits (including earlier runs):', '', ...commits.map(c => '- ' + cell(c)),
    '', 'Changed paths by source:', '', ...reports.filter(r => r.changedFiles?.length || r.attemptedFiles?.length).map(r => `- **${cell(r.id)}** ${r.attemptedFiles?.length ? '(attempted; rolled back)' : ''}: ${cell(((r.changedFiles?.length ? r.changedFiles : r.attemptedFiles).slice(0, 30).join(', ') + ((r.changedFiles?.length || r.attemptedFiles?.length) > 30 ? ' (additional paths omitted)' : '')))}`),
    '',
    'Validation: source changes are isolated, path-checked and committed independently. Failed source transactions are rolled back. Publication requires successful full build/tests and pinned PoB1/PoB2 export checks on the combined result.',
    'Authored guides, manually reviewed approvals and game configurations are not rewritten. Evidence-bound source movements that cannot be verified automatically retain their approved pins.',
    'CI runs automatically with the GitHub App; otherwise it is dispatched explicitly on the rolling branch after publication.',
  ].join('\n') + '\n';
}
export function runSummary(reports, commits, outcomes, changed) {
  const counts = ['updated', 'unchanged', 'review-required', 'failed (rolled back)', 'not checked'].map(s => `${s}: ${reports.filter(r => status(r) === s).length}`).join(' · ');
  const lines = ['## Upstream synchronization', '', counts, '', reportBody(reports, commits), '', '### Workflow validation and publication', '',
    '| Step | Outcome |', '|---|---|', ...Object.entries(outcomes).map(([name, value]) => `| ${cell(name)} | ${cell(value)} |`), '',
    changed === false ? 'No candidate diff; validation and publication skipped.' : changed === true ? (['Full tests / build / generated data', 'Pinned PoB1 and PoB2 exports', 'Bundle packaging', 'Artifact upload'].every(name => outcomes[name] === 'success') ? 'Candidate publication is reported separately by the isolated publish job.' : 'Publication blocked: combined validation or packaging did not pass.') : 'Candidate generation did not finish; no publication is authorized.'];
  return lines.join('\n') + '\n';
}
function summarizeGeneration() {
  const saved = existsSync(reportsPath()) ? JSON.parse(readFileSync(reportsPath(), 'utf8')) : { reports: [], commits: [] };
  const reports = sources.map(source => saved.reports.find(r => r.id === source.id) || { id: source.id, status: 'not checked' });
  const outcomes = { Preparation: process.env.PREPARE_OUTCOME, 'Source detection': process.env.GENERATE_OUTCOME,
    'Full tests / build / generated data': process.env.BUILD_OUTCOME, 'Pinned PoB1 and PoB2 exports': process.env.POB_OUTCOME,
    'Bundle packaging': process.env.PACKAGE_OUTCOME, 'Artifact upload': process.env.UPLOAD_OUTCOME };
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, runSummary(reports, saved.commits, outcomes, saved.changed));
}
async function generate() {
  clean();
  const state = readState();
  if (git('rev-parse', 'HEAD') !== state.prepared) throw new Error('Prepared checkout changed.');
  const reports = [];
  for (const source of sources) {
    reports.push(await runSource(source, { validate: validateCandidate }));
    writeFileSync(reportsPath(), JSON.stringify({ reports, commits: [] }));
  }
  const head = git('rev-parse', 'HEAD');
  const commits = git('log', '--no-merges', '--format=%h %s', `${state.baseSha}..${head}`).split('\n').filter(Boolean);
  const changed = Boolean(git('diff', '--name-only', state.baseSha, head));
  const body = reportBody(reports, commits);
  writeFileSync(bodyPath(), body);
  writeFileSync(reportsPath(), JSON.stringify({ reports, commits, changed }));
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
  const prUrl = command('gh', ['pr', 'view', branch, '--json', 'url', '--jq', '.url']);
  if (!/^https:\/\/github\.com\/lordgreg\/exilefoundry\/pull\/\d+$/.test(prUrl)) throw new Error('Unexpected published PR URL');
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `pr_url=${prUrl}\n`);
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
      case '--summary': summarizeGeneration(); break;
      default: throw new Error('Expected --prepare, --generate or --publish');
    }
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
