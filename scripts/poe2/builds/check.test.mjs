import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { checkPoe2Seeds } from './check.mjs';
import { contract } from '../pob/oracle.mjs';
import { createPointAccounting } from '../tree/points.mjs';

const hash = (value) => createHash('sha256').update(value).digest('hex');
const json = (value) => `${JSON.stringify(value)}\n`;
const factsPath = resolve('src/generated/poe2/builds/patch-facts.json');

async function fixture({ status = 'measured' } = {}) {
  const root = await mkdtemp(join(tmpdir(), 'poe2-check-'));
  const dirs = Object.fromEntries(await Promise.all(['seeds', 'inputs', 'reports'].map(async (name) => {
    const path = join(root, name);
    await mkdir(path);
    return [name, path];
  })));
  const patchFacts = JSON.parse(await readFile(factsPath, 'utf8'));
  const code = 'exact-code';
  const seed = { id: 'fixture', class: 'Warrior', ascendancy: null, progression: [{
    id: 'start', pobCode: code, expectedNodeIds: [1],
    expectedWeaponSetAssignments: [{ weaponSet: 1, nodeIds: [] }, { weaponSet: 2, nodeIds: [] }],
  }] };
  const seedBytes = Buffer.from(json(seed));
  const metrics = { life: 500, hitDps: 100 };
  const codeResult = {
    class: 'Warrior', ascendancy: 'None', tree: '0_5', inputSha256: 'a'.repeat(64),
    exportedCodeSha256: hash(code), allocatedNodeIds: [1],
    weaponSetAssignments: [{ nodeIds: [], weaponSet: 1 }, { nodeIds: [], weaponSet: 2 }],
    level: 42,
    pointCounts: {
      ordinary: 20, used: 20, globalOrdinary: 20,
      ascendancy: 0, secondaryAscendancy: 0, jewelSockets: 0,
      weaponSet1: 0, weaponSet2: 0,
    },
    pointModifiers: { extraPoints: 0, extraWeaponSetPoints: 0, weaponSetPassivePoints: 0 },
    metrics,
  };
  const checkpoint = {
    id: 'start', pobCode: code, codeSha256: hash(code), inputSha256: codeResult.inputSha256,
    allocatedNodeIds: [1], weaponSetAssignments: codeResult.weaponSetAssignments, measurements: metrics,
    pointAccounting: createPointAccounting(codeResult),
  };
  const inputBytes = Buffer.from(json({
    checkpoints: [{ id: 'start', pobCode: code }], metadata: 'unchanged',
  }));
  const report = {
    seedSha256: hash(seedBytes), gameVersion: contract.approval.gameVersion,
    pobCommit: contract.commit, patchHash: patchFacts.patchHash, inputSha256: hash(inputBytes),
    checkpoints: [checkpoint], status,
  };
  report.oracleSha256 = hash(JSON.stringify({
    seedSha256: report.seedSha256, gameVersion: report.gameVersion,
    pobCommit: report.pobCommit, patchHash: report.patchHash, inputSha256: report.inputSha256,
    checkpoints: report.checkpoints,
  }));
  await writeFile(join(dirs.seeds, 'fixture.json'), seedBytes);
  await writeFile(join(dirs.inputs, 'fixture.json'), inputBytes);
  await writeFile(join(dirs.reports, 'fixture.json'), json(report));
  return { root, dirs, patchFacts, code, codeResult, report, seed };
}

async function run(fixtureData, checkCode = () => fixtureData.codeResult) {
  return checkPoe2Seeds({
    seedsDir: fixtureData.dirs.seeds, inputsDir: fixtureData.dirs.inputs,
    reportsDir: fixtureData.dirs.reports, patchFacts: fixtureData.patchFacts, checkCode,
  });
}

test('PoE 2 check round-trips each report checkpoint without writing artifacts', async () => {
  const data = await fixture();
  try {
    assert.deepEqual(await run(data, (code) => {
      assert.equal(code, data.code);
      return data.codeResult;
    }), { checked: 1 });
    assert.deepEqual(await readdir(data.root), ['inputs', 'reports', 'seeds']);
  } finally { await rm(data.root, { recursive: true, force: true }); }
});

test('PoE 2 check accepts measurements without performance verdict fields', async () => {
  const data = await fixture();
  try {
    assert.deepEqual(await run(data), { checked: 1 });
    assert.equal(data.report.status, 'measured');
    assert.equal(data.report.checkpoints[0].passed, undefined);
    assert.equal(data.report.checkpoints[0].gateChecks, undefined);
  } finally { await rm(data.root, { recursive: true, force: true }); }
});

test('PoE 2 check permits draft-only measurements without promotion', async () => {
  const data = await fixture({ status: 'draft' });
  try {
    assert.deepEqual(await run(data), { checked: 1 });
    assert.equal(data.report.status, 'draft');
    assert.equal(data.report.checkpoints[0].passed, undefined);
    assert.equal(data.report.checkpoints[0].gateChecks, undefined);
  } finally { await rm(data.root, { recursive: true, force: true }); }
});

test('PoE 2 check rejects changed patch facts before invoking the code checker', async () => {
  const data = await fixture();
  try {
    data.patchFacts.patchHash = '0'.repeat(64);
    await assert.rejects(run(data, () => assert.fail('must not check stale evidence')), /pinned production contract/);
  } finally { await rm(data.root, { recursive: true, force: true }); }
});

test('PoE 2 check rejects stale report when non-code verification input changes', async () => {
  const data = await fixture();
  try {
    await writeFile(join(data.dirs.inputs, 'fixture.json'), json({
      checkpoints: [{ id: 'start', pobCode: data.code }], metadata: 'changed',
    }));
    await assert.rejects(run(data, () => assert.fail('must reject stale verification input')),
      /stale or unsupported verification report identity/);
  } finally { await rm(data.root, { recursive: true, force: true }); }
});

test('PoE 2 check rejects byte-only verification input changes', async () => {
  const data = await fixture();
  try {
    const inputPath = join(data.dirs.inputs, 'fixture.json');
    const originalBytes = await readFile(inputPath);
    const changedBytes = Buffer.from(originalBytes.toString('utf8').replace(/\n$/, ''));
    assert.deepEqual(JSON.parse(changedBytes), JSON.parse(originalBytes));
    await writeFile(inputPath, changedBytes);
    await assert.rejects(run(data, () => assert.fail('must reject changed input bytes')),
      /stale or unsupported verification report identity/);
  } finally { await rm(data.root, { recursive: true, force: true }); }
});

test('PoE 2 check rejects round-trip metric mismatches', async () => {
  const data = await fixture();
  try {
    await assert.rejects(run(data, () => ({ ...data.codeResult, metrics: { life: 499, hitDps: 100 } })),
      /measurement mismatch for life/);
  } finally { await rm(data.root, { recursive: true, force: true }); }
});

test('PoE 2 check recomputes point-accounting evidence from the pinned code', async () => {
  const data = await fixture();
  try {
    data.report.checkpoints[0].pointAccounting.estimate.requiredLevel += 1;
    data.report.oracleSha256 = hash(JSON.stringify({
      seedSha256: data.report.seedSha256,
      gameVersion: data.report.gameVersion,
      pobCommit: data.report.pobCommit,
      patchHash: data.report.patchHash,
      inputSha256: data.report.inputSha256,
      checkpoints: data.report.checkpoints,
    }));
    await writeFile(join(data.dirs.reports, 'fixture.json'), json(data.report));
    await assert.rejects(run(data), /point-accounting evidence mismatch/);
  } finally { await rm(data.root, { recursive: true, force: true }); }
});

test('PoE 2 check rejects code allocations that differ from authored expectations', async () => {
  const data = await fixture();
  try {
    await assert.rejects(run(data, () => ({ ...data.codeResult, allocatedNodeIds: [2] })),
      /code hash or allocation mismatch/);
  } finally { await rm(data.root, { recursive: true, force: true }); }
});

test('PoE 2 check rejects checkpoint coverage that differs from authored progression', async () => {
  const data = await fixture();
  try {
    data.report.checkpoints[0].id = 'unexpected';
    await writeFile(join(data.dirs.reports, 'fixture.json'), json(data.report));
    await assert.rejects(run(data), /cover every authored step exactly once/);
  } finally { await rm(data.root, { recursive: true, force: true }); }
});

test('PoE 2 check rejects report hashes that do not bind the evidence', async () => {
  const data = await fixture();
  try {
    data.report.oracleSha256 = '0'.repeat(64);
    await writeFile(join(data.dirs.reports, 'fixture.json'), json(data.report));
    await assert.rejects(run(data, () => assert.fail('must reject stale report')), /report hash mismatch/);
  } finally { await rm(data.root, { recursive: true, force: true }); }
});
