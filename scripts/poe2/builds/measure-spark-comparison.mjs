#!/usr/bin/env node

import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { contract as treeContract, validateAllocation, validateSourceFile } from '../tree/validate.mjs';
import { validateProgression } from '../tree/progression.mjs';
import { runOracle, contract } from '../pob/oracle.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const experimentDir = join(root, 'src/poe2/builds/experiments');
const sourcePath = join(root, '.cache/poe2-spike/upstream/src/TreeData/0_5/tree.json');
const baselineFile = join(experimentDir, 'spark-sorceress-tree-37-iteration.json');
const priorTreeMeasurementFile = join(experimentDir, 'spark-sorceress-combined-measurements.json');
const outputFile = join(experimentDir, 'spark-sorceress-validated-comparison-measurements.json');
const baselineArtifact = JSON.parse(readFileSync(baselineFile, 'utf8'));
const priorMeasurements = JSON.parse(readFileSync(priorTreeMeasurementFile, 'utf8'));
const sourceResult = await validateSourceFile(sourcePath);
if (!sourceResult.valid) throw new Error(`Pinned tree failed validation: ${sourceResult.errors.join('; ')}`);
const source = sourceResult.source;

const campaignId = 'campaign-level-42';
const endgameId = 'endgame-level-90';
const className = 'Sorceress';
const ascendancy = 'Chronomancer';
const ascendancyInternalId = 'Sorceress2';
const priorCandidate = priorMeasurements.find(result => result.candidateId === 'chronomancer-path');
if (!priorCandidate) throw new Error('No prior PoB-returned Chronomancer allocation found');

const baseline = {
  campaign: baselineArtifact.oracleReport.checkpoints.find(checkpoint => checkpoint.id === campaignId),
  endgame: baselineArtifact.oracleReport.checkpoints.find(checkpoint => checkpoint.id === endgameId),
};
const allocations = {
  baseline: {
    campaign: baseline.campaign.allocatedNodeIds,
    endgame: baseline.endgame.allocatedNodeIds,
  },
  treeOnly: {
    campaign: priorCandidate.campaign.allocatedNodeIds,
    endgame: priorCandidate.endgame.allocatedNodeIds,
  },
};

function assertAllocation(nodes, selectedAscendancy, label) {
  const result = validateAllocation({
    class: className,
    ascendancy: selectedAscendancy,
    nodes: nodes.map(String),
  }, source);
  if (!result.valid) throw new Error(`${label} topology invalid: ${result.errors.join('; ')}`);
}

for (const state of ['baseline', 'treeOnly']) {
  for (const checkpoint of ['campaign', 'endgame']) {
    assertAllocation(allocations[state][checkpoint],
      state === 'baseline' ? null : ascendancy,
      `${state}/${checkpoint}`);
  }
}

function validateSequence(allocation, selectedAscendancy) {
  return validateProgression({
    class: className,
    ascendancy: selectedAscendancy,
    orderedCheckpoints: [
      { id: campaignId, kind: 'campaign', allocatedNodeIds: allocation.campaign, weaponSetAssignments: [{ weaponSet: 1, nodeIds: [] }, { weaponSet: 2, nodeIds: [] }] },
      { id: endgameId, kind: 'endgame', allocatedNodeIds: allocation.endgame, weaponSetAssignments: [{ weaponSet: 1, nodeIds: [] }, { weaponSet: 2, nodeIds: [] }] },
    ],
  }, source);
}
const baselineProgression = validateSequence(allocations.baseline, null);
const progression = validateSequence(allocations.treeOnly, ascendancy);
if (!baselineProgression.valid) throw new Error(`Baseline progression invalid: ${baselineProgression.errors.join('; ')}`);
if (!progression.valid) throw new Error(`Tree progression invalid: ${progression.errors.join('; ')}`);

const specs = {
  campaign: { level: 42, gemLevel: 10, enemyLevel: 40, levelMinusOneConvention: 41 },
  endgame: { level: 90, gemLevel: 20, enemyLevel: 90, levelMinusOneConvention: 89 },
};

function encodeBuild(xml) {
  return deflateSync(xml).toString('base64').replaceAll('+', '-').replaceAll('/', '_');
}

function makeXml(checkpoint, state) {
  const { level, gemLevel, enemyLevel } = specs[checkpoint];
  const isCombined = state === 'combined';
  const nodes = state === 'baseline' ? allocations.baseline[checkpoint] : allocations.treeOnly[checkpoint];
  const asc = state === 'baseline' ? 'ascendClassName="None"' : `ascendClassName="${ascendancy}"`;
  const ascTree = state === 'baseline' ? 'ascendClassId="0"' : `ascendClassId="${ascendancyInternalId}"`;
  const items = [];
  const slots = [];
  const wand = checkpoint === 'campaign'
    ? 'Siphoning Wand\n+1 to Level of all Spell Skills'
    : `Frigid Wand\n+3 to Level of all Spell Skills${isCombined ? '\n45% increased Mana Regeneration Rate' : ''}`;
  items.push(`<Item id="4">Rarity: MAGIC\n${wand}</Item>`);
  slots.push('<Slot name="Weapon 1" itemId="4"/>');
  items.push('<Item id="1">Rarity: MAGIC\nLapis Amulet\n+50 to Intelligence</Item>');
  slots.push('<Slot name="Amulet" itemId="1"/>');
  if (checkpoint === 'endgame') {
    items.push('<Item id="2">Rarity: MAGIC\nSapphire Ring\n+40 to Intelligence</Item>');
    items.push('<Item id="3">Rarity: MAGIC\nRuby Ring\n+40 to Intelligence</Item>');
    slots.push('<Slot name="Ring 1" itemId="2"/>', '<Slot name="Ring 2" itemId="3"/>');
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<PathOfBuilding2>
  <Build viewMode="TREE" className="${className}" characterLevelAutoMode="false" targetVersion="0_1" mainSocketGroup="1" ${asc} level="${level}"/>
  <Skills activeSkillSet="1"><SkillSet id="1"><Skill mainActiveSkillCalcs="1" mainActiveSkill="1" enabled="true">
    <Gem count="1" variantId="Spark" nameSpec="Spark" level="${gemLevel}" quality="0" skillId="SparkPlayer" enableGlobal1="true" gemId="Metadata/Items/Gems/SkillGemSpark" enabled="true"/>
    <Gem count="1" variantId="RapidCastingSupport" nameSpec="Rapid Casting I" level="1" quality="0" skillId="SupportRapidCastingPlayer" enableGlobal1="true" gemId="Metadata/Items/Gems/SupportGemArcaneTempo" enabled="true"/>
    <Gem count="1" variantId="ControlledDestructionSupport" nameSpec="Controlled Destruction" level="1" quality="0" skillId="SupportControlledDestructionPlayer" enableGlobal1="true" gemId="Metadata/Items/Gems/SupportGemControlledDestruction" enabled="true"/>
  </Skill></SkillSet></Skills>
  <Items activeItemSet="1">${items.join('')}<ItemSet id="1" title="Default">${slots.join('')}</ItemSet></Items>
  <Tree activeSpec="1"><Spec nodes="${nodes.join(',')}" treeVersion="0_5" classId="7" classInternalId="7" ${ascTree} masteryEffects=""/></Tree>
  <Config activeConfigSet="1"><ConfigSet id="1"><Input number="${enemyLevel}" name="enemyLevel"/><Input string="Boss" name="enemyIsBoss"/></ConfigSet></Config>
</PathOfBuilding2>`;
}

function assertCompleteMeasurement(result, checkpoint, state, expectedNodes) {
  if (result.errors.length || result.unsupportedMechanics.length) {
    throw new Error(`${state}/${checkpoint} oracle diagnostics: ${JSON.stringify({ errors: result.errors, unsupported: result.unsupportedMechanics })}`);
  }
  if (JSON.stringify(result.allocatedNodeIds) !== JSON.stringify([...expectedNodes].sort((a, b) => a - b))) {
    throw new Error(`${state}/${checkpoint} allocation was altered by PoB2: requested ${expectedNodes.length}, returned ${result.allocatedNodeIds.length}`);
  }
  for (const key of ['life', 'energyShield', 'ehp', 'physicalMaxHit', 'fireResist', 'coldResist', 'lightningResist', 'chaosResist', 'strength', 'dexterity', 'intelligence', 'hitDps', 'spirit', 'unreservedSpirit', 'manaRegen', 'manaSpendRate']) {
    if (!Number.isFinite(result.metrics[key])) throw new Error(`${state}/${checkpoint} missing finite ${key}`);
  }
  const globalOrdinary = result.pointCounts.globalOrdinary ??
    result.pointCounts.ordinary - result.pointCounts.weaponSet1 - result.pointCounts.weaponSet2;
  if (result.pointCounts.ascendancy > 8 || globalOrdinary > specs[checkpoint].levelMinusOneConvention) {
    throw new Error(`${state}/${checkpoint} exceeds the authored level-minus-one comparison convention: ${JSON.stringify(result.pointCounts)}`);
  }
}

const states = ['baseline', 'treeOnly', 'combined'];
const results = {};
for (const checkpoint of ['campaign', 'endgame']) {
  results[checkpoint] = {};
  for (const state of states) {
    const xml = makeXml(checkpoint, state);
    const result = runOracle(xml);
    const expectedNodes = state === 'baseline' ? allocations.baseline[checkpoint] : allocations.treeOnly[checkpoint];
    assertCompleteMeasurement(result, checkpoint, state, expectedNodes);
    const equipment = [
      {
        slot: 'weaponSet1MainHand',
        base: checkpoint === 'campaign' ? 'Siphoning Wand' : 'Frigid Wand',
        requirements: checkpoint === 'campaign' ? { level: 11, intelligence: 23 } : { level: 45, intelligence: 80 },
        modifiers: [
          checkpoint === 'campaign' ? '+1 to Level of all Spell Skills' : '+3 to Level of all Spell Skills',
          ...(checkpoint === 'endgame' && state === 'combined' ? ['45% increased Mana Regeneration Rate'] : []),
        ],
      },
      { slot: 'amulet', base: 'Lapis Amulet', requirements: { level: 8 }, modifiers: ['+50 Intelligence'] },
      ...(checkpoint === 'endgame' ? [
        { slot: 'ring1', base: 'Sapphire Ring', requirements: { level: 12 }, modifiers: ['+40 Intelligence'] },
        { slot: 'ring2', base: 'Ruby Ring', requirements: { level: 8 }, modifiers: ['+40 Intelligence'] },
      ] : []),
    ];
    for (const item of equipment) {
      if (item.requirements.level > specs[checkpoint].level ||
          (item.requirements.intelligence ?? 0) > result.metrics.intelligence) {
        throw new Error(`${state}/${checkpoint} fails ${item.base} requirements`);
      }
    }
    results[checkpoint][state] = {
      inputXmlSha256: createHash('sha256').update(xml).digest('hex'),
      pobCode: encodeBuild(xml),
      codeSha256: createHash('sha256').update(encodeBuild(xml)).digest('hex'),
      inputSha256: result.inputSha256,
      allocatedNodeIds: result.allocatedNodeIds,
      allocatedNodes: result.allocatedNodes,
      pointCounts: result.pointCounts,
      authoredPointConvention: {
        ordinary: {
          model: 'authored-level-minus-one-not-a-point-budget',
          levelMinusOneValue: specs[checkpoint].levelMinusOneConvention,
          differenceFromConvention: specs[checkpoint].levelMinusOneConvention - (result.pointCounts.globalOrdinary ??
            result.pointCounts.ordinary - result.pointCounts.weaponSet1 - result.pointCounts.weaponSet2),
        },
        ascendancy: {
          modeledMaximum: 8,
          differenceFromModeledMaximum: 8 - result.pointCounts.ascendancy,
          checkpointAvailability: 'unknown; lab/trial completion is not established by this experiment',
        },
        weaponSetPoints: {
          allocatedSet1: result.pointCounts.weaponSet1,
          allocatedSet2: result.pointCounts.weaponSet2,
          questRewardsAtCheckpoint: 'not established',
        },
      },
      weaponSetAssignments: result.weaponSetAssignments,
      equipment,
      gemRequirements: result.gemRequirements,
      metrics: result.metrics,
      errors: result.errors,
      unsupportedMechanics: result.unsupportedMechanics,
    };
  }
}

for (const checkpoint of ['campaign', 'endgame']) {
  if (JSON.stringify(results[checkpoint].treeOnly.allocatedNodeIds) !== JSON.stringify(results[checkpoint].combined.allocatedNodeIds)) {
    throw new Error(`${checkpoint}: tree-only and combined allocations differ`);
  }
}

function metricDeltas(from, to) {
  return Object.fromEntries(Object.keys(from).map(key => [key, to[key] - from[key]]));
}

const report = {
  schemaVersion: 1,
  id: 'spark-sorceress-validated-comparison-measurements',
  status: 'uncalibrated-experiment',
  game: 'poe2',
  gameVersion: contract.approval.gameVersion,
  pobVersion: contract.approval.pobVersion,
  pobCommit: contract.commit,
  treeSourceBlobSha1: treeContract.source.blobSha1,
  selectedCandidate: { class: className, ascendancy, ascendancyInternalId },
  variants: {
    baseline: 'Original connected regular allocation; no ascendancy; scenario Siphoning/Frigid Wand (+1/+3 spell levels), Lapis Amulet, and endgame Intelligence rings.',
    treeOnly: 'Exact Chronomancer allocation returned by PoB2 for the prior experiment, with the same equipment as baseline.',
    combined: 'Exact same allocation and equipment as tree-only, plus 45% increased Mana Regeneration Rate on the endgame Frigid Wand.',
  },
  progression: {
    validator: 'scripts/poe2/tree/progression.mjs:validateProgression',
    baselineValid: baselineProgression.valid,
    treeOnlyValid: progression.valid,
    campaignIdsSubsetOfEndgame: allocations.treeOnly.campaign.every(id => allocations.treeOnly.endgame.includes(id)),
    topologyEvidence: 'scripts/poe2/tree/validate.mjs:validateAllocation against pinned tree source',
    authoredRouteRequiresNodeRemovals: false,
  },
  comparisonDeltas: Object.fromEntries(['campaign', 'endgame'].map(checkpoint => {
    const values = results[checkpoint];
    return [checkpoint, {
      treeOnlyMinusBaseline: metricDeltas(values.baseline.metrics, values.treeOnly.metrics),
      combinedMinusTreeOnly: metricDeltas(values.treeOnly.metrics, values.combined.metrics),
    }];
  })),
  pointAccountingModel: {
    authoredLevelMinusOneConvention: 'comparison convention only; not the PoB2 EstimatePlayerProgress result or a verified game pool',
    ascendancy: 'CountAllocNodes reports used ascendancy points separately; pinned maximum is 8. Availability at the checkpoint is not inferred without trial-completion evidence.',
    countOracle: 'Pinned PassiveSpec:CountAllocNodes used includes weapon-set allocations; global ordinary spend is derived by subtracting both weapon-set counts. Ascendancy counts are separate.',
    estimateOracle: 'Pinned Build:EstimatePlayerProgress minimum-level/UI estimate reproduced separately by scripts/poe2/tree/points.mjs; not a game-rule legality validator.',
  },
  sources: {
    baseline: 'spark-sorceress-tree-37-iteration.json allocation and checkpoint identity; inputs are freshly remeasured here with its scenario equipment.',
    candidateAllocation: 'Only the returned Chronomancer allocatedNodeIds from the preliminary invalid-input run spark-sorceress-combined-measurements.json are used as a seed; its metrics are discarded. The selected IDs are checked for connectivity/progression and freshly remeasured exactly.',
    oldArtifactsPreserved: true,
  },
  checkpoints: results,
  limitations: [
    'Modeled PoB2 results only; no item availability, attainable roll, quest/trial completion, live-client legality, or gameplay quality claim.',
    'Ascendancy point capacity is reported separately from ordinary points; checkpoint availability remains unestablished.',
    'All results remain uncalibrated draft evidence and do not authorize production gates, ratings, signing, or publication.',
  ],
};

mkdirSync(experimentDir, { recursive: true });
writeFileSync(outputFile, `${JSON.stringify(report, null, 2)}\n`);
console.log(`Wrote ${outputFile}`);
