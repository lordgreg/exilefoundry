#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { contract } from '../pob/oracle.mjs';
import { holdPipelineLock } from '../../builds/lock.mjs';
import { contract as treeContract } from '../tree/validate.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const DEFAULT_SOURCE = resolve(ROOT, '.cache/poe2-spike/upstream');
const DEFAULT_OUTPUT = resolve(ROOT, 'src/generated/poe2/builds/patch-facts.json');
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const gitBlobSha1 = (bytes) => createHash('sha1')
  .update(`blob ${bytes.length}\0`)
  .update(bytes)
  .digest('hex');

function command(source, args) {
  return execFileSync('git', args, { cwd: source, encoding: 'utf8' }).trim();
}

export function createPoe2PatchFacts({
  source = process.env.POB2_SOURCE ?? DEFAULT_SOURCE,
  expectedTreeBlobSha1 = treeContract.source.blobSha1,
  validateGit = true,
} = {}) {
  const treePath = treeContract.source.path;
  const gemsPath = 'src/Data/Gems.lua';
  if (validateGit) {
    const revision = command(source, ['rev-parse', 'HEAD']);
    if (revision !== contract.commit) {
      throw new Error(`PoB2 source revision mismatch: expected ${contract.commit}, found ${revision}`);
    }
    const dirty = command(source, ['status', '--porcelain', '--untracked-files=all']);
    if (dirty) throw new Error('PoB2 source checkout must be clean before generating patch facts');
  }

  let tree;
  let gems;
  try {
    tree = readFileSync(join(source, treePath));
    gems = readFileSync(join(source, gemsPath));
  } catch (error) {
    throw new Error(`Cannot read pinned PoB2 patch inputs from ${source}: ${error.message}`);
  }
  const treeBlobSha1 = gitBlobSha1(tree);
  if (treeBlobSha1 !== expectedTreeBlobSha1) {
    throw new Error(`pinned PoB2 passive tree mismatch: expected ${expectedTreeBlobSha1}, found ${treeBlobSha1}`);
  }

  const facts = {
    schemaVersion: 1,
    game: 'poe2',
    gameVersion: contract.approval.gameVersion,
    pobVersion: contract.approval.pobVersion,
    pobCommit: contract.commit,
    tree: {
      path: treePath,
      blobSha1: treeBlobSha1,
      byteLength: tree.length,
      sha256: sha256(tree),
    },
    gems: {
      path: gemsPath,
      sha256: sha256(gems),
    },
  };
  return { ...facts, patchHash: sha256(JSON.stringify(facts)) };
}

export function validatePoe2PatchFacts(facts) {
  if (!facts || facts.schemaVersion !== 1 || facts.game !== 'poe2' ||
      facts.gameVersion !== contract.approval.gameVersion ||
      facts.pobVersion !== contract.approval.pobVersion || facts.pobCommit !== contract.commit ||
      facts.tree?.path !== treeContract.source.path ||
      facts.tree?.blobSha1 !== treeContract.source.blobSha1 ||
      facts.tree?.byteLength !== treeContract.source.byteLength ||
      !/^[a-f0-9]{64}$/.test(facts.tree?.sha256 ?? '') ||
      facts.gems?.path !== 'src/Data/Gems.lua' ||
      !/^[a-f0-9]{64}$/.test(facts.gems?.sha256 ?? '') ||
      !/^[a-f0-9]{64}$/.test(facts.patchHash ?? '')) {
    return false;
  }
  const { patchHash, ...hashableFacts } = facts;
  return sha256(JSON.stringify(hashableFacts)) === patchHash;
}

export function writePoe2PatchFacts({
  source,
  outputPath = DEFAULT_OUTPUT,
  validateGit = true,
} = {}) {
  const facts = createPoe2PatchFacts({ source, validateGit });
  if (!validatePoe2PatchFacts(facts)) throw new Error('Generated PoE 2 patch facts failed validation');
  writeFileSync(outputPath, `${JSON.stringify(facts, null, 2)}\n`);
  return facts;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    holdPipelineLock('poe2:builds:patch-facts', { game: 'poe2' });
    const facts = writePoe2PatchFacts({
      outputPath: process.env.POE2_PATCH_FACTS_OUTPUT ?? DEFAULT_OUTPUT,
    });
    console.log(`PoE 2 patch facts: ${facts.gameVersion} / ${facts.pobVersion} ${facts.patchHash}`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
