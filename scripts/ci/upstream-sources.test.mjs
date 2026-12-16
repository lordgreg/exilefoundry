import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { assertFrozenBuilds, assertPlannerCoverage, officialScopeMatches, reviewedRePoEInputsMatch, newerStableTag, latestHead, latestRelease, repoe1ArtInputs, requireCommit, sources, writeReviewSignal } from './upstream-sources.mjs';

const oldSha = 'a'.repeat(40);
const newSha = 'b'.repeat(40);

test('source adapters enumerate each actual upstream and isolate allowed paths', () => {
  assert.deepEqual(sources.map(source => source.id), [
    'repoe1', 'repoe2', 'ggg-poe1-passive', 'ggg-poe1-atlas', 'ggg-poe2-passive', 'pob1', 'pob2', 'market-poe1', 'market-poe2',
  ]);
  assert.ok(sources.every(source => typeof source.run === 'function'));
  assert.ok(sources.every(source => [...source.paths, ...source.dirs].every(path => !/^src\/builds-poe[12]/.test(path))));
});

test('head resolution retries a transient fetch failure', async () => {
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    if (calls === 1) throw new TypeError('fetch failed');
    return Response.json(calls === 2 ? { default_branch: 'master' } : { sha: newSha });
  };
  try {
    assert.equal(await latestHead('owner/repo'), newSha);
    assert.equal(calls, 3);
  } finally {
    globalThis.fetch = original;
  }
});

test('head resolution uses default branch and requires a full immutable SHA', async () => {
  const calls = [];
  const github = { async get(path) {
    calls.push(path);
    return { body: calls.length === 1 ? { default_branch: 'release/export' } : { sha: newSha } };
  }};
  assert.equal(await latestHead('owner/repo', github), newSha);
  assert.deepEqual(calls, ['/repos/owner/repo', '/repos/owner/repo/commits/release%2Fexport']);
  assert.throws(() => requireCommit('main'));
  await assert.rejects(() => latestHead('owner/repo', { get: async () => ({ body: {} }) }), /default branch/);
});

test('PoB resolves stable releases, not a moving default branch or prerelease', async () => {
  const calls = [];
  const github = { async get(path) {
    calls.push(path);
    return { body: calls.length === 1 ? { tag_name: 'v1.2.3', draft: false, prerelease: false } : { sha: newSha } };
  }};
  assert.deepEqual(await latestRelease('owner/repo', github), { tag: 'v1.2.3', commit: newSha });
  assert.deepEqual(calls, ['/repos/owner/repo/releases/latest', '/repos/owner/repo/commits/v1.2.3']);
  await assert.rejects(() => latestRelease('owner/repo', { get: async () => ({ body: { tag_name: 'v1.2.3', prerelease: true } }) }), /stable/);
});

test('review reports are deterministic, report moved tags, and never adopt a pin', () => {
  const dir = mkdtempSync(join(tmpdir(), 'upstream-review-'));
  try {
    const path = join(dir, 'report.json');
    const pinned = { tag: 'v1.2.3', commit: oldSha };
    const base = { repository: 'owner/repo', pinned, reason: 'Requires explicit review' };
    assert.equal(writeReviewSignal(path, { ...base, upstream: pinned }).status, 'unchanged');
    assert.ok(!existsSync(path));
    const upstream = { tag: pinned.tag, commit: newSha };
    assert.equal(writeReviewSignal(path, { ...base, upstream }).status, 'review-required');
    const report = readFileSync(path, 'utf8');
    assert.deepEqual(JSON.parse(report).pinned, pinned);
    assert.ok(JSON.parse(report).updateAvailable);
    writeReviewSignal(path, { ...base, upstream });
    assert.equal(readFileSync(path, 'utf8'), report);
    writeReviewSignal(path, { ...base, upstream: pinned });
    assert.equal(JSON.parse(readFileSync(path, 'utf8')).updateAvailable, false);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('a RePoE refresh cannot silently discard or rewrite frozen gameplay', () => {
  const old = { guide: { measurements: { level1: { nodes: [1] } }, pipeline: { pobRef: 'v1' } } };
  assert.doesNotThrow(() => assertFrozenBuilds(old, structuredClone(old)));
  assert.throws(() => assertFrozenBuilds(old, { guide: { pipeline: { pobRef: 'v1' } } }), /frozen gameplay/);
  assert.throws(() => assertFrozenBuilds(old, { guide: { ...old.guide, pipeline: { pobRef: 'v2' } } }), /frozen gameplay/);
});

test('RePoE artwork dependencies are compared using immutable raw file ids', async () => {
  const calls = [];
  const github = { async get(path) {
    calls.push(path);
    return { body: [
      { name: 'gems.json', type: 'file', sha: 'c'.repeat(40) },
      { name: 'base_items.json', type: 'file', sha: oldSha },
      { name: 'uniques.json', type: 'file', sha: newSha },
    ]};
  }};
  assert.deepEqual(await repoe1ArtInputs(oldSha, github), [oldSha, newSha]);
  assert.deepEqual(calls, ['/repos/repoe-fork/repoe-fork.github.io/contents/data?ref=' + oldSha]);
  await assert.rejects(() => repoe1ArtInputs(oldSha, { get: async () => ({ body: [] }) }), /full Git commit SHA/);
});

test('candidate stable releases cannot downgrade, retag or select prereleases', () => {
  assert.ok(newerStableTag('v2.69.0', 'v2.70.0'));
  assert.ok(newerStableTag('3.30.0', '3.30.1'));
  for (const tag of ['v2.69.0', 'v2.68.9', 'v2.70.0-rc1', 'main']) {
    assert.equal(newerStableTag('v2.69.0', tag), false);
  }
});
test('RePoE2 facts may change independently without restamping reviewed inputs', () => {
  const reviewed = { dataExport: '1.0.0', exportedVersionSha256: 'aaa', baseItemsSha256: 'bbb', itemClassesSha256: 'ccc' };
  assert.ok(reviewedRePoEInputsMatch({ ...reviewed, dataCommit: newSha, skillGemsSha256: 'new' }, reviewed));
  for (const field of Object.keys(reviewed)) {
    assert.equal(reviewedRePoEInputsMatch({ ...reviewed, [field]: 'changed' }, reviewed), false);
  }
});
test('planner candidate cannot lose mapped guide IDs or gem roles', () => {
  const before = { passives: { x: 42 }, ascendancies: {}, gems: { Spark: { skill: 'spark', support: 'support' } } };
  assert.doesNotThrow(() => assertPlannerCoverage(before, structuredClone(before)));
  assert.throws(() => assertPlannerCoverage(before, { ...before, passives: {} }), /lost/);
  assert.throws(() => assertPlannerCoverage(before, { ...before, gems: { Spark: { skill: 'spark' } } }), /lost/);
});
test('official asset candidates cannot widen inventory or change licensing notice', () => {
  const before = { notice: 'abc', assets: [{ path: 'one.png', mode: '100644', type: 'blob' }] };
  assert.ok(officialScopeMatches(before, structuredClone(before)));
  assert.equal(officialScopeMatches(before, { ...before, notice: 'new' }), false);
  assert.equal(officialScopeMatches(before, { ...before, assets: [...before.assets, { path: 'new.png', mode: '100644', type: 'blob' }] }), false);
});

test('current facts pin preserves reviewed client inputs', () => {
  const pin = JSON.parse(readFileSync(new URL('../../src/core/data/poe2-facts-pin.json', import.meta.url), 'utf8'));
  assert.ok(reviewedRePoEInputsMatch(pin));
});
