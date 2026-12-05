#!/usr/bin/env node

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { deflateSync, inflateSync } from 'node:zlib';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateAllocation, validateSourceFile, contract as treeContract } from '../tree/validate.mjs';
import { validateProgression } from '../tree/progression.mjs';
import { runOracle, contract as pobContract } from '../pob/oracle.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const experimentDir = join(root, 'src/poe2/builds/experiments');
const sourcePath = join(root, '.cache/poe2-spike/upstream/src/TreeData/0_5/tree.json');
const reportPath = join(experimentDir, 'spark-sorceress-optimized-strong-candidate.json');
const outputPath = join(experimentDir, 'spark-sorceress-ascendancy-comparison.json');
const sourceResult = await validateSourceFile(sourcePath);
if (!sourceResult.valid) throw new Error(sourceResult.errors.join('; '));
assert.equal(sourceResult.sha1.split('\0')[1], treeContract.source.blobSha1);
const source = sourceResult.source;
const candidate = JSON.parse(readFileSync(reportPath, 'utf8'));
const adjacency = new Map(Object.keys(source.nodes).map(id => [id, new Set()]));
for (const { from, to } of source.edges) {
  adjacency.get(from)?.add(to);
  adjacency.get(to)?.add(from);
}

const profiles = {
  Chronomancer: {
    classId: 'Sorceress2',
    root: 22147,
    campaign: [1579, 18678, 43128, 54194],
    endgame: [1579, 10731, 18678, 27990, 42035, 43128, 50219, 54194],
  },
  Stormweaver: {
    classId: 'Sorceress1',
    root: 40721,
    campaign: [64789, 65413, 49759, 13673],
    endgame: [64789, 65413, 49759, 13673, 12488, 44484, 42522, 49189],
  },
};

function decode(code) {
  return inflateSync(Buffer.from(code.replaceAll('-', '+').replaceAll('_', '/'), 'base64')).toString('utf8');
}

function encode(xml) {
  return deflateSync(Buffer.from(xml, 'utf8')).toString('base64').replaceAll('+', '-').replaceAll('/', '_');
}

function addAscendancyPath(nodeIds, target, ascendancy) {
  const allowed = new Set(Object.entries(source.nodes)
    .filter(([, node]) => node.ascendancyName === ascendancy)
    .map(([id]) => id));
  const queue = [...nodeIds].filter(id => allowed.has(id));
  const previous = new Map();
  const visited = new Set(queue);
  while (queue.length) {
    const current = queue.shift();
    if (current === String(target)) {
      const path = [current];
      while (previous.has(path[0])) path.unshift(previous.get(path[0]));
      path.forEach(id => nodeIds.add(id));
      return;
    }
    for (const next of adjacency.get(current) ?? []) {
      if (!allowed.has(next) || visited.has(next)) continue;
      visited.add(next);
      previous.set(next, current);
      queue.push(next);
    }
  }
  throw new Error(`No ${ascendancy} ascendancy path to ${target}`);
}

function makeAscendancyInput(checkpoint, ascendancy) {
  const baseline = candidate.checkpoints[checkpoint].optimized;
  const profile = profiles[ascendancy];
  const xml = decode(baseline.pobCode);
  const match = xml.match(/<Spec\b([^>]*)nodes="([^"]*)"([^>]*)\/>/);
  assert.ok(match, `${checkpoint} optimized source needs a PoB2 Spec`);
  const nodeIds = new Set(match[2].split(','));
  nodeIds.add(String(profile.root));
  const targets = profile[checkpoint];
  for (const target of targets) addAscendancyPath(nodeIds, target, ascendancy);
  const validated = validateAllocation({ class: 'Sorceress', ascendancy, nodes: [...nodeIds] }, source);
  if (!validated.valid) throw new Error(`${checkpoint}/${ascendancy}: ${validated.errors.join('; ')}`);

  const attributes = `${match[1]}nodes="${[...nodeIds].sort((a, b) => Number(a) - Number(b)).join(',')}"${match[3]}`;
  const withClass = attributes.replace(/ascendClassId="[^"]*"/, `ascendClassId="${profile.classId}"`);
  const updatedSpec = `<Spec${withClass}/>`;
  const inputXml = xml.replace(match[0], updatedSpec);
  return { inputXml, nodeIds: [...nodeIds].map(Number).sort((a, b) => a - b), targets };
}

function measure(checkpoint, ascendancy) {
  const { inputXml, nodeIds, targets } = makeAscendancyInput(checkpoint, ascendancy);
  const result = runOracle(inputXml);
  assert.deepEqual([...result.allocatedNodeIds].sort((a, b) => a - b), nodeIds);
  if (result.errors.length || result.unsupportedMechanics.length) {
    throw new Error(`${checkpoint}/${ascendancy}: ${JSON.stringify({
      errors: result.errors,
      unsupportedMechanics: result.unsupportedMechanics,
    })}`);
  }
  const code = encode(inputXml);
  return {
    ascendancy,
    selectedAscendancyNodeIds: targets,
    allocatedNodeIds: result.allocatedNodeIds,
    allocatedNodes: result.allocatedNodes,
    pointCounts: result.pointCounts,
    gemRequirements: result.gemRequirements,
    equipmentRequirements: result.equipmentRequirements,
    metrics: result.metrics,
    diagnostics: { errors: result.errors, unsupportedMechanics: result.unsupportedMechanics },
    inputSha256: result.inputSha256,
    inputXmlSha256: createHash('sha256').update(inputXml).digest('hex'),
    pobCode: code,
    codeSha256: createHash('sha256').update(code).digest('hex'),
  };
}

const checkpoints = {};
for (const checkpoint of ['campaign', 'endgame']) {
  checkpoints[checkpoint] = {
    currentOptimized: candidate.checkpoints[checkpoint].optimized,
    ascendancies: Object.fromEntries(Object.keys(profiles).map(ascendancy => [
      ascendancy,
      measure(checkpoint, ascendancy),
    ])),
  };
}

for (const ascendancy of Object.keys(profiles)) {
  const progression = validateProgression({
    class: 'Sorceress',
    ascendancy,
    orderedCheckpoints: ['campaign', 'endgame'].map(checkpoint => ({
      id: checkpoint,
      kind: checkpoint,
      allocatedNodeIds: checkpoints[checkpoint].ascendancies[ascendancy].allocatedNodeIds,
      weaponSetAssignments: [
        { weaponSet: 1, nodeIds: [] },
        { weaponSet: 2, nodeIds: [] },
      ],
    })),
  }, source);
  if (!progression.valid) throw new Error(`${ascendancy} progression: ${progression.errors.join('; ')}`);
  checkpoints.endgame.ascendancies[ascendancy].progressionValid = progression.valid;
}

const report = {
  schemaVersion: 1,
  id: 'spark-sorceress-optimized-ascendancy-comparison',
  status: 'uncalibrated-experiment',
  publication: 'draft-only; not eligible for signing or publication',
  gameVersion: pobContract.approval.gameVersion,
  pobVersion: pobContract.approval.pobVersion,
  pobCommit: pobContract.commit,
  treeSourceBlobSha1: treeContract.source.blobSha1,
  baseline: 'spark-sorceress-optimized-strong-candidate.json; preserved unchanged',
  preferredCandidate: {
    class: 'Sorceress',
    ascendancy: 'Chronomancer',
    rationale: 'Higher modeled hit DPS than Stormweaver at both checkpoints, with equal modeled EHP, 75% elemental resistances, and mana regeneration above spend. Stormweaver retains a modest mana-regeneration advantage.',
    evidence: 'docs/poe2/spark-sorceress-candidate.md',
  },
  trialAvailability: 'Modeled ascendancy allocations demonstrate only PoB2 capacity. The 4-point campaign and 8-point endgame selections do not establish that the required trials are available or completed at those checkpoints.',
  selectionRationale: 'Compare the prior Chronomancer route with a targeted Stormweaver route. Prefer balanced modeled damage, sustain and defense; do not select by DPS alone.',
  checkpoints,
};
writeFileSync(outputPath, `${JSON.stringify(report, null, 2)}\n`);
console.log(`Wrote ${outputPath}`);
