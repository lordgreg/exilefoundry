import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync, inflateSync } from 'node:zlib';

const spike = import.meta.dirname;
const root = join(spike, '../../..');
const cache = join(root, '.cache/poe2-spike');
const upstream = join(cache, 'upstream');
const src = join(upstream, 'src');
const contract = readJson(join(spike, 'contract.json'));
const expected = readJson(join(spike, 'expected.json'));
const ids = Object.keys(contract.desktopMetrics);
const work = join(cache, 'results');
const paths = Object.fromEntries(ids.map(id => [id, join(spike, 'fixtures', `${id}.xml`)]));

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function command(file, args, options) {
  return execFileSync(file, args, {
    encoding: 'utf8', timeout: 60_000, maxBuffer: 8 * 1024 * 1024, ...options,
  });
}

function digest(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

function encode(xml) {
  // PoB's share format retains base64 padding and substitutes the two URL-unsafe characters.
  return deflateSync(xml).toString('base64').replaceAll('+', '-').replaceAll('/', '_');
}

function decode(code) {
  return inflateSync(Buffer.from(code, 'base64url'));
}

function run(mode, files) {
  const env = {
    PATH: process.env.PATH,
    LUA_PATH: './?.lua;../runtime/lua/?.lua;../runtime/lua/?/init.lua',
    LUA_CPATH: `${process.env.POB2_LUA_UTF8_DIR}/?.so`,
    POB2_REPO_ROOT: process.env.POB2_REPO_ROOT,
    POB2_SPIKE: spike,
  };
  const stdout = command('luajit', [join(spike, 'probe.lua'), mode, ...files], { cwd: src, env });
  const lines = stdout.trimEnd().split('\n');
  const records = lines.filter(line => line.startsWith('RESULT ')).map(line => JSON.parse(line.slice(7)));
  assert.equal(records.length, mode === 'measure' ? files.length : 7, stdout);
  return { records, startup: lines.filter(line => !line.startsWith('RESULT ')) };
}

function close(actual, target, tolerance, label) {
  assert(Number.isFinite(actual) && Number.isFinite(target), `${label}: non-finite or absent metric`);
  assert(Math.abs(actual - target) <= tolerance, `${label}: ${actual} vs ${target} (±${tolerance})`);
}

const tolerance = contract.bounds.repeatabilityAbsolute;
function compareMetrics(actual, target, label) {
  assert.deepEqual(Object.keys(actual).sort(), Object.keys(target).sort(), `${label}: metric keys`);
  for (const [key, value] of Object.entries(target)) {
    close(actual[key], value, tolerance, `${label}.${key}`);
  }
}

function compareState(actual, target, label) {
  const { metrics: currentMetrics, ...current } = actual;
  const { metrics: targetMetrics, ...rest } = target;
  assert.deepEqual(current, rest, `${label}: imported state`);
  compareMetrics(currentMetrics, targetMetrics, label);
}

function verifyIdentity(id, state) {
  const fixture = expected.fixtures[id];
  assert.equal(state.tree, '0_5', id);
  assert.equal(state.group, 1, id);
  assert.deepEqual(
    [state.class, state.level, state.skill, state.enemyLevel, state.config.enemyIsBoss, state.nodes],
    [fixture.class, fixture.level, fixture.skill, fixture.enemyLevel, fixture.boss, fixture.nodes], id,
  );
  assert.equal(state.config.enemyLevel, fixture.enemyLevel, id);
  assert.deepEqual(state.groups.map(group => group.gems.map(gem => [gem.name, gem.level])), fixture.groups, id);
  assert(state.groups.every(group => group.enabled && group.gems.every(gem => gem.enabled && gem.quality === 0)), id);
  assert.deepEqual(state.supports, fixture.supports, id);
  assert.deepEqual(Object.keys(state.slots).sort(), fixture.weapon ? ['Weapon 1'] : [], id);
  if (fixture.weapon) assert(state.slots['Weapon 1'].includes(fixture.weapon), id);
  assert.equal(state.minionSkill, fixture.minionSkill, id);
  compareMetrics(state.metrics, fixture.metrics, `${id} baseline`);
}

assert.deepEqual([process.platform, process.arch, process.versions.node],
  [contract.runtime.platform, contract.runtime.arch, contract.runtime.node]);
assert(process.env.POB2_LUA_UTF8_DIR, 'Set POB2_LUA_UTF8_DIR to the pinned lua-utf8 directory');
assert.equal(command('git', ['rev-parse', 'HEAD'], { cwd: upstream }).trim(), contract.commit);
assert.equal(command('git', ['status', '--porcelain', '--untracked-files=all'], { cwd: upstream }).trim(), '');
mkdirSync(work, { recursive: true });

const baseline = {};
const wrapperPaths = {};
const roundTripPaths = {};
const fixtureHashes = {};
let startup;
function writeDecoded(path, original, code) {
  const decoded = decode(code);
  assert.deepEqual(decoded, original, `${path}: zlib/base64 transport`);
  writeFileSync(path, decoded);
}

for (const id of ids) {
  const input = readFileSync(paths[id]);
  const code = encode(input);
  fixtureHashes[id] = digest(input);
  wrapperPaths[id] = join(work, `wrapped-${id}.xml`);
  writeFileSync(join(work, `${id}.code`), code);
  writeDecoded(wrapperPaths[id], input, code);

  const cold = run('measure', [paths[id]]);
  startup ??= cold.startup;
  const [{ state, saved }] = cold.records;
  verifyIdentity(id, state);
  baseline[id] = state;
  compareState(run('measure', [wrapperPaths[id]]).records[0].state, state, `${id} independent cold import`);

  const serialized = Buffer.from(saved);
  const savedCode = encode(serialized);
  roundTripPaths[id] = join(work, `roundtrip-${id}.xml`);
  writeFileSync(join(work, `roundtrip-${id}.code`), savedCode);
  writeDecoded(roundTripPaths[id], serialized, savedCode);
  compareState(run('measure', [roundTripPaths[id]]).records[0].state, state, `${id} SaveDB round trip`);
}
console.log('PASS pinned source/runtime, three fixture identities, cold repeats, three SaveDB/code round trips');

const sequence = ['attack', 'spell', 'minion', 'attack', 'minion', 'spell', 'attack', 'spell', 'minion'];
const warm = run('measure', sequence.map(id => paths[id])).records;
warm.forEach(({ state }, index) => compareState(state, baseline[sequence[index]], `warm #${index + 1} ${sequence[index]}`));
console.log(`PASS ${sequence.join(' → ')} in one LuaJIT process without explicit reset`);

function measureVariant(id, name, before, after) {
  const xml = readFileSync(paths[id], 'utf8');
  assert.equal(xml.split(before).length, 2, name);
  const path = join(work, `${name}.xml`);
  writeFileSync(path, xml.replace(before, after));
  return run('measure', [path]).records[0].state;
}

const plainBow = measureVariant('attack', 'plain-bow', '\n50% increased Physical Damage', '');
assert(plainBow.metrics.hitDps < baseline.attack.metrics.hitDps, 'equipped bow affix must affect Hit DPS');
const noCastSupport = measureVariant('spell', 'no-casting-support', 'gemId="Metadata/Items/Gems/SupportGemArcaneTempo" enabled="true"',
  'gemId="Metadata/Items/Gems/SupportGemArcaneTempo" enabled="false"');
assert(noCastSupport.metrics.speed < baseline.spell.metrics.speed, 'Rapid Casting must affect cast speed');
const modifiers = Object.fromEntries(run('modifiers', [paths.spell]).records.map(record => [record.name, record]));
compareState(modifiers.baseline.state, baseline.spell, 'modifier baseline');
assert.equal(modifiers.supported.count, 1);
assert.equal(modifiers.supported.remainder, undefined);
assert(modifiers.supported.state.metrics.life > baseline.spell.metrics.life, 'supported life modifier must affect Life');
assert.equal(modifiers.listedUnsupported.count, 0);
assert.equal(modifiers.unknown.count, undefined);
assert.equal(modifiers.candidate.count, undefined);
for (const id of ['listedUnsupported', 'unknown', 'candidate']) {
  const { count, remainder, line, state } = modifiers[id];
  assert.equal(remainder?.trim(), line, id);
  assert.equal(state.config.customMods, line, id);
  assert(!count, id);
  compareMetrics(state.metrics, baseline.spell.metrics, id);
}
const itemRecord = modifiers.itemCandidate;
const itemControl = modifiers.itemControl;
assert.equal(itemControl.itemLine, undefined);
assert(itemControl.state.metrics.hitDps > baseline.spell.metrics.hitDps, 'item damage control must affect Hit DPS');
assert.deepEqual(itemRecord.itemLine, { count: 0, remainder: contract.modifiers.candidate });
assert(itemRecord.state.slots['Weapon 1'].includes(contract.modifiers.candidate));
compareMetrics(itemRecord.state.metrics, itemControl.state.metrics, 'candidate item line');
console.log('PASS weapon/support positive controls; modifier parser, item retention and effect controls');

const desktop = expected.desktop;
assert.equal(desktop.portableSha256, contract.portableSha256);
for (const id of ids) {
  const entry = desktop.fixtures[id];
  assert.equal(fixtureHashes[id], entry.fixtureSha256, `${id}: evidence input digest`);
  assert.equal(digest(readFileSync(join(spike, 'desktop-evidence', `${id}-final.png`))), entry.screenshotSha256);
  assert.equal(digest(Buffer.from(readFileSync(join(work, `${id}.code`)))), entry.shareCodeSha256);
  const observed = entry.metrics;
  assert.deepEqual(Object.keys(observed).sort(), Object.keys(contract.desktopMetrics[id]).sort(), id);
  for (const [key, kind] of Object.entries(contract.desktopMetrics[id])) {
    const bound = kind === 'integer' ? contract.bounds.desktopIntegerAbsolute : contract.bounds.desktopOneDecimalAbsolute;
    close(baseline[id].metrics[key], observed[key], bound, `desktop ${id}.${key}`);
  }
}
console.log('PASS pinned desktop readings for three identical share payloads within selected bounds');

const report = {
  startup, fixtureHashes, baseline, sequence,
  controls: { plainBow: plainBow.metrics, noCastSupport: noCastSupport.metrics }, modifiers, desktop,
};
writeFileSync(join(work, 'report.json'), `${JSON.stringify(report, null, 2)}\n`);
console.log(`Evidence: ${join(work, 'report.json')}`);
