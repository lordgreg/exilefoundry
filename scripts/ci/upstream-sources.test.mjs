import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { assertFrozenBuilds, latestHead, latestRelease, repoe1ArtInputs, requireCommit, sources, writeReviewSignal } from './upstream-sources.mjs';

const oldSha = 'a'.repeat(40);
const newSha = 'b'.repeat(40);

test('source adapters enumerate each actual upstream and isolate allowed paths', () => {
  assert.deepEqual(sources.map(source => source.id), [
    'repoe1', 'repoe2', 'ggg-poe1-passive', 'ggg-poe1-atlas', 'ggg-poe2-passive', 'pob1', 'pob2', 'market-poe1', 'market-poe2',
  ]);
  assert.ok(sources.every(source => typeof source.run === 'function'));
  assert.ok(sources.every(source => [...source.paths, ...source.dirs].every(path => !/^src\/builds-poe[12]/.test(path))));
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
