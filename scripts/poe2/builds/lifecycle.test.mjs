import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { signPoe2Build, validHumanEvidence } from './human-evidence.mjs';
import { publishPoe2 } from './publish.mjs';
import { parseSignArguments } from './sign.mjs';
import { contract } from '../pob/oracle.mjs';

const ROOT = resolve(fileURLToPath(new URL('../../..', import.meta.url)));
const hash = (value) => createHash('sha256').update(value).digest('hex');
const json = (value) => `${JSON.stringify(value, null, 2)}\n`;
const axes = ['tankiness', 'singleTarget', 'mapClear', 'cost', 'campaignLeveling'];
const ratings = Object.fromEntries(axes.map((axis) => [axis, {
  score: 3, evidence: `https://example.test/ratings/${axis}`,
}]));

async function writeJson(path, value) {
  await writeFile(path, json(value));
}

test('sign writes deterministic sidecar bound to current seed, input, report and patch without changing measurement input', async () => {
  const temp = await mkdtemp(join(tmpdir(), 'poe2-sign-'));
  try {
    const seedsDir = join(temp, 'seeds');
    const inputsDir = join(temp, 'inputs');
    const reportsDir = join(temp, 'reports');
    const reviewDir = join(temp, 'reviews');
    await Promise.all([seedsDir, inputsDir, reportsDir].map((path) => mkdir(path)));
    const seed = JSON.parse(await readFile(resolve(ROOT, 'scripts/poe2/builds/fixtures/valid-campaign.json'), 'utf8'));
    for (const step of seed.progression) {
      step.pobCode = 'code';
    }
    const seedBytes = Buffer.from(json(seed));
    const inputBytes = Buffer.from(json({ checkpoints: seed.progression.map(({ id }) => ({ id, pobCode: 'code' })) }));
    await writeFile(join(seedsDir, `${seed.id}.json`), seedBytes);
    await writeFile(join(inputsDir, `${seed.id}.json`), inputBytes);
    const patchFactsPath = join(temp, 'patch-facts.json');
    await writeFile(patchFactsPath, await readFile(resolve(ROOT, 'src/generated/poe2/builds/patch-facts.json')));
    const report = {
      status: 'measured', seedSha256: hash(seedBytes), gameVersion: contract.approval.gameVersion,
      pobCommit: contract.commit, patchHash: JSON.parse(await readFile(patchFactsPath)).patchHash,
      inputSha256: hash(inputBytes),
      checkpoints: seed.progression.map(({ id, pobCode }) => ({
        id, pobCode, measurements: { life: 2 },
        inputSha256: 'a'.repeat(64), codeSha256: 'b'.repeat(64),
      })),
    };
    report.oracleSha256 = hash(Buffer.from(JSON.stringify({
      seedSha256: report.seedSha256, gameVersion: report.gameVersion,
      pobCommit: report.pobCommit, patchHash: report.patchHash,
      inputSha256: report.inputSha256, checkpoints: report.checkpoints,
    })));
    await writeJson(join(reportsDir, `${seed.id}.json`), report);
    const options = {
      build: seed.id, reviewer: 'Reviewer', evidenceUrl: 'https://example.test/review',
      ratings, seedsDir, inputsDir, reportsDir, reviewDir, patchFactsPath,
    };
    const first = await signPoe2Build(options);
    const firstBytes = await readFile(join(reviewDir, `${seed.id}.json`), 'utf8');
    const second = await signPoe2Build(options);
    assert.deepEqual(first, second);
    assert.equal(await readFile(join(reviewDir, `${seed.id}.json`), 'utf8'), firstBytes);
    assert.equal(await readFile(join(inputsDir, `${seed.id}.json`), 'utf8'), inputBytes.toString());
    assert.equal(first.inputSha256, hash(inputBytes));
    assert.equal(validHumanEvidence(first, {
      seedSha256: report.seedSha256, oracleSha256: report.oracleSha256, patchHash: report.patchHash,
    }), true);
    const wrongSeed = structuredClone(first);
    wrongSeed.review.seedSha256 = 'f'.repeat(64);
    assert.equal(validHumanEvidence(wrongSeed, {
      seedSha256: report.seedSha256, oracleSha256: report.oracleSha256, patchHash: report.patchHash,
    }), false);
    const wrongOracle = structuredClone(first);
    wrongOracle.ratings[0].oracleSha256 = 'f'.repeat(64);
    assert.equal(validHumanEvidence(wrongOracle, {
      seedSha256: report.seedSha256, oracleSha256: report.oracleSha256, patchHash: report.patchHash,
    }), false);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

test('sign refuses missing or non-production seeds without creating sidecars', async () => {
  const temp = await mkdtemp(join(tmpdir(), 'poe2-sign-block-'));
  try {
    const seedsDir = join(temp, 'seeds');
    const reviewDir = join(temp, 'reviews');
    await mkdir(seedsDir);
    await assert.rejects(signPoe2Build({
      build: 'absent', reviewer: 'Reviewer', evidenceUrl: 'https://example.test/review',
      ratings, seedsDir, inputsDir: join(temp, 'inputs'), reportsDir: join(temp, 'reports'),
      patchFactsPath: join(temp, 'facts'), reviewDir,
    }), /production seed not found; no sign-off was written/);
    assert.deepEqual(await (await import('node:fs/promises')).readdir(temp), ['seeds']);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

test('sign CLI rejects duplicate, unknown and malformed rating options without truncating URLs', () => {
  const args = [
    '--build', 'fixture', '--by', 'Reviewer', '--evidence', 'https://example.test/review',
    '--rating', 'tankiness=3',
    '--rating-evidence', 'tankiness=https://example.test/rating?source=a=b',
  ];
  assert.equal(parseSignArguments(args).ratings.tankiness.evidence, 'https://example.test/rating?source=a=b');
  assert.throws(() => parseSignArguments([...args, '--rating-evidence', 'tankiness=https://example.test/other']), /duplicate rating evidence/);
  assert.throws(() => parseSignArguments([...args, '--rating-evidence', 'invented=https://example.test/other']), /unknown rating axis/);
  assert.throws(() => parseSignArguments([...args, '--rating', 'mapClear=3.0']), /invalid rating score/);
  assert.throws(() => parseSignArguments([...args, '--by', 'Another']), /duplicate --by/);
});

test('publish remains blocked without reviewed capabilities and leaves output untouched', async () => {
  const temp = await mkdtemp(join(tmpdir(), 'poe2-publish-block-'));
  try {
    const outputDir = join(temp, 'production');
    await mkdir(outputDir);
    const sentinel = join(outputDir, 'sentinel.json');
    await writeFile(sentinel, '{"keep":true}\n');
    await assert.rejects(publishPoe2({ outputDir }), /reviewed production progression registry and specialist adapter.*no artifact was written/);
    assert.equal(await readFile(sentinel, 'utf8'), '{"keep":true}\n');
    assert.deepEqual(await (await import('node:fs/promises')).readdir(outputDir), ['sentinel.json']);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

async function publishFixture(run) {
  const temp = await mkdtemp(join(tmpdir(), 'poe2-publish-test-'));
  try {
    const seedsDir = join(temp, 'seeds');
    const outputDir = join(temp, 'production');
    const verificationDir = join(temp, 'production-verification');
    const stage = { status: 'validated', result: { evidence: [{ rule: 'reviewed' }] } };
    const seed = { id: 'fixture', lifecycle: 'production' };
    await mkdir(seedsDir);
    await mkdir(outputDir);
    await writeJson(join(seedsDir, 'fixture.json'), seed);
    await writeFile(join(outputDir, 'reserved.txt'), 'preserve');
    const compile = async ({ outputDir: stagedOutput, verificationDir: stagedReports }) => {
      await mkdir(stagedReports, { recursive: true });
      await writeJson(join(stagedOutput, 'fixture.json'), {
        id: 'fixture', evidence: { status: 'verified' },
      });
      await writeJson(join(stagedOutput, 'index.json'), {
        builds: [{ id: 'fixture' }],
      });
      return { index: { builds: [{ id: 'fixture' }] } };
    };
    const options = {
      seedsDir, outputDir, verificationDir,
      validatePoe2Progression: () => stage, registry: {}, adapter: {},
      compile,
      roundTrip: async () => true,
    };
    await run({ temp, outputDir, options });
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}

test('publish rejects zero production seeds without touching output', async () => {
  await publishFixture(async ({ outputDir, options }) => {
    await writeJson(join(options.seedsDir, 'fixture.json'), { id: 'fixture', lifecycle: 'draft' });
    await assert.rejects(publishPoe2(options), /No production PoE 2 build seeds/);
    assert.equal(await readFile(join(outputDir, 'reserved.txt'), 'utf8'), 'preserve');
  });
});

test('publish rejects invalid progression evidence and round-trip failure without writes', async () => {
  for (const change of [
    ({ options }) => { options.validatePoe2Progression = () => ({ status: 'validated', result: { evidence: {} } }); },
    ({ options }) => { options.roundTrip = async () => { throw new Error('round trip failed'); }; },
  ]) {
    await publishFixture(async (fixture) => {
      change(fixture);
      await assert.rejects(publishPoe2(fixture.options));
      assert.equal(await readFile(join(fixture.outputDir, 'reserved.txt'), 'utf8'), 'preserve');
      assert.deepEqual((await readdir(fixture.temp)).sort(), ['production', 'seeds']);
    });
  }
});

test('publish rejects ineligible compilation without changing output', async () => {
  await publishFixture(async ({ outputDir, options }) => {
    options.compile = async ({ outputDir: stagedOutput, verificationDir }) => {
      await mkdir(verificationDir, { recursive: true });
      await writeJson(join(stagedOutput, 'fixture.json'), {
        id: 'fixture', evidence: { status: 'draft' },
      });
      return { index: { builds: [] } };
    };
    await assert.rejects(publishPoe2(options), /not eligible for publication/);
    assert.equal(await readFile(join(outputDir, 'reserved.txt'), 'utf8'), 'preserve');
  });
});

test('publish requires an exact production catalogue with no unexpected or duplicate artifacts', async () => {
  for (const ids of [['unexpected'], ['fixture', 'unexpected'], ['fixture', 'fixture']]) {
    await publishFixture(async ({ outputDir, options }) => {
      options.compile = async ({ outputDir: stagedOutput, verificationDir }) => {
        await mkdir(verificationDir, { recursive: true });
        await writeJson(join(stagedOutput, 'fixture.json'), {
          id: 'fixture', evidence: { status: 'verified' },
        });
        return { index: { builds: ids.map((id) => ({ id })) } };
      };
      await assert.rejects(publishPoe2(options));
      assert.equal(await readFile(join(outputDir, 'reserved.txt'), 'utf8'), 'preserve');
    });
  }
});

test('publish restores output if promotion rename fails', async () => {
  await publishFixture(async ({ outputDir, temp, options }) => {
    const realRename = (await import('node:fs/promises')).rename;
    let renames = 0;
    options.renamePath = async (...args) => {
      renames += 1;
      if (renames === 2) throw new Error('injected promotion rename failure');
      return realRename(...args);
    };
    await assert.rejects(publishPoe2(options), /injected promotion rename failure/);
    assert.equal(await readFile(join(outputDir, 'reserved.txt'), 'utf8'), 'preserve');
    assert.deepEqual((await readdir(temp)).sort(), ['production', 'seeds']);
  });
});

test('publish promotes validated staged output, binds exact evidence and preserves unrelated files', async () => {
  await publishFixture(async ({ outputDir, options }) => {
    await publishPoe2(options);
    const artifact = JSON.parse(await readFile(join(outputDir, 'fixture.json'), 'utf8'));
    assert.deepEqual(artifact.evidence.progression, [{ rule: 'reviewed' }]);
    assert.equal(await readFile(join(outputDir, 'reserved.txt'), 'utf8'), 'preserve');
    assert.deepEqual((await readdir(outputDir)).sort(), ['fixture.json', 'index.json', 'reserved.txt']);
  });
});
