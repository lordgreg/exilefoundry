#!/usr/bin/env node

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { deflateSync, inflateSync } from 'node:zlib';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateAllocation, validateSourceFile, contract as treeContract } from '../tree/validate.mjs';
import { validateProgression } from '../tree/progression.mjs';
import { runOracle, contract as pobContract } from '../pob/oracle.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const experimentDir = join(root, 'src/poe2/builds/experiments');
const sourcePath = join(root, '.cache/poe2-spike/upstream/src/TreeData/0_5/tree.json');
const ringExperimentPath = join(experimentDir, 'spark-sorceress-ring-sustain-experiment.json');
const equipmentCandidatePath = join(experimentDir, 'spark-sorceress-strong-equipment-candidate.json');
const outputPath = join(experimentDir, 'spark-sorceress-optimized-strong-candidate.json');

const sourceResult = await validateSourceFile(sourcePath);
if (!sourceResult.valid) throw new Error(`Pinned tree failed validation: ${sourceResult.errors.join('; ')}`);
const source = sourceResult.source;
const ringExperiment = JSON.parse(readFileSync(ringExperimentPath, 'utf8'));
const equipmentCandidate = JSON.parse(readFileSync(equipmentCandidatePath, 'utf8'));

assert.equal(equipmentCandidate.pobCommit, pobContract.commit);
assert.equal(sourceResult.sha1.split('\0')[1], treeContract.source.blobSha1);

const checkpointConfig = {
  campaign: {
    id: 'campaign-level-42',
    kind: 'campaign',
    level: 42,
    levelMinusOneConvention: 41,
    targets: [38338, 34300, 3215, 3242, 41372],
  },
  endgame: {
    id: 'endgame-level-90',
    kind: 'endgame',
    level: 90,
    levelMinusOneConvention: 89,
    targets: [47635, 1603, 24120, 41372, 15408, 62841, 34717, 10192, 13748, 144, 49220, 10552, 22359, 2446, 7405, 38614],
  },
};

function decodeBuild(code) {
  return inflateSync(Buffer.from(code.replaceAll('-', '+').replaceAll('_', '/'), 'base64')).toString('utf8');
}

function normalizeDuplicateWandManaMod(xml, checkpoint) {
  const rate = checkpoint === 'campaign' ? 15 : 45;
  const line = `${rate}% increased Mana Regeneration Rate`;
  const occurrences = xml.split(line).length - 1;
  assert.equal(occurrences, 2, `${checkpoint} source should expose the duplicated wand mod for review`);
  const last = xml.lastIndexOf(line);
  return `${xml.slice(0, last)}${xml.slice(last + line.length)}`;
}

function encodeBuild(xml) {
  return deflateSync(Buffer.from(xml, 'utf8')).toString('base64').replaceAll('+', '-').replaceAll('/', '_');
}

function buildAdjacency() {
  const adjacency = new Map(Object.keys(source.nodes).map(id => [id, new Set()]));
  for (const { from, to } of source.edges) {
    if (!adjacency.has(from) || !adjacency.has(to)) continue;
    adjacency.get(from).add(to);
    adjacency.get(to).add(from);
  }
  return adjacency;
}

const adjacency = buildAdjacency();

function extendToTarget(allocated, target) {
  const targetId = String(target);
  if (!Object.hasOwn(source.nodes, targetId)) throw new Error(`Unknown target node ${targetId}`);
  const queue = [...allocated];
  const previous = new Map();
  const visited = new Set(queue);
  let found = false;

  while (queue.length > 0) {
    const current = queue.shift();
    if (current === targetId) {
      found = true;
      break;
    }
    for (const next of adjacency.get(current) ?? []) {
      if (visited.has(next)) continue;
      visited.add(next);
      previous.set(next, current);
      queue.push(next);
    }
  }
  if (!found) throw new Error(`No connected route from the current allocation to node ${targetId}`);

  const path = [targetId];
  while (previous.has(path[0])) path.unshift(previous.get(path[0]));
  for (const id of path) allocated.add(id);
}

function allocationFromSource(checkpoint) {
  const entry = ringExperiment.comparison.checkpoints.find(value => value.id === checkpoint.id);
  const profile = equipmentCandidate.profiles.find(value => value.checkpoint === checkpoint.id);
  assert.ok(entry?.after?.pobCode, `Missing prior ${checkpoint.id} PoB code`);
  assert.ok(profile, `Missing strong equipment profile for ${checkpoint.id}`);
  assert.equal(createHash('sha256').update(entry.after.pobCode).digest('hex'), profile.sourceCodeSha256);
  assert.equal(entry.after.inputSha256, profile.sourceInputSha256);

  const rawXml = decodeBuild(entry.after.pobCode);
  const xml = normalizeDuplicateWandManaMod(
    rawXml,
    checkpoint.id === checkpointConfig.campaign.id ? 'campaign' : 'endgame',
  );
  const match = xml.match(/<Spec\b[^>]*\bnodes="([^"]*)"[^>]*\/>/);
  assert.ok(match, `Missing tree allocation in ${checkpoint.id} PoB code`);
  const nodes = match[1].split(',').map(String).sort((a, b) => Number(a) - Number(b));
  assert.deepEqual(nodes.map(Number), [...entry.after.allocatedNodeIds].sort((a, b) => a - b));
  return {
    xml,
    rawXml,
    nodes,
    profile,
    historicalMetrics: entry.after.measurements,
    historicalCodeSha256: profile.sourceCodeSha256,
    historicalInputSha256: profile.sourceInputSha256,
  };
}

const base = {
  campaign: allocationFromSource(checkpointConfig.campaign),
  endgame: allocationFromSource(checkpointConfig.endgame),
};

const candidateNodes = {
  campaign: new Set(base.campaign.nodes),
  endgame: new Set(base.endgame.nodes),
};
for (const target of checkpointConfig.campaign.targets) extendToTarget(candidateNodes.campaign, target);
for (const id of candidateNodes.campaign) candidateNodes.endgame.add(id);
for (const target of checkpointConfig.endgame.targets) extendToTarget(candidateNodes.endgame, target);

function validateCheckpointAllocation(checkpoint, nodeIds) {
  const result = validateAllocation({
    class: 'Sorceress',
    ascendancy: null,
    nodes: [...nodeIds],
  }, source);
  if (!result.valid) throw new Error(`${checkpoint} allocation invalid: ${result.errors.join('; ')}`);
}

validateCheckpointAllocation('campaign', candidateNodes.campaign);
validateCheckpointAllocation('endgame', candidateNodes.endgame);

const progression = validateProgression({
  class: 'Sorceress',
  ascendancy: null,
  orderedCheckpoints: ['campaign', 'endgame'].map(checkpoint => ({
    id: checkpointConfig[checkpoint].id,
    kind: checkpointConfig[checkpoint].kind,
    allocatedNodeIds: [...candidateNodes[checkpoint]],
    weaponSetAssignments: [
      { weaponSet: 1, nodeIds: [] },
      { weaponSet: 2, nodeIds: [] },
    ],
  })),
}, source);
if (!progression.valid) throw new Error(`Spark progression invalid: ${progression.errors.join('; ')}`);
if ([...candidateNodes.campaign].some(id => !candidateNodes.endgame.has(id))) {
  throw new Error('Campaign allocation must be a subset of endgame');
}

function replaceNodes(xml, nodes) {
  const spec = /(<Spec\b[^>]*\bnodes=")([^"]*)("[^>]*\/>)/;
  assert.ok(spec.test(xml), 'Expected a Spec node-list in the source PoB code');
  return xml.replace(spec, `$1${[...nodes].sort((a, b) => Number(a) - Number(b)).join(',')}$3`);
}

function xmlHash(xml) {
  return createHash('sha256').update(xml, 'utf8').digest('hex');
}

function measure(checkpoint, variant) {
  const config = checkpointConfig[checkpoint];
  const isCandidate = variant === 'optimized';
  const xml = isCandidate
    ? replaceNodes(base[checkpoint].xml, candidateNodes[checkpoint])
    : base[checkpoint].xml;
  const expectedNodes = isCandidate ? candidateNodes[checkpoint] : new Set(base[checkpoint].nodes);
  const result = runOracle(xml);
  const returned = [...result.allocatedNodeIds].map(String).sort((a, b) => Number(a) - Number(b));
  const requested = [...expectedNodes].map(String).sort((a, b) => Number(a) - Number(b));

  if (result.errors.length || result.unsupportedMechanics.length) {
    throw new Error(`${checkpoint}/${variant} oracle diagnostics: ${JSON.stringify({
      errors: result.errors,
      unsupportedMechanics: result.unsupportedMechanics,
    })}`);
  }
  assert.deepEqual(returned, requested, `${checkpoint}/${variant} PoB2 allocation`);
  assert.ok(result.pointCounts.ordinary <= config.levelMinusOneConvention,
    `${checkpoint}/${variant} ordinary points exceed the authored level-minus-one convention`);
  assert.equal(result.pointCounts.ascendancy, 0, `${checkpoint}/${variant} unexpected ascendancy points`);
  assert.equal(result.pointCounts.weaponSet1, 0, `${checkpoint}/${variant} unexpected weapon-set 1 points`);
  assert.equal(result.pointCounts.weaponSet2, 0, `${checkpoint}/${variant} unexpected weapon-set 2 points`);

  const code = encodeBuild(xml);
  const metrics = result.metrics;
  const spark = result.gemRequirements.find(gem => gem.name === 'Spark');
  if (!spark) throw new Error(`${checkpoint}/${variant} Spark requirement missing`);
  const attributes = {
    strength: metrics.strength,
    dexterity: metrics.dexterity,
    intelligence: metrics.intelligence,
  };
  for (const gem of result.gemRequirements) {
    for (const [attribute, required] of Object.entries({
      strength: gem.str,
      dexterity: gem.dex,
      intelligence: gem.int,
    })) {
      if (attributes[attribute] < required) {
        throw new Error(`${checkpoint}/${variant} enabled gem ${gem.name} requires ${required} ${attribute}; has ${attributes[attribute]}`);
      }
    }
  }
  for (const item of result.equipmentRequirements) {
    if (item.level > config.level) {
      throw new Error(`${checkpoint}/${variant} equipment ${item.name} requires level ${item.level}; level ${config.level}`);
    }
    for (const [attribute, required] of Object.entries({
      strength: item.str,
      dexterity: item.dex,
      intelligence: item.int,
    })) {
      if (attributes[attribute] < required) {
        throw new Error(`${checkpoint}/${variant} equipment ${item.name} requires ${required} ${attribute}; has ${attributes[attribute]}`);
      }
    }
  }

  return {
    level: config.level,
    sourceEquipmentCheckpoint: config.id,
    inputXmlSha256: xmlHash(xml),
    inputSha256: result.inputSha256,
    pobCode: code,
    codeSha256: createHash('sha256').update(code).digest('hex'),
    allocatedNodeIds: result.allocatedNodeIds,
    pointCounts: result.pointCounts,
    authoredPointConvention: {
      ordinary: {
        model: 'authored-level-minus-one-not-a-point-budget',
        levelMinusOneValue: config.levelMinusOneConvention,
        used: result.pointCounts.ordinary,
        differenceFromConvention: config.levelMinusOneConvention - result.pointCounts.ordinary,
      },
      ascendancy: {
        used: result.pointCounts.ascendancy,
        modeledMaximum: 8,
        checkpointAvailability: 'not applicable; no ascendancy allocation in this candidate',
      },
      weaponSet: {
        set1: result.pointCounts.weaponSet1,
        set2: result.pointCounts.weaponSet2,
      },
    },
    allocatedNodes: result.allocatedNodes,
    equipment: base[checkpoint].profile.items,
    equipmentRequirements: result.equipmentRequirements,
    gemRequirements: result.gemRequirements,
    metrics,
    diagnostics: { errors: result.errors, unsupportedMechanics: result.unsupportedMechanics },
  };
}

const checkpoints = {};
for (const checkpoint of ['campaign', 'endgame']) {
  checkpoints[checkpoint] = {
    sourceBaseline: measure(checkpoint, 'baseline'),
    optimized: measure(checkpoint, 'optimized'),
  };
}

const report = {
  schemaVersion: 1,
  id: 'spark-sorceress-optimized-strong-candidate',
  status: 'uncalibrated-experiment',
  publication: 'draft-only; not eligible for signing or publication',
  game: 'poe2',
  gameVersion: pobContract.approval.gameVersion,
  pobVersion: pobContract.approval.pobVersion,
  pobCommit: pobContract.commit,
  treeSourceBlobSha1: treeContract.source.blobSha1,
  selectedCandidate: { class: 'Sorceress', ascendancy: null },
  sourceEvidence: {
    previousStrongEquipmentProfile: 'spark-sorceress-strong-equipment-candidate.json',
    previousTreeAndMeasurements: 'spark-sorceress-ring-sustain-experiment.json',
    equipmentProfilesAreCheckpointSpecific: true,
    previousMetricsAreNotReusedForOptimizedTree: true,
    historicalRawMeasurements: Object.fromEntries(['campaign', 'endgame'].map(checkpoint => [checkpoint, {
      codeSha256: base[checkpoint].historicalCodeSha256,
      inputSha256: base[checkpoint].historicalInputSha256,
      metrics: base[checkpoint].historicalMetrics,
    }])),
    inputNormalization: 'Removed the duplicated identical ManaRegeneration wand line from each historical XML input before fresh measurement. Pinned ModItem.lua places these lines in the same ManaRegeneration affix group; a duplicate same-item affix is not treated as an established playable item configuration.',
  },
  progression: {
    validator: 'scripts/poe2/tree/progression.mjs:validateProgression',
    valid: progression.valid,
    campaignIdsSubsetOfEndgame: [...candidateNodes.campaign].every(id => candidateNodes.endgame.has(id)),
    authoredRouteRequiresNodeRemovals: false,
  },
  pointAccountingModel: {
    authoredLevelMinusOneConvention: 'comparison convention only; weapon-set quest rewards are separately tracked, and game-available ordinary points remain unknown',
    countOracle: 'Pinned PoB2 PassiveSpec:CountAllocNodes; used includes weapon-set allocations, with ascendancy and each weapon-set count returned separately.',
    sourceFiles: ringExperiment.pointAccountingEvidence.sourceFiles,
  },
  checkpoints,
  comparisonDeltas: Object.fromEntries(['campaign', 'endgame'].map(checkpoint => {
    const baseline = checkpoints[checkpoint].sourceBaseline.metrics;
    const optimized = checkpoints[checkpoint].optimized.metrics;
    return [checkpoint, Object.fromEntries(Object.keys(baseline).map(key => [key, optimized[key] - baseline[key]]))];
  })),
  limitations: [
    'PoB2 outputs are modeled calculations, not gameplay or live-client observations.',
    'The exact prior measured equipment inputs are retained; item availability, legality, attainable rolls and acquisition are not established.',
    'No arbitrary calibration threshold, production gate, rating, or global-optimality claim is made.',
    'Ascendancy is not allocated; no trial availability claim is made.',
  ],
};

mkdirSync(experimentDir, { recursive: true });
writeFileSync(outputPath, `${JSON.stringify(report, null, 2)}\n`);
console.log(`Wrote ${outputPath}`);
