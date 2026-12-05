import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
import { validatePoe2Build } from './validate.mjs';

const ROOT = resolve(fileURLToPath(new URL('../../..', import.meta.url)));
const readJson = async (path: string) => JSON.parse(await readFile(resolve(ROOT, path), 'utf8'));
const schema = await readJson('src/poe2/builds/schema/build.schema.json');

for (const name of ['valid-campaign.json', 'valid-endgame.json']) {
  test(`accepts fixture shape: ${name}`, async () => {
    const seed = await readJson(`scripts/poe2/builds/fixtures/${name}`);
    assert.deepEqual(validatePoe2Build(seed, schema), { valid: true, errors: [] });
  });
}

test('models authored requirements without gate fields', async () => {
  const seed = await readJson('scripts/poe2/builds/fixtures/valid-endgame.json');
  seed.requirements = {
    attributes: [{ attribute: 'intelligence', amount: 0, appliesTo: 'Example skill' }],
    resources: [{ resource: 'Example resource', amount: 0, appliesTo: 'Example skill' }],
  };
  assert.deepEqual(validatePoe2Build(seed, schema), { valid: true, errors: [] });
});

for (const field of ['flasks', 'pantheon', 'bandit', 'tree']) {
  test(`rejects PoE 1-only field: ${field}`, async () => {
    const seed = await readJson('scripts/poe2/builds/fixtures/valid-campaign.json');
    seed[field] = [];
    const result = validatePoe2Build(seed, schema);
    assert.equal(result.valid, false);
    assert.match(result.errors.join(' '), new RegExp(field));
  });
}

test('rejects nested unknown properties', async () => {
  const seed = await readJson('scripts/poe2/builds/fixtures/valid-campaign.json');
  seed.progression[0].unknown = true;
  const result = validatePoe2Build(seed, schema);
  assert.equal(result.valid, false);
  assert.match(result.errors.join(' '), /unknown/i);
});

test('rejects malformed nested seed structures', async () => {
  const invalidSeeds = [
    (seed: any) => { seed.spirit.enabled = 'yes'; },
    (seed: any) => { seed.charms = [{ slot: 0, item: 'Example charm' }]; },
    (seed: any) => { seed.weaponSets[0].set = 3; },
    (seed: any) => { seed.skills[0].supports = ['Example support', 'Example support']; },
    (seed: any) => { seed.equipment = [{ slot: 'flask', item: 'Example flask' }]; },
    (seed: any) => { seed.ascendancy = ''; },
    (seed: any) => { seed.requirements.attributes = [{ attribute: 'int', amount: 0, appliesTo: 'Example' }]; },
    (seed: any) => { seed.requirements.resources = [{ resource: '', amount: -1, appliesTo: '' }]; },
    (seed: any) => { seed.progression[0].kind = 'act'; },
  ];
  for (const mutate of invalidSeeds) {
    const seed = await readJson('scripts/poe2/builds/fixtures/valid-campaign.json');
    mutate(seed);
    assert.equal(validatePoe2Build(seed, schema).valid, false);
  }
});

test('rejects classes and game versions outside the scoped production approval', async () => {
  const seed = await readJson('scripts/poe2/builds/fixtures/valid-campaign.json');
  seed.class = 'Marauder';
  seed.gameVersion = '0.5.5h';
  const result = validatePoe2Build(seed, schema);
  assert.equal(result.valid, false);
  assert.match(result.errors.join('\n'), /class.*must be equal to one of the allowed values/i);
  assert.match(result.errors.join('\n'), /gameVersion.*must be equal to constant/i);
});

test('validates ascendancy names and class pairings against the pinned PoE 2 tree', async () => {
  const seed = await readJson('scripts/poe2/builds/fixtures/valid-endgame.json');
  seed.class = 'Sorceress';
  seed.ascendancy = 'Stormweaver';
  assert.equal(validatePoe2Build(seed, schema).valid, true);

  for (const [className, ascendancy] of [
    ['Sorceress', 'Unknown Ascendancy'],
    ['Sorceress', 'Elementalist'],
    ['Witch', 'Stormweaver'],
  ]) {
    seed.class = className;
    seed.ascendancy = ascendancy;
    const result = validatePoe2Build(seed, schema);
    assert.equal(result.valid, false, `${className}/${ascendancy} should be rejected`);
  }
});

test('keeps schema ascendancy pairings aligned with the pinned tree registry', async () => {
  const tree = await readJson('src/generated/poe2/tree-geometry.json');
  const contract = await readJson('scripts/poe2/tree/contract.json');
  assert.equal(tree.gameVersion, schema.properties.gameVersion.const);
  assert.equal(tree.pobCommit, contract.source.commit);

  const pairings = Object.fromEntries(schema.allOf.map((rule: any) => [
    rule.if.properties.class.const,
    schema.$defs[rule.then.properties.ascendancy.$ref.split('/').at(-1)]
      .anyOf.find((variant: any) => variant.enum)?.enum,
  ]));
  const allAscendancies = new Set<string>();
  for (const classEntry of tree.classes) {
    const supported = classEntry.ascendancies.map((ascendancy: any) => ascendancy.name).sort();
    assert.deepEqual(pairings[classEntry.name]?.slice().sort(), supported, classEntry.name);
    supported.forEach((ascendancy: string) => allAscendancies.add(ascendancy));
    for (const ascendancy of supported) {
      const seed = await readJson('scripts/poe2/builds/fixtures/valid-campaign.json');
      seed.class = classEntry.name;
      seed.ascendancy = ascendancy;
      assert.equal(validatePoe2Build(seed, schema).valid, true, `${classEntry.name}/${ascendancy}`);
    }
  }
  assert.deepEqual(
    schema.$defs.ascendancy.anyOf.find((variant: any) => variant.enum)?.enum.slice().sort(),
    [...allAscendancies].sort(),
  );
});

test('returns validation errors for malformed progression entries', async () => {
  const seed = await readJson('scripts/poe2/builds/fixtures/valid-campaign.json');
  seed.progression = [null, 'not a step', 42, []];
  assert.doesNotThrow(() => validatePoe2Build(seed, schema));
  const result = validatePoe2Build(seed, schema);
  assert.equal(result.valid, false);
  assert.ok(result.errors.length > 0);
});

test('rejects missing and duplicate authored step IDs and invalid order', async () => {
  const seed = await readJson('scripts/poe2/builds/fixtures/invalid-progression.json');
  const result = validatePoe2Build(seed, schema);
  assert.equal(result.valid, false);
  assert.match(result.errors.join('\n'), /required property 'id'/i);
  assert.match(result.errors.join('\n'), /duplicate step id/);
  assert.match(result.errors.join('\n'), /expected 2 in authored sequence/);
});

test('never derives IDs from progression triggers', async () => {
  const seed = await readJson('scripts/poe2/builds/fixtures/valid-campaign.json');
  seed.progression[0].trigger = 'completely changed trigger';
  assert.equal(validatePoe2Build(seed, schema).valid, true);
  seed.progression[0].id = '';
  assert.equal(validatePoe2Build(seed, schema).valid, false);
});

test('rejects duplicate charm, equipment, and weapon-set slots', async () => {
  const seed = await readJson('scripts/poe2/builds/fixtures/valid-campaign.json');
  seed.charms = [
    { slot: 1, item: 'First charm' },
    { slot: 1, item: 'Second charm' },
  ];
  seed.weaponSets.push({ set: 1, mainHand: null, offHand: null });
  seed.equipment = [
    { slot: 'helmet', item: 'First helmet' },
    { slot: 'helmet', item: 'Second helmet' },
  ];
  const result = validatePoe2Build(seed, schema);
  assert.equal(result.valid, false);
  assert.match(result.errors.join('\n'), /charms: duplicate slot "1"/);
  assert.match(result.errors.join('\n'), /weaponSets: duplicate weapon set 1/);
  assert.match(result.errors.join('\n'), /equipment: duplicate slot "helmet"/);
});

test('allows two distinct ring slots and rejects duplicate ring slots', async () => {
  const seed = await readJson('scripts/poe2/builds/fixtures/valid-campaign.json');
  seed.equipment = [
    { slot: 'ring1', item: 'First ring' },
    { slot: 'ring2', item: 'Second ring' },
  ];
  assert.deepEqual(validatePoe2Build(seed, schema), { valid: true, errors: [] });

  seed.equipment[1].slot = 'ring1';
  const result = validatePoe2Build(seed, schema);
  assert.equal(result.valid, false);
  assert.match(result.errors.join('\n'), /equipment: duplicate slot "ring1"/);
});

test('allows distinct slot usage and valid set-2 and null skill references', async () => {
  const seed = await readJson('scripts/poe2/builds/fixtures/valid-campaign.json');
  seed.weaponSets = [
    { set: 1, mainHand: 'First weapon', offHand: null },
    { set: 2, mainHand: 'Second weapon', offHand: null },
  ];
  seed.skills = [
    { name: 'Set one skill', supports: [], weaponSet: 1 },
    { name: 'Set two skill', supports: [], weaponSet: 2 },
    { name: 'Unbound skill', supports: [], weaponSet: null },
  ];
  seed.charms = [
    { slot: 1, item: 'First charm' },
    { slot: 2, item: 'Second charm' },
  ];
  seed.equipment = [
    { slot: 'helmet', item: 'Helmet' },
    { slot: 'weaponSet1MainHand', item: 'First weapon' },
    { slot: 'weaponSet2MainHand', item: 'Second weapon' },
  ];
  const result = validatePoe2Build(seed, schema);
  assert.equal(result.valid, true, result.errors.join('\n'));
});

test('reports duplicate valid weapon-set declarations without misreporting valid set-2 usage', async () => {
  const seed = await readJson('scripts/poe2/builds/fixtures/valid-campaign.json');
  seed.weaponSets = [
    { set: 1, mainHand: null, offHand: null },
    { set: 1, mainHand: null, offHand: null },
    { set: 2, mainHand: null, offHand: null },
  ];
  seed.skills[0].weaponSet = 2;
  const result = validatePoe2Build(seed, schema);
  assert.equal(result.valid, false);
  assert.match(result.errors.join('\n'), /weaponSets: duplicate weapon set 1/);
  assert.doesNotMatch(result.errors.join('\n'), /skills: .*undeclared weapon set 2/);
});

test('leaves malformed slot values to schema validation instead of duplicate checks', async () => {
  const seed = await readJson('scripts/poe2/builds/fixtures/valid-campaign.json');
  seed.charms = [
    { slot: 'unknown', item: 'First charm' },
    { slot: 'unknown', item: 'Second charm' },
  ];
  seed.equipment = [
    { slot: 'not-a-slot', item: 'First item' },
    { slot: 'not-a-slot', item: 'Second item' },
  ];
  seed.weaponSets = [
    { set: '1', mainHand: null, offHand: null },
    { set: '1', mainHand: null, offHand: null },
  ];
  seed.skills[0].weaponSet = '2';
  const result = validatePoe2Build(seed, schema);
  assert.equal(result.valid, false);
  assert.match(result.errors.join('\n'), /charms\/0\/slot.*integer/i);
  assert.match(result.errors.join('\n'), /equipment\/0\/slot.*must be equal to one of the allowed values/i);
  assert.match(result.errors.join('\n'), /weaponSets\/0\/set.*must be integer/i);
  assert.match(result.errors.join('\n'), /skills\/0\/weaponSet.*must be equal to one of the allowed values/i);
  assert.doesNotMatch(result.errors.join('\n'), /charms: duplicate slot|equipment: duplicate slot|weaponSets: duplicate|undeclared weapon set/);
});

test('rejects skills and equipment referencing undeclared weapon sets', async () => {
  const seed = await readJson('scripts/poe2/builds/fixtures/valid-campaign.json');
  seed.weaponSets = [];
  seed.skills[0].weaponSet = 2;
  seed.equipment = [{ slot: 'weaponSet2MainHand', item: 'Example weapon' }];
  const result = validatePoe2Build(seed, schema);
  assert.equal(result.valid, false);
  assert.match(result.errors.join('\n'), /references undeclared weapon set 2/);
  assert.match(result.errors.join('\n'), /equipment: "weaponSet2MainHand" references undeclared weapon set 2/);
});
