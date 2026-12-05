import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkExportedCode, encodeBuild } from './check-code.mjs';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const spellXml = readFileSync(join(repo, 'scripts/spikes/pob2/fixtures/spell.xml'), 'utf8')
  .replace('nameSpec="Spark" level="10"', 'nameSpec="Spark" level="1"');
const samples = {
  spell: { xml: spellXml, class: 'Sorceress', level: 42 },
  spellAlternate: {
    xml: spellXml.replace('string="Boss" name="enemyIsBoss"', 'string="None" name="enemyIsBoss"'),
    class: 'Sorceress',
    level: 42,
  },
};
const tempRoot = process.env.POE2_ORACLE_TEST_ROOT;
const METRIC_ABSOLUTE_TOLERANCE = 1e-6;
const METRIC_RELATIVE_TOLERANCE = 1e-6;

function measure(kind) {
  const sample = samples[kind];
  assert(sample, `unknown integration fixture: ${kind}`);
  const result = checkExportedCode(encodeBuild(sample.xml), {
    tempRoot,
    source: process.env.POB2_SOURCE,
    luaUtf8Dir: process.env.POB2_LUA_UTF8_DIR,
  });
  assert.equal(result.class, sample.class);
  assert.equal(result.tree, '0_5');
  assert.equal(result.level, sample.level);
  assert(result.allocatedNodeIds.length > 0);
  assert.deepEqual(result.allocatedNodeIds, [...result.allocatedNodeIds].sort((a, b) => a - b));
  assert.deepEqual(result.weaponSetAssignments.map(({ weaponSet }) => weaponSet), [1, 2]);
  assert(result.weaponSetAssignments.every(({ nodeIds }) => Array.isArray(nodeIds)));
  assert(Number.isFinite(result.metrics.life) && result.metrics.life > 0);
  const damage = Math.max(result.metrics.hitDps ?? 0, result.metrics.minionHitDps ?? 0);
  assert(Number.isFinite(damage) && damage > 0);
  assert(Number.isFinite(result.metrics.manaRegen) && result.metrics.manaRegen >= 0);
  assert(Number.isFinite(result.metrics.manaSpendRate) && result.metrics.manaSpendRate >= 0);
  assert(Number.isFinite(result.metrics.spirit));
  assert(Number.isFinite(result.metrics.unreservedSpirit) && result.metrics.unreservedSpirit >= 0);
  const spark = result.gemRequirements.find(({ name }) => name === 'Spark');
  assert.equal(spark.level, 1);
  assert.equal(spark.requiredLevel, 0);
  assert.equal(spark.support, false);
  for (const supportName of ['Rapid Casting I', 'Controlled Destruction']) {
    const support = result.gemRequirements.find(({ name }) => name === supportName);
    assert.equal(support.support, true);
    assert.deepEqual(support.compatibleSkills, ['Spark']);
  }
  assert.match(result.inputSha256, /^[a-f0-9]{64}$/);
  assert.equal(result.inputSha256, createHash('sha256').update(sample.xml).digest('hex'));
  assert.match(result.exportedCodeSha256, /^[a-f0-9]{64}$/);
  return result;
}

if (process.argv.includes('--worker')) {
  const kind = process.argv[process.argv.indexOf('--worker') + 1] ?? 'spell';
  process.stdout.write(`${JSON.stringify({ kind, result: measure(kind) })}\n`);
} else {
  test('pinned PoB2 reloads distinct builds safely in parallel and reports unsupported gems', async () => {
    const cache = join(repo, '.cache');
    mkdirSync(cache, { recursive: true });
    const root = mkdtempSync(join(cache, 'poe2-oracle-integration-'));
    try {
      process.env.POE2_ORACLE_TEST_ROOT = root;
      const spell = measure('spell');
      const alternate = measure('spellAlternate');
      assert.notEqual(spell.inputSha256, alternate.inputSha256);
      assert.notEqual(spell.metrics.hitDps, alternate.metrics.hitDps);
      assert.equal(readdirSync(root).length, 0);

      const workers = ['spell', 'spellAlternate'].map((kind) => new Promise((resolvePromise, reject) => {
        const child = spawn(process.execPath, [fileURLToPath(import.meta.url), '--worker', kind], {
          cwd: repo,
          env: { ...process.env, POE2_ORACLE_TEST_ROOT: root },
          stdio: ['ignore', 'pipe', 'inherit'],
        });
        let output = '';
        child.stdout.setEncoding('utf8');
        child.stdout.on('data', chunk => { output += chunk; });
        child.once('error', reject);
        child.once('close', codeValue => {
          if (codeValue !== 0) {
            reject(new Error(`parallel oracle worker exited ${codeValue}`));
            return;
          }
          try {
            const lines = output.trim().split('\n');
            assert.equal(lines.length, 1, `expected one JSON result from ${kind} worker`);
            const payload = JSON.parse(lines[0]);
            assert.equal(payload.kind, kind, `worker payload kind for ${kind}`);
            resolvePromise(payload);
          } catch (error) {
            reject(error);
          }
        });
      }));
      const parallelResults = await Promise.all(workers);
      for (const { kind, result } of parallelResults) {
        const baseline = kind === 'spell' ? spell : kind === 'spellAlternate' ? alternate : null;
        assert(baseline, `unexpected parallel worker fixture: ${kind}`);
        assert.equal(result.inputSha256, baseline.inputSha256, `${kind} input hash`);
        assert.equal(result.exportedCodeSha256, baseline.exportedCodeSha256, `${kind} exported code hash`);
        assert.deepEqual(result.allocatedNodeIds, baseline.allocatedNodeIds, `${kind} allocated nodes`);
        assert.deepEqual(result.weaponSetAssignments, baseline.weaponSetAssignments, `${kind} weapon sets`);
        assert.deepEqual(Object.keys(result.metrics).sort(), Object.keys(baseline.metrics).sort(), `${kind} metric names`);
        for (const [name, value] of Object.entries(baseline.metrics)) {
          if (!Number.isFinite(value)) continue;
          const actual = result.metrics[name];
          assert(Number.isFinite(actual), `${kind} ${name} must be finite`);
          const tolerance = METRIC_ABSOLUTE_TOLERANCE +
            METRIC_RELATIVE_TOLERANCE * Math.max(Math.abs(value), Math.abs(actual));
          assert(Math.abs(actual - value) <= tolerance,
            `${kind} ${name}: expected ${value}, got ${actual} (tolerance ${tolerance})`);
        }
      }
      assert.deepEqual(readdirSync(root), []);

      const unsupportedXml = samples.spell.xml
        .replace('variantId="Spark"', 'variantId="UnsupportedSpark"')
        .replace('nameSpec="Spark"', 'nameSpec="Unsupported Spark"')
        .replace('gemId="Metadata/Items/Gems/SkillGemSpark"', 'gemId="Metadata/Items/Gems/SkillGemUnsupportedSpark"');
      assert.throws(() => checkExportedCode(encodeBuild(unsupportedXml), {
        tempRoot: root,
        source: process.env.POB2_SOURCE,
        luaUtf8Dir: process.env.POB2_LUA_UTF8_DIR,
      }), (error) => error.code === 'UNSUPPORTED_MECHANICS' &&
        error.details.unsupportedMechanics.some((item) => item.includes('unresolved enabled gem')));

      const unmetAttributeXml = readFileSync(join(repo, 'scripts/spikes/pob2/fixtures/attack.xml'), 'utf8');
      assert.throws(() => checkExportedCode(encodeBuild(unmetAttributeXml), {
        tempRoot: root,
        source: process.env.POB2_SOURCE,
        luaUtf8Dir: process.env.POB2_LUA_UTF8_DIR,
      }), (error) => error.code === 'UNSUPPORTED_MECHANICS' &&
        error.details.errors.some((item) => item.includes('requires 48 dexterity')));

      const incompatibleSupportXml = samples.spell.xml.replace(
        'variantId="ControlledDestructionSupport"', 'variantId="AdhesiveGrenadesSupport"',
      ).replace(
        'nameSpec="Controlled Destruction"', 'nameSpec="Adhesive Grenades I"',
      ).replace(
        'skillId="SupportControlledDestructionPlayer"', 'skillId="SupportAdhesiveGrenadesPlayer"',
      ).replace(
        'gemId="Metadata/Items/Gems/SupportGemControlledDestruction"',
        'gemId="Metadata/Items/Gems/SkillGemAdhesiveGrenadesSupport"',
      );
      assert.throws(() => checkExportedCode(encodeBuild(incompatibleSupportXml), {
        tempRoot: root,
        source: process.env.POB2_SOURCE,
        luaUtf8Dir: process.env.POB2_LUA_UTF8_DIR,
      }), (error) => error.code === 'UNSUPPORTED_MECHANICS' &&
        error.details.unsupportedMechanics.some((item) =>
          item.includes('support Adhesive Grenades I cannot apply to any active skill')));

      const overlevelledGemXml = samples.spell.xml.replace(
        'nameSpec="Spark" level="1"',
        'nameSpec="Spark" level="20"',
      );
      assert.throws(() => checkExportedCode(encodeBuild(overlevelledGemXml), {
        tempRoot: root,
        source: process.env.POB2_SOURCE,
        luaUtf8Dir: process.env.POB2_LUA_UTF8_DIR,
      }), (error) => error.code === 'UNSUPPORTED_MECHANICS' &&
        error.details.errors.some((item) =>
          item.includes('enabled gem Spark level 20 requires character level 90')));
      assert.deepEqual(readdirSync(root), []);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
}
