import { spawnSync } from 'node:child_process';
import { rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

function command(program, args, options = {}) {
  const result = spawnSync(program, args, { encoding: 'utf8', ...options });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${program} ${args[0]} failed: ${result.stderr}`);
  return result.stdout.trim();
}
const git = (...args) => command('git', args);
const api = (...args) => JSON.parse(command('gh', ['api', ...args]) || 'null');
const pages = (...args) => api('--paginate', '--slurp', ...args).flat();
const marker = '<!-- exilefoundry-dev-preview-conflict -->';

export function mergePreview(baseSha, candidates, fetchHead) {
  git('checkout', '--detach', baseSha);
  const included = [], conflicting = [];
  for (const pr of [...candidates].sort((a, b) => a.number - b.number)) {
    const head = fetchHead(pr);
    if (head !== pr.headSha) throw new Error(`PR #${pr.number} moved; retry preview.`);
    const result = spawnSync('git', ['merge', '--no-ff', '-m', `Preview PR #${pr.number}`, head], { encoding: 'utf8' });
    if (result.error) throw result.error;
    if (result.status === 0) {
      included.push(pr);
    } else {
      const paths = git('diff', '--name-only', '--diff-filter=U');
      if (!paths) throw new Error(`Non-conflict merge failure on #${pr.number}: ${result.stderr}`);
      git('merge', '--abort');
      conflicting.push(pr);
      console.log(`Skipping conflicting PR #${pr.number}: ${paths}`);
    }
  }
  return { baseSha, included, conflicting };
}

export function conflictBody(pr, status, runUrl, earlier = []) {
  if (status === 'conflict') {
    return `${marker}\n⚠️ PR #${pr.number} could not merge into the cumulative preview (develop${earlier.length ? ' + ' + earlier.map(n => '#' + n).join(', ') : ''}). It was skipped; the label remains and the next rebuild retries it. Resolve the conflicting changes against develop and the earlier included PRs. [Workflow run](${runUrl}).`;
  }
  return `${marker}\n✅ ${status === 'included' ? 'Merge conflict resolved: this PR now merges into the cumulative preview, subject to combined validation.' : 'This PR is no longer eligible for preview; the previous conflict notice is inactive.'} [Workflow run](${runUrl}).`;
}

function main() {
  const { REPO, OWNER, RUN_URL, EVENT_NUMBER, GITHUB_OUTPUT, BUNDLE_PATH, GITHUB_EVENT_NAME } = process.env;
  const baseSha = git('rev-parse', 'HEAD');
  const previousSha = command('git', ['ls-remote', 'origin', 'refs/heads/preview']).split(/\s+/)[0];
  const previous = (() => {
    try { return JSON.parse(git('show', previousSha + ':.preview-info.json')); }
    catch { return {}; }
  })();
  const candidates = [];
  const open = pages(`repos/${REPO}/pulls?state=open&base=develop&per_page=100`);
  for (const pr of open) {
    if (pr.head.repo?.full_name !== REPO || !pr.labels.some(l => l.name === 'dev-preview')) continue;
    // The label is an owner opt-in, not permission to build arbitrary PR code.
    const events = pages(`repos/${REPO}/issues/${pr.number}/events?per_page=100`);
    const last = events.filter(e => ['labeled', 'unlabeled'].includes(e.event) && e.label?.name === 'dev-preview').at(-1);
    if (last?.event !== 'labeled' || last.actor?.login !== OWNER) continue;
    candidates.push({ number: pr.number, title: pr.title, headSha: pr.head.sha });
  }
  const metadata = mergePreview(baseSha, candidates, pr => {
    git('fetch', '--no-tags', 'origin', `refs/pull/${pr.number}/head`);
    return git('rev-parse', 'FETCH_HEAD');
  });
  const conflicts = new Map(metadata.conflicting.map(pr => [pr.number, pr]));
  const included = new Map(metadata.included.map(pr => [pr.number, pr]));
  const tracked = new Set([...conflicts.keys(), ...included.keys(), ...(previous.conflicting ?? []).map(pr => pr.number), ...(EVENT_NUMBER ? [Number(EVENT_NUMBER)] : [])]);
  for (const number of tracked) {
    const comments = pages(`repos/${REPO}/issues/${number}/comments?per_page=100`);
    const existing = comments.find(c => c.user?.login === 'github-actions[bot]' && c.body?.startsWith(marker));
    const status = conflicts.has(number) ? 'conflict' : included.has(number) ? 'included' : 'inactive';
    if (!existing && status !== 'conflict') continue;
    if (existing && status !== 'conflict' && !existing.body.includes('⚠️')) continue;
    const body = conflictBody({ number }, status, RUN_URL, metadata.included.filter(pr => pr.number < number).map(pr => pr.number));
    if (existing) api('--method', 'PATCH', `repos/${REPO}/issues/comments/${existing.id}`, '-f', `body=${body}`);
    else api('--method', 'POST', `repos/${REPO}/issues/${number}/comments`, '-f', `body=${body}`);
  }

  // Repeated unrelated events need not rebuild an already published snapshot.
  if (GITHUB_EVENT_NAME !== 'workflow_dispatch' && JSON.stringify(previous) === JSON.stringify(metadata)) {
    writeFileSync(GITHUB_OUTPUT, 'unchanged=true\n', { flag: 'a' });
    return;
  }
  // Do not follow a symlink authored in a PR.
  rmSync('.preview-info.json', { force: true });
  writeFileSync('.preview-info.json', JSON.stringify(metadata, null, 2) + '\n');
  git('add', '-f', '.preview-info.json');
  git('commit', '--allow-empty', '-m', 'Record cumulative preview metadata');
  const sha = git('rev-parse', 'HEAD');
  git('bundle', 'create', BUNDLE_PATH, 'HEAD', `^${baseSha}`);
  writeFileSync(GITHUB_OUTPUT, `base_sha=${baseSha}\npreview_sha=${sha}\nprevious_sha=${previousSha}\n`, { flag: 'a' });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
