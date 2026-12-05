import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { contract as oracleContract } from '../pob/oracle.mjs';
import { loadPoe2TreeSource, buildTreeSourceFromGeometry } from '../tree/geometry-source.mjs';
import { contract as treeContract, validateSourceStructure } from '../tree/validate.mjs';
import {
  matchesAuthoredIdentity,
  productionLegalityBlockers,
  validateMeasuredTreeEvidence,
  validateMeasuredCharacterRequirements,
  validateMeasuredSkillSupports,
  verifyPoe2Seeds,
} from './verify.mjs';

const ROOT = resolve(fileURLToPath(new URL('../../..', import.meta.url)));
const sha256 = (value) => createHash('sha256').update(value).digest('hex');

test('PoE 2 verification rejects gem and equipment level or attribute shortfalls', () => {
  const args = {
    file: 'spark.json',
    step: { id: 'level-10' },
    level: 10,
    metrics: { strength: 7, dexterity: 7, intelligence: 15, unreservedSpirit: 100 },
    gemRequirements: [
      { name: 'Spark', str: 0, dex: 0, int: 21, requiredLevel: 10, support: false },
    ],
    equipmentRequirements: [
      { name: 'Lapis Amulet', str: 0, dex: 0, int: 0, level: 8 },
    ],
  };
  assert.throws(
    () => validateMeasuredCharacterRequirements(args),
    /Spark requires 21 intelligence; character has 15/,
  );
  assert.throws(
    () => validateMeasuredCharacterRequirements({ ...args, level: 9, metrics: { ...args.metrics, intelligence: 25 } }),
    /Spark requires character level 10; character is level 9/,
  );
  assert.throws(
    () => validateMeasuredCharacterRequirements({ ...args, metrics: { ...args.metrics, intelligence: 25 }, equipmentRequirements: [{ ...args.equipmentRequirements[0], int: 26 }] }),
    /Lapis Amulet requires 26 intelligence; character has 25/,
  );
  assert.doesNotThrow(
    () => validateMeasuredCharacterRequirements({ ...args, metrics: { ...args.metrics, intelligence: 25 } }),
  );
});
const LIFECYCLE_SEED_PATH = join(ROOT, 'src/poe2/builds/seeds/spark-sorceress-chronomancer-draft.json');
const LIFECYCLE_INPUT_PATH = join(ROOT, 'src/poe2/builds/verification-inputs/spark-sorceress-chronomancer-draft.json');
const EVIDENCE_SIDECAR_PATH = join(ROOT, 'src/poe2/builds/experiments/spark-sorceress-corrected-candidate-evidence.json');

async function prepareDraftBundle(mutateSeed) {
  const temp = await mkdtemp(join(tmpdir(), 'poe2-draft-verify-'));
  const seedsDir = join(temp, 'seeds');
  const inputsDir = join(temp, 'inputs');
  const reportsDir = join(temp, 'reports');
  await mkdir(seedsDir);
  await mkdir(inputsDir);
  const seed = JSON.parse(await readFile(LIFECYCLE_SEED_PATH, 'utf8'));
  mutateSeed?.(seed);
  const seedBytes = Buffer.from(`${JSON.stringify(seed)}\n`);
  const inputBytes = await readFile(LIFECYCLE_INPUT_PATH);
  const evidence = JSON.parse(await readFile(EVIDENCE_SIDECAR_PATH, 'utf8'));
  await writeFile(join(seedsDir, 'spark-sorceress-chronomancer-draft.json'), seedBytes);
  await writeFile(join(inputsDir, 'spark-sorceress-chronomancer-draft.json'), inputBytes);
  const checkCode = (code) => {
    const codeSha256 = sha256(code);
    const stage = Object.keys(evidence.measurements)
      .find((name) => evidence.measurements[name].codeSha256 === codeSha256);
    if (!stage) throw new Error(`No recorded oracle fixture for code ${codeSha256}`);
      const measured = evidence.measurements[stage];
      const authoredSupportNames = new Set(seed.skills.flatMap(({ supports }) => supports));
      return {
      class: 'Sorceress',
      ascendancy: 'Chronomancer',
      tree: '0_5',
      level: stage === 'campaign' ? 42 : 90,
      metrics: measured.metrics,
      pointCounts: measured.pointCounts,
      pointModifiers: {
        extraPoints: 0,
        extraWeaponSetPoints: 0,
        weaponSetPassivePoints: 0,
      },
      allocatedNodeIds: measured.allocatedNodeIds,
      weaponSetAssignments: measured.weaponSetAssignments,
        gemRequirements: measured.gemRequirements.map((gem) => ({
          ...gem,
          level: gem.name === 'Spark' ? (stage === 'campaign' ? 10 : 20) : 1,
          requiredLevel: stage === 'campaign' ? 0 : (gem.name === 'Spark' ? 90 : 0),
          support: authoredSupportNames.has(gem.name),
          compatibleSkills: authoredSupportNames.has(gem.name) ? ['Spark'] : [],
        })),
      equipmentRequirements: measured.equipmentRequirements,
      inputSha256: measured.inputSha256,
      exportedCodeSha256: measured.codeSha256,
    };
  };
  return { temp, seedsDir, inputsDir, reportsDir, seed, inputBytes, checkCode };
}
const SPARK_SEED = 'spark-sorceress-chronomancer-draft.json';
const sparkSeed = JSON.parse(await readFile(join(ROOT, 'src/poe2/builds/seeds', SPARK_SEED), 'utf8'));
const sparkReport = JSON.parse(await readFile(join(ROOT, 'src/poe2/builds/verification', SPARK_SEED), 'utf8'));
const SPARK_GUIDE_SEED = 'spark-sorceress-chronomancer-guide-draft.json';
const sparkGuideSeed = JSON.parse(await readFile(join(ROOT, 'src/poe2/builds/seeds', SPARK_GUIDE_SEED), 'utf8'));
const sparkGuideReport = JSON.parse(await readFile(join(ROOT, 'src/poe2/builds/verification', SPARK_GUIDE_SEED), 'utf8'));
const sparkMeasured = sparkReport.checkpoints.map(({ allocatedNodeIds, weaponSetAssignments }) => ({
  allocatedNodeIds,
  weaponSetAssignments,
}));
const approvedContract = { ...oracleContract.approval, commit: oracleContract.commit };
const tree = loadPoe2TreeSource({ approval: approvedContract });
const emptyWeaponSets = () => [
  { weaponSet: 1, nodeIds: [] },
  { weaponSet: 2, nodeIds: [] },
];

// Small synthetic source view for topology/progression fail-closed tests. It
// mirrors the production shapes without reading committed geometry or PoB.
const fixtureTree = {
  classes: [{
    name: 'Sorceress',
    ascendancies: [
      { id: 'Chronomancer', name: 'Chronomancer' },
      { id: 'Stormweaver', name: 'Stormweaver' },
    ],
  }],
  nodes: {
    1: { classesStart: ['Sorceress'], connections: [{ id: '2' }, { id: '3' }] },
    2: { connections: [{ id: '1' }, { id: '4' }] },
    3: { connections: [{ id: '1' }] },
    4: { ascendancyName: 'Chronomancer', connections: [{ id: '2' }] },
    5: { ascendancyName: 'Stormweaver', connections: [{ id: '1' }] },
    99: { connections: [] },
  },
  groups: {},
};
const fixtureSource = validateSourceStructure(fixtureTree, {
  source: treeContract.source,
  counts: { classes: 1, nodes: 6, rootEdges: 1 },
}).source;
const fixtureSeed = (progression = [{
  id: 'campaign-level-42', order: 1, kind: 'campaign',
}]) => ({ class: 'Sorceress', ascendancy: 'Chronomancer', progression });
const fixtureCheckpoint = (allocatedNodeIds, weaponSetAssignments = emptyWeaponSets()) => ({
  allocatedNodeIds,
  weaponSetAssignments,
});

if (!tree.valid) throw new Error(`Pinned PoE 2 tree geometry is invalid: ${tree.errors.join('; ')}`);

test('normalizes PoB2 no-ascendancy identity to the authored null', () => {
  assert.equal(matchesAuthoredIdentity({
    class: 'Sorceress',
    ascendancy: 'None',
    tree: '0_5',
  }, {
    class: 'Sorceress',
    ascendancy: null,
  }), true);
});

test('verification rejects checkpoint code that differs from the authored step code', async () => {
  const temp = await mkdtemp(join(tmpdir(), 'poe2-verify-'));
  try {
    const seedsDir = join(temp, 'seeds');
    const inputsDir = join(temp, 'inputs');
    const reportsDir = join(temp, 'reports');
    await mkdir(seedsDir);
    await mkdir(inputsDir);
    const seed = JSON.parse(await readFile(join(ROOT, 'scripts/poe2/builds/fixtures/valid-campaign.json'), 'utf8'));
    for (const step of seed.progression) {
      step.expectedNodeIds = [1];
      step.expectedWeaponSetAssignments = [
        { weaponSet: 1, nodeIds: [] },
        { weaponSet: 2, nodeIds: [] },
      ];
      step.pobCode = 'authored-code';
    }
    await writeFile(join(seedsDir, `${seed.id}.json`), JSON.stringify(seed));
    await writeFile(join(inputsDir, `${seed.id}.json`), JSON.stringify({
      checkpoints: seed.progression.map((step) => ({
        id: step.id,
        pobCode: 'different-code',
      })),
    }));

    await assert.rejects(
      verifyPoe2Seeds({ seedsDir, inputsDir, reportsDir }),
      /verification code must exactly match the authored progression code/,
    );
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

test('verification fails clearly when the configured seeds directory is missing', async () => {
  const temp = await mkdtemp(join(tmpdir(), 'poe2-verify-'));
  try {
    await assert.rejects(
      verifyPoe2Seeds({
        seedsDir: join(temp, 'no-seeds'),
        inputsDir: join(temp, 'no-inputs'),
        reportsDir: join(temp, 'reports'),
      }),
      /PoE 2 seed directory does not exist/,
    );
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

test('verification fails clearly when the configured seeds directory is empty', async () => {
  const temp = await mkdtemp(join(tmpdir(), 'poe2-verify-'));
  try {
    const seedsDir = join(temp, 'seeds');
    await mkdir(seedsDir);
    await assert.rejects(
      verifyPoe2Seeds({ seedsDir, inputsDir: join(temp, 'inputs'), reportsDir: join(temp, 'reports') }),
      /No PoE 2 build seeds found/,
    );
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

test('verifier rejects missing and unsupported lifecycle classifications before filtering', async () => {
  const temp = await mkdtemp(join(tmpdir(), 'poe2-verify-lifecycle-'));
  try {
    const seedsDir = join(temp, 'seeds');
    await mkdir(seedsDir);
    for (const lifecycle of [undefined, 'preview']) {
      const seed = JSON.parse(await readFile(join(ROOT, 'scripts/poe2/builds/fixtures/valid-campaign.json'), 'utf8'));
      if (lifecycle === undefined) delete seed.lifecycle;
      else seed.lifecycle = lifecycle;
      await writeFile(join(seedsDir, `${seed.id}.json`), JSON.stringify(seed));
      await assert.rejects(verifyPoe2Seeds({
        seedsDir,
        inputsDir: join(temp, 'inputs'),
        reportsDir: join(temp, 'reports'),
        checkCode: () => assert.fail('invalid lifecycle must be rejected before measurement'),
      }), /lifecycle must be "production" or "draft"/);
    }
    await assert.rejects(verifyPoe2Seeds({
      seedsDir, lifecycle: 'preview', inputsDir: join(temp, 'inputs'),
      reportsDir: join(temp, 'reports'),
    }), /Lifecycle must be "production" or "draft"/);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

test('draft measurement checks pinned code identity and loadout without evaluating gates or promotion', async () => {
  const { temp, seedsDir, inputsDir, reportsDir, checkCode } = await prepareDraftBundle();
  try {
    await verifyPoe2Seeds({ seedsDir, inputsDir, reportsDir, draftsOnly: true, checkCode });

    const report = JSON.parse(await readFile(join(reportsDir, 'spark-sorceress-chronomancer-draft.json'), 'utf8'));
    assert.equal(report.status, 'draft');
    assert.equal(report.review, null);
    assert.deepEqual(report.ratings, []);
    assert.deepEqual(report.checkpoints.map(({ pointAccounting }) => ({
      status: pointAccounting.status,
      sourceCommit: pointAccounting.sourceCommit,
      ordinary: pointAccounting.counts.ordinary,
      weaponSet1: pointAccounting.counts.weaponSet1,
      weaponSet2: pointAccounting.counts.weaponSet2,
      gameLegality: pointAccounting.gameLegality,
      ascendancyTrialAwards: pointAccounting.ascendancyTrialAwards,
    })), [
      {
        status: 'estimated',
        sourceCommit: oracleContract.commit,
        ordinary: 41,
        weaponSet1: 0,
        weaponSet2: 0,
        gameLegality: 'not-established',
        ascendancyTrialAwards: 'unknown',
      },
      {
        status: 'estimated',
        sourceCommit: oracleContract.commit,
        ordinary: 89,
        weaponSet1: 0,
        weaponSet2: 0,
        gameLegality: 'not-established',
        ascendancyTrialAwards: 'unknown',
      },
    ]);
    assert.match(report.checkpoints[0].pointAccounting.sourceModelSha256, /^[a-f0-9]{64}$/);
    assert.deepEqual(report.checkpoints.map(({ id, measurements }) => ({
      id, measured: Object.keys(measurements).length > 0,
    })), [
      { id: 'campaign-level-42', measured: true },
      { id: 'endgame-level-90', measured: true },
    ]);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

test('ordinary over-cap is rejected while in-cap allocations remain conditional on unknown completion', () => {
  const checkpoints = [{
    id: 'chronomancer-first-award',
    pointAccounting: {
      observedLevel: 42,
      gameLegality: 'not-established',
      ascendancyTrialAwards: 'unknown',
      counts: { ordinary: 41, ascendancy: 2, weaponSet1: 0, weaponSet2: 0 },
    },
  }];
  const seed = { presentation: { ascendancyOrder: ['54194', '10987'] } };
  assert.deepEqual(productionLegalityBlockers(checkpoints, seed), []);
  assert.deepEqual(productionLegalityBlockers([{
    id: 'ordinary-points-unknown',
    pointAccounting: {
      observedLevel: 42,
      gameLegality: 'not-established',
      counts: { ordinary: 41, ascendancy: 0, weaponSet1: 0, weaponSet2: 0 },
    },
  }]), []);
  assert.deepEqual(productionLegalityBlockers([{
    id: 'ordinary-over-cap',
    pointAccounting: {
      observedLevel: 42,
      gameLegality: 'not-established',
      counts: { ordinary: 42, ascendancy: 0, weaponSet1: 0, weaponSet2: 0 },
    },
  }]), ['ordinary-over-cap: ordinary allocation 42 exceeds the level cap 41']);
  assert.deepEqual(productionLegalityBlockers([{
    id: 'weapon-set-unknown',
    pointAccounting: {
      observedLevel: 42,
      gameLegality: 'not-established',
      estimate: { weaponSetCap: 24 },
      counts: { ordinary: 41, ascendancy: 0, weaponSet1: 1, weaponSet2: 0 },
    },
  }]), []);
  assert.deepEqual(productionLegalityBlockers([{
    id: 'weapon-set-no-cap-evidence',
    pointAccounting: {
      gameLegality: 'not-established',
      counts: { ordinary: 41, ascendancy: 0, weaponSet1: 1, weaponSet2: 0 },
    },
  }]), ['weapon-set-no-cap-evidence: weapon-set point cap is unknown']);
  assert.deepEqual(productionLegalityBlockers([{
    id: 'weapon-set-over-model-cap',
    pointAccounting: {
      gameLegality: 'not-established',
      estimate: { weaponSetCap: 24 },
      counts: { ordinary: 41, ascendancy: 0, weaponSet1: 25, weaponSet2: 0 },
    },
  }]), ['weapon-set-over-model-cap: weapon-set allocation exceeds the modeled cap; game legality remains unknown']);
  assert.deepEqual(productionLegalityBlockers([{
    id: 'modified-point-budget-unknown',
    pointAccounting: {
      observedLevel: 42,
      gameLegality: 'not-established',
      modifiers: { extraPoints: 1, extraWeaponSetPoints: 0, weaponSetPassivePoints: 0 },
      counts: { ordinary: 41, ascendancy: 0 },
    },
  }]), []);
  assert.deepEqual(productionLegalityBlockers([{
    id: 'ascendancy-without-order',
    pointAccounting: {
      observedLevel: 3,
      ascendancyTrialAwards: 'established',
      counts: { ordinary: 2, ascendancy: 2 },
    },
  }]), ['ascendancy award order with major-notable milestones is not established']);
});

test('measured Spark guide tree matches each ordered two-point notable award', () => {
  const measured = sparkGuideReport.checkpoints;
  assert.doesNotThrow(() => validateMeasuredTreeEvidence({
    file: SPARK_GUIDE_SEED,
    seed: sparkGuideSeed,
    measuredCheckpoints: measured,
    treeSource: tree.source,
  }));
  const invalidOrder = {
    ...sparkGuideSeed,
    presentation: {
      ...sparkGuideSeed.presentation,
      ascendancyOrder: ['10987', '54194', ...sparkGuideSeed.presentation.ascendancyOrder.slice(2)],
    },
  };
  assert.throws(() => validateMeasuredTreeEvidence({
    file: SPARK_GUIDE_SEED,
    seed: invalidOrder,
    measuredCheckpoints: measured,
    treeSource: tree.source,
  }), /award 1 does not reach a major notable/);
});

test('measured Spark supports must resolve and apply to the authored active skill', () => {
  const step = sparkSeed.progression[0];
  const gemRequirements = [
    { name: 'Spark', support: false },
    { name: 'Rapid Casting I', support: true, compatibleSkills: ['Spark'] },
    { name: 'Controlled Destruction', support: true, compatibleSkills: ['Spark'] },
  ];
  assert.doesNotThrow(() => validateMeasuredSkillSupports({
    file: SPARK_SEED, step, seed: sparkSeed, gemRequirements,
  }));
  assert.throws(() => validateMeasuredSkillSupports({
    file: SPARK_SEED, step, seed: sparkSeed,
    gemRequirements: gemRequirements.map((gem) => gem.name === 'Controlled Destruction'
      ? { ...gem, compatibleSkills: [] }
      : gem),
  }), /support "Controlled Destruction" does not apply to authored skill "Spark"/);
  assert.throws(() => validateMeasuredSkillSupports({
    file: SPARK_SEED, step, seed: sparkSeed,
    gemRequirements: gemRequirements.filter(({ name }) => name !== 'Rapid Casting I'),
  }), /measured support gems do not match the authored skills/);
  assert.doesNotThrow(() => validateMeasuredSkillSupports({
    file: SPARK_SEED,
    step: { ...step, expectedSupports: [] },
    seed: sparkSeed,
    gemRequirements: [{ name: 'Spark', support: false }],
  }));
  assert.throws(() => validateMeasuredSkillSupports({
    file: SPARK_SEED,
    step: { ...step, expectedSupports: ['Not an authored support'] },
    seed: sparkSeed,
    gemRequirements: [
      { name: 'Spark', support: false },
      { name: 'Not an authored support', support: true, compatibleSkills: ['Spark'] },
    ],
  }), /is not declared for an authored skill/);
});

test('draft verification rejects a missing recorded boot equipment requirement', async () => {
  const { temp, seedsDir, inputsDir, reportsDir, checkCode } = await prepareDraftBundle((seed) => {
    seed.progression[0].expectedEquipmentNames = seed.progression[0].expectedEquipmentNames
      .filter((name) => name !== 'Ash Tread, Silk Slippers');
  });
  try {
    await assert.rejects(
      verifyPoe2Seeds({ seedsDir, inputsDir, reportsDir, draftsOnly: true, checkCode }),
      /campaign-level-42: measured equipment names do not match the authored expectations/,
    );
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

test('draft verification rejects an extra unresolved equipment name', async () => {
  const { temp, seedsDir, inputsDir, reportsDir, checkCode } = await prepareDraftBundle((seed) => {
    seed.progression[1].expectedEquipmentNames.push('Satin Gloves');
  });
  try {
    await assert.rejects(
      verifyPoe2Seeds({ seedsDir, inputsDir, reportsDir, draftsOnly: true, checkCode }),
      /endgame-level-90: measured equipment names do not match the authored expectations/,
    );
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

test('draft verification rejects a missing tree-granted gem requirement', async () => {
  const { temp, seedsDir, inputsDir, reportsDir, checkCode } = await prepareDraftBundle((seed) => {
    seed.progression[1].expectedGemNames = seed.progression[1].expectedGemNames
      .filter((name) => name !== 'Inevitable Agony');
  });
  try {
    await assert.rejects(
      verifyPoe2Seeds({ seedsDir, inputsDir, reportsDir, draftsOnly: true, checkCode }),
      /endgame-level-90: measured gem names do not match the authored expectations/,
    );
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

test('verification rejects stale patch facts before measuring checkpoints', async () => {
  const patchFacts = JSON.parse(await readFile(
    join(ROOT, 'src/generated/poe2/builds/patch-facts.json'),
    'utf8',
  ));
  await assert.rejects(
    verifyPoe2Seeds({
      seedsDir: join(ROOT, 'missing-seeds'),
      patchFacts: { ...patchFacts, patchHash: '0'.repeat(64) },
    }),
    /Current PoE 2 patch facts do not match the pinned production contract/,
  );
});

test('tree evidence accepts the measured Spark draft progression and keeps budget unknown', () => {
  const result = validateMeasuredTreeEvidence({
    file: SPARK_SEED,
    seed: sparkSeed,
    measuredCheckpoints: sparkMeasured,
    treeSource: tree.source,
  });
  assert.equal(result.valid, true);
  assert.equal(result.pointBudget, 'unknown');
  assert.equal(result.globalOptimality, 'not-claimed');
});

test('tree evidence rejects a disconnected measured allocation and names seed/checkpoint', () => {
  assert.throws(() => validateMeasuredTreeEvidence({
    file: SPARK_SEED,
    seed: fixtureSeed(),
    measuredCheckpoints: [fixtureCheckpoint([99])],
    treeSource: fixtureSource,
  }), (error) => {
    assert.ok(error.message.includes(SPARK_SEED));
    assert.match(error.message, /checkpoint campaign-level-42/);
    assert.match(error.message, /not connected/);
    return true;
  });
});

test('tree evidence rejects a foreign ascendancy allocation', () => {
  assert.throws(() => validateMeasuredTreeEvidence({
    file: SPARK_SEED,
    seed: fixtureSeed(),
    measuredCheckpoints: [fixtureCheckpoint([1, 2, 5])],
    treeSource: fixtureSource,
  }), (error) => {
    assert.ok(error.message.includes(SPARK_SEED));
    assert.match(error.message, /checkpoint campaign-level-42/);
    assert.match(error.message, /belongs to ascendancy "Stormweaver", not "Chronomancer"/);
    return true;
  });
});

test('tree evidence rejects an unsupported checkpoint kind', () => {
  assert.throws(() => validateMeasuredTreeEvidence({
    file: SPARK_SEED,
    seed: fixtureSeed([{ id: 'campaign-level-42', order: 1, kind: 'authored' }]),
    measuredCheckpoints: [fixtureCheckpoint([1, 2, 4])],
    treeSource: fixtureSource,
  }), /checkpoint campaign-level-42: unsupported kind "authored"/);
});

test('tree evidence rejects missing and invalid weapon-set assignments', () => {
  const cases = [
    [[{ weaponSet: 1, nodeIds: [] }], /weapon set 2 assignment is missing/],
    [[{ weaponSet: 1, nodeIds: [] }, { weaponSet: 2, nodeIds: [99] }], /assigned node "99" is not included in allocatedNodeIds/],
  ];
  for (const [weaponSetAssignments, expected] of cases) {
    assert.throws(() => validateMeasuredTreeEvidence({
      file: SPARK_SEED,
      seed: fixtureSeed(),
      measuredCheckpoints: [fixtureCheckpoint([1, 2, 4], weaponSetAssignments)],
      treeSource: fixtureSource,
    }), (error) => {
      assert.match(error.message, /checkpoint campaign-level-42/);
      assert.match(error.message, expected);
      return true;
    });
  }
});

test('tree evidence requires reviewed evidence for an undeclared node removal', () => {
  const first = { id: 'campaign-level-42', order: 1, kind: 'campaign' };
  const second = { id: 'endgame-level-90', order: 2, kind: 'endgame' };
  assert.throws(() => validateMeasuredTreeEvidence({
    file: SPARK_SEED,
    seed: fixtureSeed([first, second]),
    measuredCheckpoints: [
      fixtureCheckpoint([1, 2, 3, 4]),
      fixtureCheckpoint([1, 2, 4]),
    ],
    treeSource: fixtureSource,
  }), (error) => {
    assert.match(error.message, /checkpoint endgame-level-90/);
    assert.match(error.message, /previously allocated node "3" removed without reviewed respec evidence/);
    return true;
  });
});

test('tree evidence accepts a removal declared by reviewed respec evidence', () => {
  const first = { id: 'campaign-level-42', order: 1, kind: 'campaign' };
  const second = {
    id: 'endgame-level-90', order: 2, kind: 'endgame',
    respecEvidence: [{ nodeId: 3, reviewed: true, evidence: 'https://example.test/respec' }],
  };
  const result = validateMeasuredTreeEvidence({
    file: SPARK_SEED,
    seed: fixtureSeed([first, second]),
    measuredCheckpoints: [
      fixtureCheckpoint([1, 2, 3, 4]),
      fixtureCheckpoint([1, 2, 4]),
    ],
    treeSource: fixtureSource,
  });
  assert.equal(result.valid, true);
});

test('tree source fails closed when geometry scope or the committed blob pin does not match', () => {
  const pinMismatch = loadPoe2TreeSource({
    approval: approvedContract,
    contract: {
      ...treeContract,
      geometry: { ...treeContract.geometry, blobSha1: '0'.repeat(40) },
    },
  });
  assert.equal(pinMismatch.valid, false);
  assert.match(pinMismatch.errors.join('\n'), /git blob sha1 .* does not match pinned/);

  const scopeMismatch = buildTreeSourceFromGeometry({
    game: 'poe2',
    gameVersion: '0.6.0',
    pobCommit: treeContract.source.commit,
    sourceBlobSha1: treeContract.source.blobSha1,
    classes: [],
    nodes: [],
  }, { approval: approvedContract });
  assert.equal(scopeMismatch.valid, false);
  assert.match(scopeMismatch.errors.join('\n'), /game version/);
  assert.match(scopeMismatch.errors.join('\n'), /class table does not match/);
});

test('draft verification runs passive-tree validation and names the seed/checkpoint', async () => {
  const temp = await mkdtemp(join(tmpdir(), 'poe2-tree-verify-'));
  try {
    const seedsDir = join(temp, 'seeds');
    const inputsDir = join(temp, 'inputs');
    const reportsDir = join(temp, 'reports');
    await mkdir(seedsDir);
    await mkdir(inputsDir);
    const seed = JSON.parse(await readFile(
      join(ROOT, 'src/poe2/builds/seeds', SPARK_SEED),
      'utf8',
    ));
    seed.progression = [seed.progression[0]];
    const step = seed.progression[0];
    step.expectedNodeIds = [50459];
    step.expectedWeaponSetAssignments = emptyWeaponSets();
    step.pobCode = 'disconnected-code';
    await writeFile(join(seedsDir, SPARK_SEED), JSON.stringify(seed));
    await writeFile(join(inputsDir, SPARK_SEED), JSON.stringify({
      checkpoints: [{ id: step.id, pobCode: step.pobCode }],
    }));

    await assert.rejects(verifyPoe2Seeds({
      seedsDir,
      inputsDir,
      reportsDir,
      draftsOnly: true,
      checkCode: () => ({
        class: 'Sorceress',
        ascendancy: 'Chronomancer',
        tree: '0_5',
        metrics: {},
        allocatedNodeIds: [50459],
        weaponSetAssignments: emptyWeaponSets(),
        gemRequirements: step.expectedGemNames.map((name) => ({
          name,
          support: seed.skills.some(({ supports }) => supports.includes(name)),
          compatibleSkills: seed.skills.some(({ supports }) => supports.includes(name)) ? ['Spark'] : [],
        })),
        equipmentRequirements: step.expectedEquipmentNames.map((name) => ({ name })),
        inputSha256: 'a'.repeat(64),
        exportedCodeSha256: 'b'.repeat(64),
      }),
    }), (error) => {
      assert.ok(error.message.includes(SPARK_SEED));
      assert.match(error.message, /checkpoint campaign-level-42/);
      assert.match(error.message, /not connected/);
      return true;
    });
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

test('verifier rejects checkpoint inputs that are not in the authored order', async () => {
  const temp = await mkdtemp(join(tmpdir(), 'poe2-order-verify-'));
  try {
    const seedsDir = join(temp, 'seeds');
    const inputsDir = join(temp, 'inputs');
    const reportsDir = join(temp, 'reports');
    await mkdir(seedsDir);
    await mkdir(inputsDir);
    const seedBytes = await readFile(join(ROOT, 'src/poe2/builds/seeds', SPARK_SEED));
    const inputBytes = await readFile(join(ROOT, 'src/poe2/builds/verification-inputs', SPARK_SEED));
    await writeFile(join(seedsDir, SPARK_SEED), seedBytes);
    const input = JSON.parse(inputBytes);
    input.checkpoints.reverse();
    await writeFile(join(inputsDir, SPARK_SEED), JSON.stringify(input));

    await assert.rejects(verifyPoe2Seeds({
      seedsDir,
      inputsDir,
      reportsDir,
      draftsOnly: true,
      checkCode: () => assert.fail('reordered checkpoints must be rejected before measurement'),
    }), /checkpoint inputs must cover every authored step exactly once in authored order/);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});
