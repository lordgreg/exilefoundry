/** Source adapters for the rolling upstream proposal. The caller owns git,
 * transactions, validation and publishing. No adapter may edit authored guides.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { officialTreeSources } from '../../src/core/assets/official-tree/sources.ts';
import { buildUpstreamState, createGithubClient, probeSource, serializeUpstreamState, selectLatestTag } from '../assets/upstream-report.ts';
import { PIN as repoe2Pin } from '../extract-repoe-poe2.mjs';
import { SOURCE as pob2Pin } from '../gems-lua-poe2.mjs';

const read = path => JSON.parse(readFileSync(path, 'utf8'));
const sha = value => createHash('sha256').update(value).digest('hex');
const digest = path => existsSync(path) ? sha(readFileSync(path)).slice(0, 16) : 'not yet generated';
const safeEnv = env => ({ ...process.env, GITHUB_TOKEN: '', GH_TOKEN: '', ...env });
const run = (script, env = {}, args = []) => execFileSync('npm', ['run', script, ...(args.length ? ['--', ...args] : [])], {
  env: safeEnv(env), stdio: 'inherit', timeout: 30 * 60 * 1000,
});
const save = (path, value) => writeFileSync(path, JSON.stringify(value, null, 2) + '\n');
const factsPinFile = 'src/core/data/poe2-facts-pin.json';
const gggPinFile = 'src/core/assets/official-tree/pins.json';
const pob1PinFile = 'src/core/builds/pob1-metadata.json';
const pob2PinFile = 'src/generated/poe2/pob2-metadata.json';
const pob2GemPinFile = 'src/generated/poe2/pob2-gems-pin.json';
const plannerFile = 'src/generated/poe2/build-planner.json';
async function fetchWithRetry(url, options = {}, timeoutMs = 30_000) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      const response = await fetch(url, { ...options, signal: AbortSignal.timeout(timeoutMs) });
      if ((response.status === 429 || response.status >= 500) && attempt < 3) {
        await response.body?.cancel();
      } else {
        return response;
      }
    } catch (error) {
      if (attempt >= 3) throw error;
    }
    await new Promise(resolve => setTimeout(resolve, 1_000 * attempt));
  }
}
const client = () => createGithubClient({
  token: process.env.GITHUB_TOKEN || process.env.GH_TOKEN,
  fetchImpl: (url, options) => fetchWithRetry(url, options),
});
const goldens = ['src/core/filter/__golden__', 'src/core/audit/__golden__'];
const basePinFile = 'src/core/data/base-types.json';
const buildsDir = 'src/generated/poe1/builds';
const ggState = 'docs/review/asset-upstream-state.json';

export function requireCommit(commit) {
  if (typeof commit !== 'string' || !/^[a-f0-9]{40}$/.test(commit)) {
    throw new Error('Expected an immutable full Git commit SHA');
  }
  return commit;
}

export async function latestHead(repo, github = client()) {
  const { body: repository } = await github.get(`/repos/${repo}`);
  const branch = repository?.default_branch;
  if (typeof branch !== 'string' || !branch) throw new Error(`${repo}: missing default branch`);
  const { body } = await github.get(`/repos/${repo}/commits/${encodeURIComponent(branch)}`);
  return requireCommit(body?.sha);
}

export async function latestRelease(repo, github = client()) {
  const { body: release } = await github.get(`/repos/${repo}/releases/latest`);
  const tag = release?.tag_name;
  if (typeof tag !== 'string' || !/^v\d+(?:\.\d+)+$/.test(tag) ||
      release.draft || release.prerelease) throw new Error(`${repo}: no stable versioned release`);
  // The commits endpoint resolves annotated as well as lightweight release tags.
  const { body } = await github.get(`/repos/${repo}/commits/${encodeURIComponent(tag)}`);
  return { tag, commit: requireCommit(body?.sha) };
}

// The icon importer depends on raw base items and uniques, not the gem levels
// table. Git blob ids let us avoid downloading unchanged artwork metadata/PNG
// bytes when the RePoE release only changes other inputs.
export async function repoe1ArtInputs(ref, github = client()) {
  const { body } = await github.get(`/repos/repoe-fork/repoe-fork.github.io/contents/data?ref=${requireCommit(ref)}`);
  if (!Array.isArray(body)) throw new Error('RePoE data directory metadata is not an array');
  return ['base_items.json', 'uniques.json'].map(name => {
    const file = body.find(entry => entry.name === name && entry.type === 'file');
    return requireCommit(file?.sha);
  });
}

const format = ({ tag, commit }) => tag ? `${tag} (${commit})` : commit;

/** A review signal is persisted only when a source has moved (or an existing
 * report resolves). It never alters pins, client-probe evidence or guides.
 */
export function writeReviewSignal(path, { repository, pinned, upstream, reason }) {
  const moved = pinned.commit !== upstream.commit || pinned.tag !== upstream.tag;
  if (!moved && !existsSync(path)) return { status: 'unchanged', before: format(pinned), after: format(upstream) };
  const report = { schemaVersion: 1, repository, pinned, upstream, updateAvailable: moved, reason };
  const next = JSON.stringify(report, null, 2) + '\n';
  const previous = existsSync(path) ? readFileSync(path, 'utf8') : null;
  if (previous !== next) writeFileSync(path, next);
  return { status: moved ? 'review-required' : 'unchanged', before: format(pinned), after: format(upstream), detail: moved ? reason : undefined };
}

/** Preserve frozen checkpoint snapshots and their original PoB provenance.
 * If a data refresh would invalidate them, the orchestrator rolls it back.
 */
export function assertFrozenBuilds(before, after) {
  if (JSON.stringify(before) !== JSON.stringify(after)) {
    throw new Error('RePoE refresh would change frozen gameplay snapshots or authored guide identity; manual build review required');
  }
}
function frozenBuilds() {
  return Object.fromEntries(readdirSync(buildsDir).filter(name => name.endsWith('.json') && name !== 'index.json').sort().map(name => {
    // Only the derived gem catalogue metadata may change. Guard the entire
    // remaining compiled guide, including gear, ascendancy, bandit/Pantheon,
    // configuration, nested snapshots, ratings and future authored fields.
    const { gemInfo, ...frozen } = read(`${buildsDir}/${name}`);
    return [name, frozen];
  }));
}

const repoe1 = {
  id: 'repoe1',
  paths: [
    basePinFile, 'src/core/data/known-base-types.json', 'src/core/data/known-classes.json',
    'src/generated/poe1/gem-levels.json', 'src/generated/poe1/icons.json', 'src/generated/poe1/presets.json',
  ],
  dirs: [...goldens, buildsDir],
  async run({ observe = () => {} } = {}) {
    const before = requireCommit(read(basePinFile).meta.ref);
    observe({ before });
    const after = await latestHead('repoe-fork/repoe-fork.github.io');
    observe({ before, after });
    if (before === after) return { before, after, status: 'unchanged' };
    const [oldArt, newArt] = await Promise.all([repoe1ArtInputs(before), repoe1ArtInputs(after)]);
    const frozen = frozenBuilds();
    run('repoe:extract:poe1', { REPOE_REF: after });
    if (read(basePinFile).meta.ref !== after) throw new Error('RePoE generator did not record the candidate SHA');
    run('gems:levels:extract:poe1');
    run('presets:build:poe1');
    run('builds:build:poe1');
    assertFrozenBuilds(frozen, frozenBuilds());
    if (JSON.stringify(oldArt) !== JSON.stringify(newArt)) run('icons:refresh:poe1');
    run('test', { GOLDEN_WRITE: '1', AUDIT_WRITE: '1' });
    run('test');
    return { before, after, status: 'updated' };
  },
};

/** Immutable bytes cached by Git blob and verified on every read. No upstream
 * code is evaluated here. The expected Git blob is independently resolved by
 * the API at the immutable commit, rather than trusting a raw URL response. */
async function rawFile(repository, commit, path, github = client()) {
  requireCommit(commit);
  const { body: file } = await github.get(`/repos/${repository}/contents/${path}?ref=${commit}`);
  const blob = requireCommit(file?.sha);
  if (file.type !== 'file') throw new Error(`Expected source file: ${path}`);
  const dir = resolve('.cache/upstream-blobs');
  mkdirSync(dir, { recursive: true });
  const result = join(dir, blob);
  const valid = bytes => createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex') === blob;
  if (!existsSync(result) || !valid(readFileSync(result))) {
    const response = await fetchWithRetry(`https://raw.githubusercontent.com/${repository}/${commit}/${path}`, {}, 90_000);
    if (!response.ok) throw new Error(`Source file unavailable (${response.status}): ${repository}/${path}`);
    const bytes = Buffer.from(await response.arrayBuffer());
    if (!valid(bytes)) throw new Error(`Source Git blob mismatch: ${path}`);
    writeFileSync(result, bytes);
  }
  return { path: result, sha256: sha(readFileSync(result)) };
}
export function reviewedRePoEInputsMatch(candidate, reviewed = repoe2Pin) {
  return ['dataExport', 'exportedVersionSha256', 'baseItemsSha256', 'itemClassesSha256']
    .every(field => candidate[field] === reviewed[field]);
}
export function newerStableTag(pinned, candidate) {
  const parse = tag => /^v?\d+(?:\.\d+)+$/.test(tag) ? tag.replace(/^v/, '').split('.').map(Number) : null;
  const a = parse(pinned), b = parse(candidate);
  if (!a || !b) return false;
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if ((a[i] ?? 0) !== (b[i] ?? 0)) return (b[i] ?? 0) > (a[i] ?? 0);
  }
  return false;
}
export function assertPlannerCoverage(before, after) {
  for (const section of ['ascendancies', 'passives', 'gems']) {
    for (const key of Object.keys(before[section])) {
      if (!Object.hasOwn(after[section], key) || (section === 'gems' && Object.keys(before.gems[key]).some(role => !Object.hasOwn(after.gems[key], role)))) throw new Error(`Planner candidate lost previously resolved ${section} ID: ${key}`);
    }
  }
}
async function refreshPlanner() {
  const tree = read(gggPinFile)['poe2-passive'];
  const { commit } = read(pob2PinFile);
  const source = await rawFile('grindinggear/poe2-skilltree-export', tree.commit, 'data.json');
  const gems = await rawFile(pob2Pin.repository, commit, pob2Pin.path);
  const before = read(plannerFile);
  run('build-planner:refresh:poe2', {}, ['--source', source.path, '--gems', gems.path]);
  assertPlannerCoverage(before, read(plannerFile));
}
const repoe2 = {
  id: 'repoe2',
  paths: ['docs/review/upstream-repoe2.json', factsPinFile, plannerFile, 'src/generated/poe2/gems.json',
    'src/generated/poe2/items.json', 'src/generated/poe2/icons.json'],
  dirs: [],
  async run({ observe = () => {} } = {}) {
    const repository = 'repoe-fork/poe2';
    const old = read(factsPinFile);
    const pinned = { commit: requireCommit(old.dataCommit) };
    observe({ before: format(pinned) });
    const upstream = { commit: await latestHead(repository) };
    const report = (pin, reason) => writeReviewSignal('docs/review/upstream-repoe2.json', { repository, pinned: pin, upstream, reason });
    const versions = { before: format(pinned), after: format(upstream) };
    observe(versions);
    if (pinned.commit === upstream.commit) return report(pinned, 'Current facts pin validated; registry evidence remains frozen.');
    const paths = { exportedVersion: 'exported-version.txt', baseItems: 'data/base_items.json',
      itemClasses: 'data/item_classes.json', skillGems: 'data/skill_gems.json', uniques: 'data/uniques.json' };
    const files = Object.fromEntries(await Promise.all(Object.entries(paths).map(async ([name, path]) => [name, await rawFile(repository, upstream.commit, path)])));
    const next = { ...old, dataCommit: upstream.commit, dataExport: readFileSync(files.exportedVersion.path, 'utf8').trim() };
    for (const [name, file] of Object.entries(files)) next[name + 'Sha256'] = file.sha256;
    if (!reviewedRePoEInputsMatch(next)) return report(pinned, 'New export version or reviewed base/item-class input: current-client filter probes are required before changing the registry.');
    save(factsPinFile, next);
    run('gems:extract:poe2', {}, ['--source', files.skillGems.path]);
    run('items:extract:poe2', {}, ['--base', files.baseItems.path, '--unique', files.uniques.path]);
    run('icons:refresh:poe2', { UPSTREAM_POE2_BASE_ITEMS: files.baseItems.path, UPSTREAM_POE2_UNIQUES: files.uniques.path });
    await refreshPlanner();
    report(upstream, 'Current facts pin validated; registry evidence remains frozen.');
    return { ...versions, status: 'updated' };
  },
};
async function officialScope(repository, commit, github = client()) {
  const { body: root } = await github.get(`/repos/${repository}/git/trees/${requireCommit(commit)}`);
  if (!Array.isArray(root?.tree) || root.truncated) throw new Error('Incomplete official source tree');
  const assets = root.tree.find(entry => entry.path === 'assets' && entry.type === 'tree');
  const { body: tree } = await github.get(`/repos/${repository}/git/trees/${requireCommit(assets?.sha)}`);
  if (!Array.isArray(tree?.tree) || tree.truncated) throw new Error('Incomplete official asset inventory');
  return {
    notice: root.tree.find(entry => entry.path === 'README.md')?.sha ?? null,
    assets: tree.tree.map(entry => ({ path: entry.path, type: entry.type, mode: entry.mode })),
  };
}
export function officialScopeMatches(before, after) {
  const approved = new Set(before.assets.map(entry => JSON.stringify(entry)));
  return before.notice === after.notice && after.assets.every(entry => approved.has(JSON.stringify(entry)));
}
function gggAdapter(source) {
  const paths = [ggState, gggPinFile, ...(source.id === 'poe2-passive' ? ['src/generated/poe2/tree-geometry.json', plannerFile] : [])];
  return { id: `ggg-${source.id}`, paths, dirs: [],
    async run({ observe = () => {} } = {}) {
      observe({ before: format(source) });
      const probe = await probeSource(client(), source);
      const built = buildUpstreamState([source], new Map([[source.id, probe]]));
      if (!built.state) throw new Error(built.failures.map(failure => failure.reason).join('; '));
      const entry = built.state.sources[0];
      const latest = selectLatestTag(probe.tags.filter(tag => /^\d+\.\d+\.\d+$/.test(tag.name)));
      const versions = { before: format(entry.pinned), after: latest ? format({ tag: latest.name, commit: latest.commit }) : probe.head };
      observe(versions);
      const persist = definition => {
        const updated = buildUpstreamState([definition], new Map([[source.id, probe]])).state.sources[0];
        const state = read(ggState);
        if (!state.sources.some(item => item.id === updated.id)) throw new Error(`Missing GGG state for ${updated.id}`);
        state.sources = state.sources.map(item => item.id === updated.id ? updated : item);
        const next = serializeUpstreamState(state);
        if (next !== readFileSync(ggState, 'utf8')) writeFileSync(ggState, next);
      };
      const gate = detail => { persist(source); return { ...versions, status: 'review-required', detail }; };
      if (!entry.updateAvailable) { persist(source); return { ...versions, status: 'unchanged' }; }
      if (!latest || !newerStableTag(source.tag, latest.name)) {
        return gate('No newer stable immutable tag; an untagged head or retagged export requires release evidence.');
      }
      const repository = source.repository.replace('https://github.com/', '');
      const [oldScope, newScope] = await Promise.all([officialScope(repository, source.commit), officialScope(repository, latest.commit)]);
      if (!officialScopeMatches(oldScope, newScope)) return gate('Official notice or artwork inventory has new entries; licensing/display scope needs confirmation.');
      const files = await Promise.all(source.sourceFiles.map(async file => ({
        path: file.path, sha256: (await rawFile(repository, latest.commit, file.path)).sha256,
      })));
      if (source.kind === 'passive' && JSON.stringify(files) !== JSON.stringify(source.sourceFiles)) {
        return gate('Passive export root data changed; guide/tree gameplay compatibility and frozen evidence require review.');
      }
      const pin = { tag: latest.name, commit: requireCommit(latest.commit), patch: latest.name, sourceFiles: files };
      const all = read(gggPinFile);
      all[source.id] = pin;
      save(gggPinFile, all);
      run('assets:official:sync', {}, ['--ensure', '--source', source.id]);
      if (source.id === 'poe2-passive') {
        run('tree:extract:poe2');
        await refreshPlanner();
      }
      persist({ ...source, ...pin });
      return { ...versions, status: 'updated', detail: 'Official pinned export imported and validated under unchanged approved display scope.' };
    },
  };
}

function pobAdapter(game, repository, path) {
  const poe1 = game === 'poe1';
  const review = `docs/review/upstream-pob${poe1 ? 1 : 2}.json`;
  const paths = [path, review, ...(poe1 ? [] : [pob2GemPinFile, plannerFile])];
  const base = resolve(poe1 ? '.cache/pob' : '.cache/poe2-spike/upstream');
  const lua = resolve('.cache/pob1-runtime/luajit/src/luajit');
  const env = {
    POB1_SOURCE: base, POB2_SOURCE: base, POB1_LUAJIT: lua, POB2_LUAJIT: lua,
    POB1_LUA_CPATH: resolve('.cache/pob1-runtime/utf8'), POB2_LUA_CPATH: resolve('.cache/pob1-runtime/utf8'),
  };
  return { id: poe1 ? 'pob1' : 'pob2', paths, dirs: [],
    async run({ observe = () => {} } = {}) {
      const current = read(path);
      const pinned = { tag: current.ref, commit: requireCommit(current.commit) };
      observe({ before: format(pinned) });
      const upstream = await latestRelease(repository);
      const versions = { before: format(pinned), after: format(upstream) };
      observe(versions);
      const report = (pin, reason) => writeReviewSignal(review, { repository, pinned: pin, upstream, reason });
      if (versions.before === versions.after) return report(pinned, 'Current runtime pin validated; guide evidence remains frozen.');
      if (!newerStableTag(pinned.tag, upstream.tag)) return report(pinned, 'No newer stable version; retags and version downgrades require review.');
      // The setup script independently checks the exact tag and immutable SHA.
      save(path, { ...current, ref: upstream.tag, commit: upstream.commit });
      execFileSync('bash', ['scripts/ci/setup-pob-runtimes.sh', game], {
        env: safeEnv({}), stdio: 'inherit', timeout: 30 * 60 * 1000,
      });
      if (poe1) run('pob:metadata:refresh:poe1', env, [base, lua]);
      else {
        const gemBytes = readFileSync(join(base, 'src/Data/Gems.lua'));
        save(pob2GemPinFile, { sha256: sha(gemBytes) });
        run('pob:metadata:refresh:poe2', env);
        await refreshPlanner();
      }
      run(`pob:check:${game}`, env);
      report(upstream, 'Current runtime pin validated; guide evidence remains frozen.');
      return { ...versions, status: 'updated' };
    },
  };
}

function marketAdapter(game) {
  const path = `src/generated/${game}/economy.json`;
  const poe1 = game === 'poe1';
  return {
    id: `market-${game}`,
    paths: poe1 ? [path, 'src/generated/poe1/presets.json'] : [path],
    dirs: poe1 ? goldens : [],
    async run({ observe = () => {} } = {}) {
      const before = digest(path);
      observe({ before });
      run(`economy:refresh:${game}`, { UPSTREAM_MARKET_REPORT: resolve(process.env.RUNNER_TEMP ?? '.cache', `upstream-market-${game}.json`) });
      const after = digest(path);
      observe({ before, after });
      if (before === after) return { before, after, status: 'unchanged' };
      if (poe1) {
        run('presets:build:poe1');
        run('test', { GOLDEN_WRITE: '1', AUDIT_WRITE: '1' });
      }
      run('test');
      return { before, after, status: 'updated' };
    },
  };
}

export const sources = [
  repoe1,
  repoe2,
  ...officialTreeSources.map(gggAdapter),
  pobAdapter('poe1', 'PathOfBuildingCommunity/PathOfBuilding', pob1PinFile),
  pobAdapter('poe2', pob2Pin.repository, pob2PinFile),
  marketAdapter('poe1'),
  marketAdapter('poe2'),
];
