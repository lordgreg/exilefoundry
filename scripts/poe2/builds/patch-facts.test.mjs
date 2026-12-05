import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { contract } from '../pob/oracle.mjs';
import { createPoe2PatchFacts, validatePoe2PatchFacts } from './patch-facts.mjs';
import { pipelineLockPath } from '../../builds/lock.mjs';

const gitBlobHash = (bytes) => createHash('sha1')
  .update(`blob ${bytes.length}\0`)
  .update(bytes)
  .digest('hex');

async function fixture() {
  const root = await mkdtemp(join(tmpdir(), 'poe2-patch-facts-'));
  const source = join(root, 'source');
  const treePath = join(source, 'src/TreeData/0_5/tree.json');
  const gemsPath = join(source, 'src/Data/Gems.lua');
  await mkdir(join(source, 'src/TreeData/0_5'), { recursive: true });
  await mkdir(join(source, 'src/Data'), { recursive: true });
  const tree = Buffer.from('{"classes":[],"nodes":{},"groups":{}}');
  await writeFile(treePath, tree);
  await writeFile(gemsPath, 'return { fixture = true }\n');
  return { root, source, treePath, gemsPath, tree };
}

test('patch facts hash scoped PoB2 inputs deterministically', async () => {
  const value = await fixture();
  try {
    const facts = createPoe2PatchFacts({
      source: value.source,
      expectedTreeBlobSha1: gitBlobHash(value.tree),
      validateGit: false,
    });
    const again = createPoe2PatchFacts({
      source: value.source,
      expectedTreeBlobSha1: gitBlobHash(value.tree),
      validateGit: false,
    });

    assert.deepEqual(facts, again);
    assert.equal(facts.game, 'poe2');
    assert.equal(facts.gameVersion, '0.5.0');
    assert.equal(facts.pobVersion, 'v0.23.1');
    assert.equal(facts.pobCommit, contract.commit);
    assert.equal(facts.tree.blobSha1, gitBlobHash(value.tree));
    assert.match(facts.gems.sha256, /^[a-f0-9]{64}$/);
    assert.match(facts.patchHash, /^[a-f0-9]{64}$/);
  } finally {
    await rm(value.root, { recursive: true, force: true });
  }
});

test('patch facts reject a passive tree that differs from the pin', async () => {
  const value = await fixture();
  try {
    assert.throws(
      () => createPoe2PatchFacts({ source: value.source, validateGit: false }),
      /pinned PoB2 passive tree mismatch/,
    );
  } finally {
    await rm(value.root, { recursive: true, force: true });
  }
});

test('PoE 2 pipeline locks are game-scoped without moving the PoE 1 lock', () => {
  const root = '/repo';
  assert.equal(pipelineLockPath('poe1', root), '/repo/.cache/builds/pipeline.lock');
  assert.equal(pipelineLockPath('poe2', root), '/repo/.cache/poe2-builds/pipeline.lock');
  assert.throws(() => pipelineLockPath('other', root), /unsupported build-pipeline game/);
});

test('committed patch facts validate and any input-hash drift is rejected', () => {
  const facts = JSON.parse(readFileSync(
    new URL('../../../src/generated/poe2/builds/patch-facts.json', import.meta.url),
    'utf8',
  ));
  assert.equal(validatePoe2PatchFacts(facts), true);
  assert.equal(validatePoe2PatchFacts({
    ...facts,
    gems: { ...facts.gems, sha256: '0'.repeat(64) },
  }), false);
});
