import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { contract } from '../pob/oracle.mjs';

const root = resolve(import.meta.dirname, '../../..');
const experimentPath = resolve(root, 'src/poe2/builds/experiments/spark-sorceress-skill-equipment-progression.json');
const sourcePath = resolve(root, 'src/poe2/builds/experiments/spark-sorceress-wand-only.json');

// Canonical pinned patch hash from the PoB2 0.5.0 oracle contract pin.
const CANONICAL_PATCH_HASH = '846e6b9bd3176da6864c0abf5e74259cb6108f194b388ba52fa361e246c35aa7';

test('Spark skill/equipment progression experiment marks availability unknown, stays out of the passive tree, and binds modeled metrics to the source variant verification checkpoints', async () => {
  const experiment = JSON.parse(await readFile(experimentPath, 'utf8'));
  const source = JSON.parse(await readFile(sourcePath, 'utf8'));

  assert.equal(experiment.status, 'uncalibrated-experiment');
  assert.equal(experiment.gameVersion, '0.5.0');
  assert.equal(experiment.pobVersion, 'v0.23.1');
  // Oracle contract pin (lightweight; no PoB2 call is made).
  assert.equal(experiment.pobCommit, contract.commit, 'experiment PoB commit must match the oracle contract');

  // The experiment deliberately stays out of the passive tree.
  assert.deepEqual(experiment.scope.out, [
    'passive tree allocations and point-budget legality',
    'respec legality',
    'quest/vendor/drop/market item availability',
    'attainable item roll values',
    'live-client behavior and gameplay quality',
  ]);
  assert.deepEqual(experiment.progression.map(({ id }) => id), [
    'campaign-level-42',
    'endgame-level-90',
  ]);
  assert.deepEqual(experiment.progression.map(({ kind }) => kind), ['campaign', 'endgame']);

  // Source variant verification checkpoints, keyed by checkpoint id.
  const sourceCheckpoints = new Map(
    (source.variant.verification.checkpoints ?? []).map((c) => [c.id, c]),
  );

  for (const checkpoint of experiment.progression) {
    // Every checkpoint documents the gem, its supports, and its attribute requirement.
    assert.equal(checkpoint.gem.name, 'Spark');
    assert(Array.isArray(checkpoint.gem.supports) && checkpoint.gem.supports.length > 0);
    assert(checkpoint.gem.supports.includes('Rapid Casting I'));
    assert(checkpoint.gem.supports.includes('Controlled Destruction'));
    assert.equal(checkpoint.gem.attributeRequirement.attribute, 'intelligence');
    assert(Number.isFinite(checkpoint.gem.attributeRequirement.amount));

    // Every checkpoint documents equipment slots and modeled metrics.
    assert(Array.isArray(checkpoint.equipment) && checkpoint.equipment.length > 0);
    for (const slot of checkpoint.equipment) {
      assert(['weaponSet1MainHand', 'amulet', 'ring1', 'ring2'].includes(slot.slot));
      assert(typeof slot.base === 'string' && slot.base.length > 0);
      assert(Array.isArray(slot.modifiers) && slot.modifiers.length > 0);
      // Equipment notes must mark availability unknown, never assert it.
      assert.match(slot.notes, /availability/);
      assert.match(slot.notes, /not claimed/);
      assert(!slot.notes.includes('available'), `${checkpoint.id}/${slot.slot} must not assert availability`);
    }
    assert(checkpoint.modeledMetrics && typeof checkpoint.modeledMetrics === 'object');
    for (const [metric, value] of Object.entries(checkpoint.modeledMetrics)) {
      assert(Number.isFinite(value), `${checkpoint.id}: ${metric} must be a finite number`);
    }

    // Bind exact modeled metric values to the source variant.verification.checkpoints
    // entry for this checkpoint id, including checkpoint id, codeSha256 and inputSha256.
    const sourceCheckpoint = sourceCheckpoints.get(checkpoint.id);
    assert(sourceCheckpoint, `${checkpoint.id}: missing source variant verification checkpoint`);
    assert.equal(sourceCheckpoint.id, checkpoint.id);
    assert.match(sourceCheckpoint.codeSha256, /^[a-f0-9]{64}$/, `${checkpoint.id}: source codeSha256 must be canonical`);
    assert.match(sourceCheckpoint.inputSha256, /^[a-f0-9]{64}$/, `${checkpoint.id}: source inputSha256 must be canonical`);
    const metricBindings = {
      hitDps: 'hitDps',
      intelligence: 'intelligence',
      manaCost: 'manaCost',
      manaUnreserved: 'manaUnreserved',
      life: 'life',
      speed: 'speed',
    };
    for (const [metric, sourceKey] of Object.entries(metricBindings)) {
      assert.equal(
        checkpoint.modeledMetrics[metric],
        sourceCheckpoint.measurements[sourceKey],
        `${checkpoint.id}: modeled ${metric} must equal source variant verification measurement ${sourceKey}`,
      );
    }

    // No passive tree / point-budget / respec fields may appear in a checkpoint.
    assert.equal(checkpoint.tree, undefined, `${checkpoint.id}: must not carry tree allocations`);
    assert.equal(checkpoint.pointBudget, undefined, `${checkpoint.id}: must not carry point-budget claims`);
    assert.equal(checkpoint.respec, undefined, `${checkpoint.id}: must not carry respec claims`);

    // Item modifier parsing claims are deliberately absent: the source variant verification
    // checkpoints carry no itemModParsing fields, parser diagnostics were not retained, and
    // no independent PoB2 call was made (the PoB2 slot is owned by the coordinator).
    assert.equal(checkpoint.itemModParsing, undefined, `${checkpoint.id}: must not carry unsupported itemModParsing claims`);
  }

  // Campaign Intelligence requirement is 65; endgame is 157.
  const campaign = experiment.progression[0];
  const endgame = experiment.progression[1];
  assert.equal(campaign.gem.level, 10);
  assert.equal(campaign.gem.attributeRequirement.amount, 65);
  assert.equal(campaign.modeledMetrics.intelligence, 65);
  assert.equal(endgame.gem.level, 20);
  assert.equal(endgame.gem.attributeRequirement.amount, 157);
  assert.equal(endgame.modeledMetrics.intelligence, 165);

  // Campaign uses a Siphoning Wand (+1 spell skills); endgame uses a Frigid Wand (+3 spell skills).
  const campaignWand = campaign.equipment.find(({ slot }) => slot === 'weaponSet1MainHand');
  const endgameWand = endgame.equipment.find(({ slot }) => slot === 'weaponSet1MainHand');
  assert.equal(campaignWand.base, 'Siphoning Wand');
  assert(campaignWand.modifiers.some((m) => m.includes('+1 to Level of all Spell Skills')));
  assert.equal(endgameWand.base, 'Frigid Wand');
  assert(endgameWand.modifiers.some((m) => m.includes('+3 to Level of all Spell Skills')));

  // Availability is explicitly unknown for all four channels and every listed item.
  const availability = experiment.availability;
  assert.equal(availability.quest.split('—')[0].trim(), 'unknown');
  assert.equal(availability.vendor.split('—')[0].trim(), 'unknown');
  assert.equal(availability.drop.split('—')[0].trim(), 'unknown');
  assert.equal(availability.market.split('—')[0].trim(), 'unknown');
  assert(Array.isArray(availability.appliesTo) && availability.appliesTo.length > 0);
  for (const item of ['Siphoning Wand', 'Frigid Wand', 'Lapis Amulet', 'Sapphire Ring', 'Ruby Ring']) {
    assert(availability.appliesTo.includes(item), `${item} must be listed in availability.appliesTo`);
  }

  // Evidence is bounded and explicitly uncalibrated; provenance names the variant verification
  // section, pins the canonical patch hash, and records the source-file SHA256.
  assert.equal(experiment.evidence.measurementStatus.split('—')[0].trim(), 'uncalibrated');
  assert.equal(experiment.evidence.patchHash, CANONICAL_PATCH_HASH, 'evidence patch hash must match the canonical pinned patch hash');
  assert.match(experiment.evidence.sourceFileSha256, /^[a-f0-9]{64}$/);
  const expectedSourceFileSha256 = createHash('sha256').update(await readFile(sourcePath)).digest('hex');
  assert.equal(experiment.evidence.sourceFileSha256, expectedSourceFileSha256, 'evidence sourceFileSha256 must match the actual source file');
  assert(experiment.evidence.source.includes('variant.verification.checkpoints'), 'evidence provenance must name the variant verification section');

  // Limits re-state the availability boundary.
  assert(experiment.limits.some((limit) => /availability|acquisition|roll values/i.test(limit)));
  assert(experiment.limits.some((limit) => /passive tree/i.test(limit)));
  assert(experiment.limits.some((limit) => /publication|rating|gate/i.test(limit)));
});
