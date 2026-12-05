import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compilePoe2Seeds, resolveCompileOutput } from './compile.mjs';
import { isEligibleVerification } from './compile.mjs';
import { contract } from '../pob/oracle.mjs';

const ROOT = resolve(fileURLToPath(new URL('../../..', import.meta.url)));
const readJson = async (path) => JSON.parse(await readFile(resolve(ROOT, path), 'utf8'));

async function writeJson(path, value) {
  await writeFile(path, `${JSON.stringify(value, null, 2)}\n`);
}

async function readJsonFile(path) {
  return JSON.parse(await readFile(path, 'utf8'));
}

async function writePatchFactsCopy(path) {
  const text = await readFile(resolve(ROOT, 'src/generated/poe2/builds/patch-facts.json'), 'utf8');
  await writeFile(path, text);
  return text;
}

async function snapshotDirectory(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = {};
  for (const entry of entries.filter((value) => value.isFile()).sort((a, b) => a.name.localeCompare(b.name))) {
    files[entry.name] = await readFile(join(directory, entry.name), 'utf8');
  }
  return files;
}

test('legacy booleans and placeholder code cannot publish a build', async () => {
  const temp = await mkdtemp(join(tmpdir(), 'poe2-compile-'));
  try {
    const seedsDir = join(temp, 'seeds');
    const verificationDir = join(temp, 'verification');
    const outputDir = join(temp, 'generated');
    await mkdir(seedsDir);
    await mkdir(verificationDir);
    const seed = await readJson('scripts/poe2/builds/fixtures/valid-campaign.json');
    seed.lifecycle = 'draft';
    seed.presentation = { ascendancyOrder: ['12', '13'] };
    const seedBytes = `${JSON.stringify(seed, null, 2)}\n`;
    await writeFile(join(seedsDir, `${seed.id}.json`), seedBytes);
    const { createHash } = await import('node:crypto');
    const seedSha256 = createHash('sha256').update(seedBytes).digest('hex');
    await writeFile(join(verificationDir, `${seed.id}.json`), `${JSON.stringify({
      status: 'pass',
      gameVersion: '0.5.0',
      pobCommit: '7d6f530cbdab20389ff8bc6ba97a37ac27f74e41',
      seedSha256,
      allCheckpointsPassed: true,
      codeRoundTripPassed: true,
      independentReview: true,
      ratingsEvidence: true,
      checkpoints: [{ id: 'campaign', passed: true, nodes: ['1'], pobCode: 'code' }],
    })}\n`);
    const first = await compilePoe2Seeds({ seedsDir, verificationDir, outputDir, allowDrafts: true });
    const firstArtifact = await readFile(join(outputDir, `${seed.id}.json`), 'utf8');
    const second = await compilePoe2Seeds({ seedsDir, verificationDir, outputDir, allowDrafts: true });
    assert.deepEqual(first, second);
    assert.equal(await readFile(join(outputDir, `${seed.id}.json`), 'utf8'), firstArtifact);
    assert.deepEqual(first.index.builds, []);
    assert.equal(first.artifacts[0].evidence.status, 'draft');
    assert.deepEqual(first.artifacts[0].evidence.checkpoints, []);
    assert.equal('oracleSha256' in first.artifacts[0].evidence, false);
    assert.deepEqual(first.artifacts[0].ascendancyAllocation, {
      version: 1,
      ascendancy: seed.ascendancy,
      orderedNodeIds: ['12', '13'],
      checkpoints: [{
        id: 'campaign',
        pointCount: 0,
        allocatedNodeIds: [],
        awardAvailability: 'unknown',
      }],
    });
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

test('draft compilation writes only to the isolated scratch output', async () => {
  const temp = await mkdtemp(join(tmpdir(), 'poe2-drafts-'));
  try {
    const seedsDir = join(temp, 'seeds');
    const productionDir = resolveCompileOutput({ root: temp });
    const draftDir = resolveCompileOutput({ drafts: true, root: temp });
    const patchFactsPath = join(temp, 'patch-facts.json');
    await Promise.all([mkdir(seedsDir), mkdir(productionDir, { recursive: true })]);
    await writePatchFactsCopy(patchFactsPath);
    const seed = await readJson('scripts/poe2/builds/fixtures/valid-campaign.json');
    seed.lifecycle = 'draft';
    await writeJson(join(seedsDir, `${seed.id}.json`), seed);
    const productionIndex = '{\n  "sentinel": true\n}\n';
    await writeFile(join(productionDir, 'index.json'), productionIndex);

    assert.equal(draftDir, join(temp, '.cache/poe2-builds/drafts'));
    assert.notEqual(draftDir, productionDir);
    const { artifacts } = await compilePoe2Seeds({
      seedsDir,
      inputsDir: join(temp, 'inputs'),
      verificationDir: join(temp, 'verification'),
      outputDir: draftDir,
      patchFactsPath,
      allowDrafts: true,
    });

    assert.deepEqual(artifacts.map(({ id }) => id), [seed.id]);
    assert.equal(
      await readFile(join(draftDir, `${seed.id}.json`), 'utf8'),
      `${JSON.stringify(artifacts[0], null, 2)}\n`,
    );
    assert.equal((await readJsonFile(join(draftDir, 'index.json'))).builds.length, 0);
    assert.equal(await readFile(join(productionDir, 'index.json'), 'utf8'), productionIndex);
    await assert.rejects(readFile(join(productionDir, `${seed.id}.json`)), { code: 'ENOENT' });
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

test('production compilation prunes removed and demoted seed artifacts without touching preserved output files', async () => {
  const temp = await mkdtemp(join(tmpdir(), 'poe2-prune-'));
  try {
    const seedsDir = join(temp, 'seeds');
    const outputDir = join(temp, 'generated');
    await Promise.all([mkdir(seedsDir), mkdir(outputDir)]);
    const patchFactsText = await writePatchFactsCopy(join(outputDir, 'patch-facts.json'));
    const patches = join(outputDir, 'patches');
    await mkdir(patches);

    const removed = await readJson('scripts/poe2/builds/fixtures/valid-campaign.json');
    removed.lifecycle = 'draft';
    const demoted = { ...removed, id: 'demoted-example' };
    await Promise.all([
      writeJson(join(seedsDir, `${removed.id}.json`), removed),
      writeJson(join(seedsDir, `${demoted.id}.json`), demoted),
    ]);
    const drafts = await compilePoe2Seeds({
      seedsDir,
      inputsDir: join(temp, 'inputs'),
      verificationDir: join(temp, 'verification'),
      outputDir,
      patchFactsPath: join(outputDir, 'patch-facts.json'),
      allowDrafts: true,
    });
    assert.deepEqual(drafts.artifacts.map(({ id }) => id).sort(), [removed.id, demoted.id].sort());

    await rm(join(seedsDir, `${removed.id}.json`));
    await writeJson(join(outputDir, 'unrelated.json'), { note: 'hand-written inspection file' });
    await writeFile(join(outputDir, 'filename-mismatch.json'), JSON.stringify({
      schemaVersion: 1, game: 'poe2', id: 'another-id',
    }));
    await writeFile(join(outputDir, 'broken.json'), '{not json');
    await writeFile(join(outputDir, 'notes.txt'), 'keep me');
    await writeJson(join(patches, 'nested.json'), { game: 'poe2', id: 'nested' });

    const production = await compilePoe2Seeds({
      seedsDir,
      inputsDir: join(temp, 'inputs'),
      verificationDir: join(temp, 'verification'),
      outputDir,
      patchFactsPath: join(outputDir, 'patch-facts.json'),
    });

    assert.deepEqual(production.artifacts, []);
    assert.deepEqual(production.index.builds, []);
    await assert.rejects(readFile(join(outputDir, `${removed.id}.json`)), { code: 'ENOENT' });
    await assert.rejects(readFile(join(outputDir, `${demoted.id}.json`)), { code: 'ENOENT' });
    assert.equal(await readFile(join(outputDir, 'patch-facts.json'), 'utf8'), patchFactsText);
    assert.deepEqual(await readJsonFile(join(outputDir, 'unrelated.json')), { note: 'hand-written inspection file' });
    assert.deepEqual(await readJsonFile(join(outputDir, 'filename-mismatch.json')), {
      schemaVersion: 1, game: 'poe2', id: 'another-id',
    });
    assert.equal(await readFile(join(outputDir, 'broken.json'), 'utf8'), '{not json');
    assert.equal(await readFile(join(outputDir, 'notes.txt'), 'utf8'), 'keep me');
    assert.deepEqual(await readJsonFile(join(patches, 'nested.json')), { game: 'poe2', id: 'nested' });
    assert.deepEqual((await readJsonFile(join(outputDir, 'index.json'))).builds, []);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

test('repeated compilation over the same inputs is byte-identical', async () => {
  const temp = await mkdtemp(join(tmpdir(), 'poe2-deterministic-'));
  try {
    const seedsDir = join(temp, 'seeds');
    const outputDir = join(temp, 'generated');
    await mkdir(seedsDir);
    const patchFactsPath = join(temp, 'patch-facts.json');
    await writePatchFactsCopy(patchFactsPath);
    const seed = await readJson('scripts/poe2/builds/fixtures/valid-campaign.json');
    seed.lifecycle = 'draft';
    await writeJson(join(seedsDir, `${seed.id}.json`), seed);

    const compile = () => compilePoe2Seeds({
      seedsDir,
      inputsDir: join(temp, 'inputs'),
      verificationDir: join(temp, 'verification'),
      outputDir,
      patchFactsPath,
      allowDrafts: true,
    });
    await compile();
    const first = await snapshotDirectory(outputDir);
    await compile();
    const second = await snapshotDirectory(outputDir);
    assert.deepEqual(second, first);
    assert.deepEqual(Object.keys(second).sort(), ['index.json', `${seed.id}.json`].sort());
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

test('draft mode ignores stale complete reports, while production requires complete allocation expectations', async () => {
  const temp = await mkdtemp(join(tmpdir(), 'poe2-compile-'));
  try {
    const seedsDir = join(temp, 'seeds');
    const inputsDir = join(temp, 'inputs');
    const verificationDir = join(temp, 'verification');
    const outputDir = join(temp, 'generated');
    await Promise.all([seedsDir, inputsDir, verificationDir].map((dir) => mkdir(dir)));
    const seed = await readJson('scripts/poe2/builds/fixtures/valid-campaign.json');
    seed.lifecycle = 'draft';
    const seedBytes = `${JSON.stringify(seed, null, 2)}\n`;
    await writeFile(join(seedsDir, `${seed.id}.json`), seedBytes);
    await writeFile(join(inputsDir, `${seed.id}.json`), JSON.stringify({
      checkpoints: seed.progression.map(({ id }) => ({ id, pobCode: 'stale-code' })),
    }));
    await writeFile(join(verificationDir, `${seed.id}.json`), JSON.stringify({
      status: 'pass',
      inputSha256: 'a'.repeat(64),
      checkpoints: seed.progression.map(({ id }) => ({
        id, passed: true, measurements: { life: 99999 }, pobCode: 'stale-code',
      })),
    }));
    const draft = await compilePoe2Seeds({
      seedsDir, inputsDir, verificationDir, outputDir, allowDrafts: true,
    });
    assert.deepEqual(draft.index.builds, []);
    assert.deepEqual(draft.artifacts[0].evidence.checkpoints, []);
    assert.equal(draft.artifacts[0].evidence.status, 'draft');
    seed.lifecycle = 'production';
    await writeFile(join(seedsDir, `${seed.id}.json`), `${JSON.stringify(seed, null, 2)}\n`);
    await assert.rejects(() => compilePoe2Seeds({
      seedsDir, inputsDir, verificationDir, outputDir,
    }), /measurement requires complete allocation expectations/);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

test('stale or absent evidence keeps a build out of the verified catalogue', async () => {
  const temp = await mkdtemp(join(tmpdir(), 'poe2-compile-'));
  try {
    const seedsDir = join(temp, 'seeds');
    const outputDir = join(temp, 'generated');
    await mkdir(seedsDir);
    const seed = await readJson('scripts/poe2/builds/fixtures/valid-campaign.json');
    seed.lifecycle = 'draft';
    await writeFile(join(seedsDir, `${seed.id}.json`), `${JSON.stringify(seed, null, 2)}\n`);
    const { index } = await compilePoe2Seeds({
      seedsDir,
      verificationDir: join(temp, 'no-evidence'),
      outputDir,
      allowDrafts: true,
    });
    assert.deepEqual(index.builds, []);
    const artifact = await readJsonFrom(join(outputDir, `${seed.id}.json`));
    assert.equal(artifact.evidence.status, 'draft');
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

test('production compilation refuses seeds without exact verification inputs', async () => {
  const temp = await mkdtemp(join(tmpdir(), 'poe2-compile-'));
  try {
    const seedsDir = join(temp, 'seeds');
    await mkdir(seedsDir);
    const seed = await readJson('scripts/poe2/builds/fixtures/valid-campaign.json');
    seed.lifecycle = 'production';
    await writeFile(join(seedsDir, `${seed.id}.json`), `${JSON.stringify(seed, null, 2)}\n`);
    await assert.rejects(compilePoe2Seeds({
      seedsDir,
      inputsDir: join(temp, 'missing-inputs'),
      verificationDir: join(temp, 'verification'),
      outputDir: join(temp, 'generated'),
    }), /Verification inputs are incomplete/);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

test('draft and production seeds coexist without draft verification processing production seeds', async () => {
  const temp = await mkdtemp(join(tmpdir(), 'poe2-lifecycle-'));
  try {
    const seedsDir = join(temp, 'seeds');
    const inputsDir = join(temp, 'inputs');
    const outputDir = join(temp, 'generated');
    await mkdir(seedsDir);
    await mkdir(inputsDir);
    const draft = await readJson('src/poe2/builds/seeds/spark-sorceress-chronomancer-draft.json');
    const production = await readJson('scripts/poe2/builds/fixtures/valid-campaign.json');
    production.progression.forEach((step) => {
      step.expectedNodeIds = [];
      step.expectedWeaponSetAssignments = [];
      step.pobCode = 'placeholder';
    });
    await writeFile(join(seedsDir, `${draft.id}.json`), `${JSON.stringify(draft)}\n`);
    await writeFile(join(seedsDir, `${production.id}.json`), `${JSON.stringify(production)}\n`);
    const { artifacts, index } = await compilePoe2Seeds({
      seedsDir, inputsDir, verificationDir: join(temp, 'verification'), outputDir, allowDrafts: true,
    });
    assert.deepEqual(artifacts.map(({ id }) => id), [draft.id]);
    assert.deepEqual(index.builds, []);
    await assert.rejects(() => compilePoe2Seeds({
      seedsDir, inputsDir, verificationDir: join(temp, 'verification'),
      outputDir: join(temp, 'production-output'),
    }), /Verification inputs are incomplete/);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

test('compiler rejects missing and unsupported lifecycle classifications before filtering', async () => {
  const temp = await mkdtemp(join(tmpdir(), 'poe2-lifecycle-invalid-'));
  try {
    const seedsDir = join(temp, 'seeds');
    await mkdir(seedsDir);
    for (const lifecycle of [undefined, 'preview']) {
      const seed = await readJson('scripts/poe2/builds/fixtures/valid-campaign.json');
      if (lifecycle === undefined) delete seed.lifecycle;
      else seed.lifecycle = lifecycle;
      await writeFile(join(seedsDir, `${seed.id}.json`), JSON.stringify(seed));
      await assert.rejects(compilePoe2Seeds({
        seedsDir, allowDrafts: true, outputDir: join(temp, 'generated'),
      }), /lifecycle must be "production" or "draft"/);
    }
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

async function readJsonFrom(path) {
  return JSON.parse(await readFile(path, 'utf8'));
}

test('compiler eligibility binds the report to the current raw verification-input hash', async () => {
  const { createHash } = await import('node:crypto');
  const hash = (value) => createHash('sha256').update(value).digest('hex');
  const seedHash = hash('seed');
  const inputBytes = Buffer.from('{"checkpoints":[]}\n');
  const inputHash = hash(inputBytes);
  const patchFacts = await readJson('src/generated/poe2/builds/patch-facts.json');
  const evidence = {
    reviewer: 'reviewer', evidence: 'https://example.test/review',
    seedSha256: seedHash, oracleSha256: '', patchHash: patchFacts.patchHash,
  };
  const checkpoint = {
    id: 'step', allocatedNodeIds: [], weaponSetAssignments: [],
    measurements: {}, pobCode: 'Y29kZQ==',
    inputSha256: 'a'.repeat(64), codeSha256: 'b'.repeat(64),
  };
  const report = {
    status: 'measured', gameVersion: contract.approval.gameVersion, pobCommit: contract.commit,
    patchHash: patchFacts.patchHash, seedSha256: seedHash, inputSha256: inputHash,
    checkpoints: [checkpoint], review: evidence,
    ratings: ['tankiness', 'singleTarget', 'mapClear', 'cost', 'campaignLeveling'].map((axis) => ({
      ...evidence, axis, score: 3,
    })),
  };
  const facts = {
    seedSha256: report.seedSha256, gameVersion: report.gameVersion,
    pobCommit: report.pobCommit, patchHash: report.patchHash,
    inputSha256: report.inputSha256, checkpoints: report.checkpoints,
  };
  report.oracleSha256 = hash(JSON.stringify(facts));
  report.review.oracleSha256 = report.oracleSha256;
  for (const rating of report.ratings) rating.oracleSha256 = report.oracleSha256;
  const seed = { id: 'build', progression: [{ id: 'step' }] };
  const review = {
    schemaVersion: 1, build: 'build', seedSha256: seedHash, inputSha256: inputHash,
    oracleSha256: report.oracleSha256, patchHash: patchFacts.patchHash,
    review: report.review, ratings: report.ratings,
  };

  assert.equal(isEligibleVerification(report, seedHash, seed, patchFacts.patchHash, inputHash, review), true);
  for (const mutate of [
    (candidate) => { candidate.review.evidence = 'not-a-url'; },
    (candidate) => { candidate.review.evidence = 'https://'; },
    (candidate) => { candidate.review.evidence = 'https://user:pass@example.test/review'; },
    (candidate) => { candidate.review.reviewer = '   '; },
    (candidate) => { candidate.review.seedSha256 = 'f'.repeat(64); },
    (candidate) => { candidate.review.oracleSha256 = 'f'.repeat(64); },
    (candidate) => { candidate.ratings.pop(); },
    (candidate) => { candidate.ratings[0].axis = candidate.ratings[1].axis; },
  ]) {
    const candidate = structuredClone(review);
    mutate(candidate);
    assert.equal(isEligibleVerification(report, seedHash, seed, patchFacts.patchHash, inputHash, candidate), false);
  }
  const changedInputHash = hash(Buffer.from('{"checkpoints":[]}\r\n'));
  assert.notEqual(changedInputHash, inputHash);
  assert.equal(isEligibleVerification(report, seedHash, seed, patchFacts.patchHash, changedInputHash, review), false);
});
