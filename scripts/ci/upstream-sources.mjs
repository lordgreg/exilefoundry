/** Source adapters for the rolling upstream proposal. The caller owns git,
 * transactions, validation and publishing. No adapter may edit authored guides.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { officialTreeSources } from '../../src/core/assets/official-tree/sources.ts';
import { buildUpstreamState, createGithubClient, probeSource, serializeUpstreamState } from '../assets/upstream-report.ts';
import { PIN as repoe2Pin } from '../extract-repoe-poe2.mjs';
import { SOURCE as pob2Pin } from '../gems-lua-poe2.mjs';

const read = path => JSON.parse(readFileSync(path, 'utf8'));
const sha = value => createHash('sha256').update(value).digest('hex');
const digest = path => existsSync(path) ? sha(readFileSync(path)).slice(0, 16) : 'not yet generated';
const run = (script, env = {}) => execFileSync('npm', ['run', script], {
  env: { ...process.env, ...env }, stdio: 'inherit', timeout: 30 * 60 * 1000,
});
const client = () => createGithubClient({
  token: process.env.GITHUB_TOKEN || process.env.GH_TOKEN,
  fetchImpl: (url, options) => fetch(url, { ...options, signal: AbortSignal.timeout(30_000) }),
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

function reviewSource(id, repository, getPin, kind, reason) {
  const path = `docs/review/upstream-${id}.json`;
  return {
    id, paths: [path], dirs: [],
    async run() {
      const pinned = getPin();
      const upstream = kind === 'release'
        ? await latestRelease(repository)
        : { commit: await latestHead(repository) };
      return writeReviewSignal(path, { repository, pinned, upstream, reason });
    },
  };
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
  async run() {
    const before = requireCommit(read(basePinFile).meta.ref);
    const after = await latestHead('repoe-fork/repoe-fork.github.io');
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

function gggAdapter(source) {
  return {
    id: `ggg-${source.id}`,
    paths: [ggState], dirs: [],
    async run() {
      const probe = await probeSource(client(), source);
      const built = buildUpstreamState([source], new Map([[source.id, probe]]));
      if (!built.state) throw new Error(built.failures.map(failure => failure.reason).join('; '));
      const entry = built.state.sources[0];
      // Retain every other source's last-known-good state, even if it is
      // temporarily unavailable. Each upstream repo gets its own commit.
      const state = read(ggState);
      const previous = state.sources.find(item => item.id === entry.id);
      if (!previous) throw new Error(`Missing previously reviewed GGG state for ${entry.id}`);
      state.sources = state.sources.map(item => item.id === entry.id ? entry : item);
      const next = serializeUpstreamState(state);
      if (next !== readFileSync(ggState, 'utf8')) writeFileSync(ggState, next);
      return {
        before: format(entry.pinned), after: entry.upstream.head + (entry.upstream.latestTag ? ` (tag ${entry.upstream.latestTag})` : ''),
        status: entry.updateAvailable ? 'review-required' : 'unchanged',
        detail: entry.updateAvailable ? 'Official export adoption requires reviewed licensing, source-file hashes, category inventory and passive-tree compatibility.' : undefined,
      };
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
    async run() {
      const before = digest(path);
      if (!poe1 && !process.env.POE2_LEAGUE?.trim()) return { before, after: before, status: 'skipped', detail: 'No PoE2 league configured' };
      run(`economy:refresh:${game}`);
      const after = digest(path);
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
  reviewSource('repoe2', 'repoe-fork/poe2', () => ({ commit: repoe2Pin.dataCommit }), 'head',
    'The filter registry review is bound to the exact source commit and client-probe evidence. Review the new game data, refresh exact file hashes and reconcile registry/capability/artwork pins before extracting gems, items, registries, Build Planner ids and icons.'),
  ...officialTreeSources.map(gggAdapter),
  reviewSource('pob1', 'PathOfBuildingCommunity/PathOfBuilding', () => {
    const { ref, commit } = read('src/core/builds/pob1-metadata.json');
    if (ref !== read('src/generated/poe1/patch-facts.json').pobRef) throw new Error('PoB1 metadata and patch-facts pins disagree');
    return { tag: ref, commit: requireCommit(commit) };
  }, 'release', 'PoB1 metadata and patch-fact hashes must match the frozen per-guide pipeline provenance. A new release requires explicit review and runtime validation without restamping builds.'),
  reviewSource('pob2', pob2Pin.repository, () => ({ tag: pob2Pin.ref, commit: pob2Pin.commit }), 'release',
    'PoB2 metadata, Gems.lua checksum, tree version and reviewed importer differences are pin-specific. Review the new runtime and verify exact checkpoint imports before updating metadata and Build Planner ids.'),
  marketAdapter('poe1'),
  marketAdapter('poe2'),
];
