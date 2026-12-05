#!/usr/bin/env node
// Measure Spark Sorceress passive-tree optimization candidates using PoB2 oracle

import { deflateSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runOracle } from '../pob/oracle.mjs';

const moduleDir = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(moduleDir, '../../..');

function encodeBuild(xml) {
  return deflateSync(xml).toString('base64').replaceAll('+', '-').replaceAll('/', '_');
}

function createCampaignXML(ascendancyName, ascendancyInternalId, ascendancyNodes) {
  const baseNodes = [
    1755, 1826, 2254, 2732, 3823, 4203, 4739, 6686, 9485, 13769, 18845,
    22314, 29502, 29695, 30346, 39037, 41965, 42736, 43736, 44871, 47307,
    51184, 54447, 55807, 56216, 60685
  ];
  const allNodes = [...baseNodes, ...(ascendancyNodes ?? [])].sort((a, b) => a - b).join(',');

  return `<?xml version="1.0" encoding="UTF-8"?>
<PathOfBuilding2>
  <Build viewMode="TREE" className="Sorceress" characterLevelAutoMode="false" targetVersion="0_1" mainSocketGroup="1" ascendClassName="${ascendancyName}" level="42"/>
  <Skills activeSkillSet="1">
    <SkillSet id="1">
      <Skill mainActiveSkillCalcs="1" mainActiveSkill="1" enabled="true">
        <Gem count="1" variantId="Spark" nameSpec="Spark" level="10" quality="0" skillId="SparkPlayer" enableGlobal1="true" gemId="Metadata/Items/Gems/SkillGemSpark" enabled="true"/>
        <Gem count="1" variantId="RapidCastingSupport" nameSpec="Rapid Casting I" level="1" quality="0" skillId="SupportRapidCastingPlayer" enableGlobal1="true" gemId="Metadata/Items/Gems/SupportGemArcaneTempo" enabled="true"/>
        <Gem count="1" variantId="ControlledDestructionSupport" nameSpec="Controlled Destruction" level="1" quality="0" skillId="SupportControlledDestructionPlayer" enableGlobal1="true" gemId="Metadata/Items/Gems/SupportGemControlledDestruction" enabled="true"/>
      </Skill>
    </SkillSet>
  </Skills>
  <Items activeItemSet="1"><Item id="4">Rarity: MAGIC
Siphoning Wand
+1 to Level of all Spell Skills</Item><Item id="1">Rarity: MAGIC
Lapis Amulet
+50 to Intelligence</Item><ItemSet id="1" title="Default"><Slot name="Weapon 1" itemId="4"/><Slot name="Amulet" itemId="1"/></ItemSet></Items>
  <Tree activeSpec="1">
    <Spec nodes="${allNodes}" treeVersion="0_5" classId="7" classInternalId="7" ascendClassId="${ascendancyInternalId}" masteryEffects=""/>
  </Tree>
  <Config activeConfigSet="1">
    <ConfigSet id="1">
      <Input number="40" name="enemyLevel"/>
      <Input string="Boss" name="enemyIsBoss"/>
    </ConfigSet>
  </Config>
</PathOfBuilding2>`;
}

function createEndgameXML(ascendancyName, ascendancyInternalId, ascendancyNodes) {
  const baseNodes = [
    1755, 1826, 2254, 2732, 3823, 4203, 4739, 6686, 9485, 11672, 13769, 16790,
    18845, 22314, 22691, 22821, 29502, 29695, 30346, 36302, 39037, 41965, 42736,
    43736, 44871, 47307, 51184, 54447, 55807, 56216, 57110, 59603, 59636, 60685,
    61027, 62159, 65393
  ];
  const allNodes = [...baseNodes, ...ascendancyNodes].sort((a, b) => a - b).join(',');

  return `<?xml version="1.0" encoding="UTF-8"?>
<PathOfBuilding2>
  <Build viewMode="TREE" className="Sorceress" characterLevelAutoMode="false" targetVersion="0_1" mainSocketGroup="1" ascendClassName="${ascendancyName}" level="90"/>
  <Skills activeSkillSet="1">
    <SkillSet id="1">
      <Skill mainActiveSkillCalcs="1" mainActiveSkill="1" enabled="true">
        <Gem count="1" variantId="Spark" nameSpec="Spark" level="20" quality="0" skillId="SparkPlayer" enableGlobal1="true" gemId="Metadata/Items/Gems/SkillGemSpark" enabled="true"/>
        <Gem count="1" variantId="RapidCastingSupport" nameSpec="Rapid Casting I" level="1" quality="0" skillId="SupportRapidCastingPlayer" enableGlobal1="true" gemId="Metadata/Items/Gems/SupportGemArcaneTempo" enabled="true"/>
        <Gem count="1" variantId="ControlledDestructionSupport" nameSpec="Controlled Destruction" level="1" quality="0" skillId="SupportControlledDestructionPlayer" enableGlobal1="true" gemId="Metadata/Items/Gems/SupportGemControlledDestruction" enabled="true"/>
      </Skill>
    </SkillSet>
  </Skills>
  <Items activeItemSet="1"><Item id="4">Rarity: MAGIC
Frigid Wand
+3 to Level of all Spell Skills</Item><Item id="1">Rarity: MAGIC
Lapis Amulet
+50 to Intelligence</Item><Item id="2">Rarity: MAGIC
Sapphire Ring
+40 to Intelligence</Item><Item id="3">Rarity: MAGIC
Ruby Ring
+40 to Intelligence</Item><ItemSet id="1" title="Default"><Slot name="Weapon 1" itemId="4"/><Slot name="Amulet" itemId="1"/><Slot name="Ring 1" itemId="2"/><Slot name="Ring 2" itemId="3"/></ItemSet></Items>
  <Tree activeSpec="1">
    <Spec nodes="${allNodes}" treeVersion="0_5" classId="7" classInternalId="7" ascendClassId="${ascendancyInternalId}" masteryEffects=""/>
  </Tree>
  <Config activeConfigSet="1">
    <ConfigSet id="1">
      <Input number="90" name="enemyLevel"/>
      <Input string="Boss" name="enemyIsBoss"/>
    </ConfigSet>
  </Config>
</PathOfBuilding2>`;
}

const candidates = [
  {
    id: 'stormweaver-path',
    ascendancy: 'Stormweaver',
    ascendancyInternalId: 'Sorceress1',
    campaignAscendancyNodes: [29398, 12488, 38578],
    endgameAscendancyNodes: [40721, 64789, 65413, 49759, 13673, 12488, 44484, 29398, 38578, 49189, 18849]
  },
  {
    id: 'chronomancer-path',
    ascendancy: 'Chronomancer',
    ascendancyInternalId: 'Sorceress2',
    campaignAscendancyNodes: [22147, 54194, 1579, 18678, 43128],
    endgameAscendancyNodes: [22147, 54194, 1579, 18678, 43128, 10731, 50219, 27990, 42035]
  },
  {
    id: 'disciple-of-varashta-path',
    ascendancy: 'Disciple of Varashta',
    ascendancyInternalId: 'Sorceress3',
    campaignAscendancyNodes: [8305, 9843, 56783, 30265, 35880],
    endgameAscendancyNodes: [8305, 9843, 56783, 13289, 32705, 34207, 30265, 35880, 23265, 43426, 36109]
  }
];

async function measureCandidate(candidate) {
  console.log(`\n=== Measuring ${candidate.id} (${candidate.ascendancy}) ===`);

  // Campaign
  const campaignXML = createCampaignXML(candidate.ascendancy, candidate.ascendancyInternalId, candidate.campaignAscendancyNodes);
  const campaignCode = encodeBuild(campaignXML);
  console.log(`Campaign code: ${campaignCode.substring(0, 50)}...`);

  const campaignResult = runOracle(campaignXML);
  console.log(`Campaign measurements:`, campaignResult.metrics);

  // Endgame
  const endgameXML = createEndgameXML(candidate.ascendancy, candidate.ascendancyInternalId, candidate.endgameAscendancyNodes);
  const endgameCode = encodeBuild(endgameXML);
  console.log(`Endgame code: ${endgameCode.substring(0, 50)}...`);

  const endgameResult = runOracle(endgameXML);
  console.log(`Endgame measurements:`, endgameResult.metrics);

  return {
    candidateId: candidate.id,
    ascendancy: candidate.ascendancy,
    campaign: {
      pobCode: campaignCode,
      codeSha256: createHash('sha256').update(campaignCode).digest('hex'),
      inputSha256: campaignResult.inputSha256,
      measurements: campaignResult.metrics,
      allocatedNodeIds: campaignResult.allocatedNodeIds,
      weaponSetAssignments: campaignResult.weaponSetAssignments,
      gemRequirements: campaignResult.gemRequirements,
      errors: campaignResult.errors,
      unsupportedMechanics: campaignResult.unsupportedMechanics
    },
    endgame: {
      pobCode: endgameCode,
      codeSha256: createHash('sha256').update(endgameCode).digest('hex'),
      inputSha256: endgameResult.inputSha256,
      measurements: endgameResult.metrics,
      allocatedNodeIds: endgameResult.allocatedNodeIds,
      weaponSetAssignments: endgameResult.weaponSetAssignments,
      gemRequirements: endgameResult.gemRequirements,
      errors: endgameResult.errors,
      unsupportedMechanics: endgameResult.unsupportedMechanics
    }
  };
}

async function main() {
  if (!process.env.SPARK_MEASUREMENTS_OUTPUT) {
    throw new Error('Set SPARK_MEASUREMENTS_OUTPUT to a new path; the historical tree-only measurement file is protected');
  }
  const outputPath = resolve(ROOT, process.env.SPARK_MEASUREMENTS_OUTPUT);
  if (outputPath === join(ROOT, 'src/poe2/builds/experiments/spark-sorceress-passive-optimization-measurements.json')) {
    throw new Error('Refusing to overwrite the historical tree-only measurement file');
  }
  const results = [];

  for (const candidate of candidates) {
    try {
      const result = await measureCandidate(candidate);
      results.push(result);
    } catch (error) {
      console.error(`Failed to measure ${candidate.id}:`, error.message);
      results.push({ candidateId: candidate.id, error: error.message });
    }
  }

  // Write results
  const outputDir = join(ROOT, 'src/poe2/builds/experiments');
  mkdirSync(outputDir, { recursive: true });
  writeFileSync(outputPath, JSON.stringify(results, null, 2) + '\n');

  console.log(`\nResults written to ${outputPath}`);

  // Print summary
  console.log('\n=== SUMMARY ===');
  for (const result of results) {
    if (result.error) {
      console.log(`${result.candidateId}: ERROR - ${result.error}`);
      continue;
    }
    console.log(`${result.candidateId} (${result.ascendancy}):`);
    console.log(`  Campaign: DPS=${result.campaign.measurements.hitDps}, Life=${result.campaign.measurements.life}, EHP=${result.campaign.measurements.ehp}, ManaRegen=${result.campaign.measurements.manaRegen}, ManaSpend=${result.campaign.measurements.manaSpendRate}`);
    console.log(`  Endgame:  DPS=${result.endgame.measurements.hitDps}, Life=${result.endgame.measurements.life}, EHP=${result.endgame.measurements.ehp}, ManaRegen=${result.endgame.measurements.manaRegen}, ManaSpend=${result.endgame.measurements.manaSpendRate}`);
  }
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
