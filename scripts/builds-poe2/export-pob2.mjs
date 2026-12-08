#!/usr/bin/env node
/**
 * Generate the authored PoB 2 share code for every PoE 2 guide.
 *
 * The code is a zlib-compressed PathOfBuilding2 XML built from one authored
 * step. The pinned headless PoB 2 import is the authority: the script asks it
 * to load the XML, then asserts that every intended passive and ascendancy
 * node survived. Items are deliberately omitted; the guide's gear is authored
 * target data, not a measured item snapshot.
 *
 * This step needs the pinned PoB 2 checkout and a LuaJIT with lua-utf8. It is
 * not part of `npm test` or the browser build. Use `pob2:check:poe2` to verify
 * the committed codes without the PoB 2 runtime.
 *
 * Usage:
 *   POB2_LUAJIT=/path/to/luajit POB2_LUA_CPATH=/path/to/lua/5.1 \
 *     node scripts/builds-poe2/export-pob2.mjs
 *   ... --check
 *   ... --guide src/builds-poe2/arc-stormweaver.json
 *   ... --source /path/to/PathOfBuilding-PoE2
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync, inflateSync } from 'node:zlib';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const BUILDS = resolve(ROOT, 'src/builds-poe2');
const HELPER = resolve(ROOT, 'scripts/builds-poe2/pob2-export.lua');
const POB2_REF = 'v0.23.1';

const GEM_ALIASES = {
  'Bind Spectre': 'Spectre: {0}',
  'Blood Magic': 'Lifetap',
  'Fleeting Remnants II': 'Harmonic Remnants II',
  'Interlude III': 'Remnant Potency III',
  'Skeletal Arsonist Minion': 'Skeletal Arsonist',
  'Skeletal Cleric Minion': 'Skeletal Cleric',
  'Skeletal Reaver Minion': 'Skeletal Reaver',
  'Skeletal Sniper Minion': 'Skeletal Sniper',
  'Skeletal Storm Mage Minion': 'Skeletal Storm Mage',
  'Skeletal Warrior Minion': 'Skeletal Warrior',
};

function parseArgs(args) {
  const result = { check: false, guide: null, source: null, luajit: null, luaCpath: null };
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === '--check') result.check = true;
    else if (arg === '--guide') result.guide = args[++index] ?? null;
    else if (arg === '--source') result.source = args[++index] ?? null;
    else if (arg === '--luajit') result.luajit = args[++index] ?? null;
    else if (arg === '--lua-cpath') result.luaCpath = args[++index] ?? null;
    else throw new Error(`unknown argument "${arg}"`);
  }
  return result;
}

function xmlEscape(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function encode(xml) {
  // PoB's share format keeps base64 padding and substitutes the URL-unsafe
  // characters; this is the same transport PoE 1 uses.
  return deflateSync(Buffer.from(xml)).toString('base64').replaceAll('+', '-').replaceAll('/', '_');
}

function decode(code) {
  return inflateSync(Buffer.from(code, 'base64url')).toString('utf8');
}

function orderedSteps(guide) {
  return ['leveling', 'maps', 'endgame'].flatMap((root) => guide.steps[root]?.sub ?? []);
}

/** The step the published code carries: maps-entry, else the first maps step. */
function checkpointFor(guide) {
  const ids = orderedSteps(guide).map((step) => step.id);
  if (ids.includes('maps-entry')) return 'maps-entry';
  return ids.find((id) => id.startsWith('maps-')) ?? ids[ids.length - 1];
}

/** Shortest path to each target; returns every node on those paths. */
function closure(targets, start, allowed, adjacency) {
  const nodes = new Set();
  const dropped = [];
  for (const target of targets) {
    if (target === start) continue;
    const verdict = allowed(target);
    if (!verdict.ok) {
      dropped.push({ id: target, reason: verdict.reason });
      continue;
    }
    const previous = new Map([[start, null]]);
    const queue = [start];
    for (let head = 0; head < queue.length && !previous.has(target); head += 1) {
      for (const next of adjacency.get(queue[head]) ?? []) {
        if (previous.has(next) || (next !== start && !allowed(next).ok)) continue;
        previous.set(next, queue[head]);
        queue.push(next);
      }
    }
    if (!previous.has(target)) {
      dropped.push({ id: target, reason: 'unreachable' });
      continue;
    }
    for (let at = target; at !== null; at = previous.get(at)) nodes.add(at);
  }
  nodes.delete(start);
  return { nodes, dropped };
}

function buildXml(guide, stepId, tree, gemsByName) {
  const characterClass = tree.classes[guide.className];
  if (!characterClass) throw new Error(`unknown class ${guide.className}`);
  const ascendancy = characterClass.ascendancies[guide.ascendancy];
  if (!ascendancy) throw new Error(`unknown ascendancy ${guide.ascendancy}`);

  const steps = orderedSteps(guide);
  const index = steps.findIndex((step) => step.id === stepId);
  if (index < 0) throw new Error(`unknown step ${stepId}`);
  const step = steps[index];

  const adjacency = new Map();
  for (const [id, node] of Object.entries(tree.nodes)) {
    adjacency.set(Number(id), node.links.map(Number));
  }
  const nodeById = (id) => tree.nodes[String(id)];

  const normalTargets = (guide.tree.checkpoints?.[stepId] ?? []).map(Number);
  const normal = closure(
    normalTargets,
    characterClass.startNodeId,
    (id) => {
      const node = nodeById(id);
      if (!node) return { ok: false, reason: 'unknown' };
      if (node.type === 'OnlyImage') return { ok: false, reason: 'only-image' };
      if (node.type === 'ClassStart' || node.type === 'AscendClassStart') {
        return { ok: false, reason: 'start' };
      }
      return node.ascendancyName ? { ok: false, reason: 'ascendancy' } : { ok: true };
    },
    adjacency,
  );

  const ascendancyTargets = (guide.tree.ascendancyAllocations?.[stepId] ?? []).map(Number);
  const ascended = closure(
    ascendancyTargets,
    ascendancy.startNodeId,
    (id) => {
      const node = nodeById(id);
      if (!node) return { ok: false, reason: 'unknown' };
      if (node.type === 'AscendClassStart') return { ok: false, reason: 'start' };
      return node.ascendancyName === guide.ascendancy
        ? { ok: true }
        : { ok: false, reason: 'wrong-ascendancy' };
    },
    adjacency,
  );

  const dropped = [...normal.dropped, ...ascended.dropped];
  const fatal = dropped.filter((entry) => entry.reason !== 'only-image' && entry.reason !== 'start');
  if (fatal.length > 0) {
    throw new Error(
      `${guide.id} ${stepId}: ${fatal
        .map((entry) => `${entry.id} (${entry.reason})`)
        .join(', ')}; fix the authored tree before exporting`,
    );
  }

  const nodes = [...new Set([...normal.nodes, ...ascended.nodes])].sort((a, b) => a - b);

  const skills = [];
  let mainSocketGroup = 1;
  const mainName = String(step.main ?? '').toLowerCase();
  for (const group of step.gems ?? []) {
    const resolved = group.gems
      .map((gem) => {
        const name = typeof gem === 'string' ? gem : gem.name;
        const records = gemsByName[GEM_ALIASES[name] ?? name] ?? [];
        if (records.length === 0) {
          throw new Error(`${guide.id} ${stepId}: gem "${name}" is not in the pinned PoB 2 table`);
        }
        return { name, record: records[0] };
      })
      .filter(Boolean);
    const active = resolved.find((entry) => !entry.record.support);
    if (!active) continue;
    const supports = resolved.filter((entry) => entry.record.support && entry !== active);
    const extras = resolved.filter((entry) => entry !== active && !entry.record.support);
    const gemXml = (entry, support) => {
      const level = support
        ? 1
        : Math.min(step.level, entry.record.naturalMaxLevel ?? step.level);
      return `<Gem count="1" variantId="${xmlEscape(entry.record.variantId)}" nameSpec="${xmlEscape(entry.name)}" level="${level}" quality="0" skillId="${xmlEscape(entry.record.skillId)}" enableGlobal1="true" gemId="${xmlEscape(entry.record.id)}" enabled="true"/>`;
    };
    const push = (main, supportsForGroup) => {
      skills.push(
        `<Skill mainActiveSkillCalcs="1" mainActiveSkill="1" enabled="true">${gemXml(main, false)}${supportsForGroup
          .map((entry) => gemXml(entry, true))
          .join('')}</Skill>`,
      );
      if (mainName && main.name.toLowerCase() === mainName) mainSocketGroup = skills.length;
    };
    push(active, supports);
    for (const extra of extras) push(extra, []);
  }
  if (skills.length === 0) throw new Error(`${guide.id} ${stepId}: no resolvable gem groups`);

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<PathOfBuilding2>
  <Build viewMode="TREE" className="${xmlEscape(guide.className)}" characterLevelAutoMode="false" targetVersion="0_1" mainSocketGroup="${mainSocketGroup}" ascendClassName="${xmlEscape(guide.ascendancy)}" level="${step.level}"/>
  <Items activeItemSet="1"><ItemSet id="1" title="Default"/></Items>
  <Skills activeSkillSet="1"><SkillSet id="1">${skills.join('')}</SkillSet></Skills>
  <Tree activeSpec="1"><Spec nodes="${nodes.join(',')}" treeVersion="0_5" classId="${characterClass.classId}" classInternalId="${characterClass.integerId}" ascendClassId="${ascendancy.ascendClassId}" masteryEffects=""/></Tree>
  <Config activeConfigSet="1"><ConfigSet id="1"><Input number="${step.level}" name="enemyLevel"/><Input string="None" name="enemyIsBoss"/></ConfigSet></Config>
</PathOfBuilding2>`;

  return { xml, nodes, stepId, level: step.level, dropped };
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const source = resolve(args.source ?? process.env.POB2_SOURCE ?? join(ROOT, '.cache/poe2-spike/upstream'));
  const sourceSrc = join(source, 'src');
  const luajit = args.luajit ?? process.env.POB2_LUAJIT ?? 'luajit';
  const luaCpath = args.luaCpath ?? process.env.POB2_LUA_CPATH ?? '';
  for (const file of ['HeadlessWrapper.lua', 'Data/Gems.lua']) {
    try {
      readFileSync(join(sourceSrc, file));
    } catch {
      throw new Error(
        `PoB 2 source not found at ${source} (missing ${file}). ` +
          'Check out the pinned v0.23.1 tree at .cache/poe2-spike/upstream or pass --source.',
      );
    }
  }

  const env = {
    PATH: process.env.PATH,
    LUA_PATH: './?.lua;../runtime/lua/?.lua;../runtime/lua/?/init.lua',
    ...(luaCpath ? { LUA_CPATH: `${luaCpath.replace(/\/$/, '')}/?.so` } : {}),
  };
  const runLua = (mode, ...extra) => {
    const output = execFileSync(luajit, [HELPER, mode, ...extra], {
      cwd: sourceSrc,
      env,
      encoding: 'utf8',
      maxBuffer: 256 * 1024 * 1024,
      timeout: 180_000,
    });
    const line = output.split('\n').find((entry) => entry.startsWith('POBJSON '));
    if (!line) throw new Error(`PoB 2 helper returned no result for ${mode}`);
    return JSON.parse(line.slice('POBJSON '.length));
  };

  const tree = runLua('tree');
  const gems = runLua('gems');
  const workDir = join(ROOT, '.cache/poe2-spike');
  mkdirSync(workDir, { recursive: true });
  const paths = args.guide
    ? [resolve(ROOT, args.guide)]
    : readdirSync(BUILDS)
        .filter((name) => name.endsWith('.json'))
        .sort()
        .map((name) => join(BUILDS, name));

  let failed = false;
  for (const path of paths) {
    const guide = JSON.parse(readFileSync(path, 'utf8'));
    const stepId = checkpointFor(guide);
    const { xml, nodes, level, dropped } = buildXml(guide, stepId, tree, gems);
    const code = encode(xml);

    // The pinned importer is the oracle: every intended node must survive.
    const verifyPath = join(ROOT, `.cache/poe2-spike/verify-${guide.id}.xml`);
    writeFileSync(verifyPath, xml);
    const state = runLua('verify', verifyPath);
    if (state.class !== guide.className || state.level !== level) {
      throw new Error(`${guide.id}: PoB 2 loaded ${state.class}/${state.level}, expected ${guide.className}/${level}`);
    }
    const retained = new Set(state.nodes.map(String));
    const missing = nodes.filter((id) => !retained.has(String(id)));
    if (missing.length > 0) {
      throw new Error(
        `${guide.id}: PoB 2 dropped ${missing.length} intended node(s): ${missing.join(', ')}`,
      );
    }
    const roundTripPath = join(ROOT, `.cache/poe2-spike/verify-${guide.id}-code.xml`);
    writeFileSync(roundTripPath, decode(code));
    const roundTrip = runLua('verify', roundTripPath);
    if (roundTrip.class !== guide.className || roundTrip.level !== level) {
      throw new Error(`${guide.id}: the encoded code does not round-trip`);
    }

    const pob = {
      ref: POB2_REF,
      checkpoint: stepId,
      code,
      codeHash: createHash('sha256').update(code).digest('hex'),
    };
    if (args.check) {
      const current = guide.pob;
      if (!current || current.code !== code || current.codeHash !== pob.codeHash) {
        failed = true;
        console.error(`${guide.id}: ${relative(ROOT, path)} is out of date`);
      } else {
        console.log(`${guide.id}: ok (${stepId}, ${nodes.length} nodes, ${(code.length / 1024).toFixed(1)} KB)`);
      }
      continue;
    }

    const output = {};
    for (const [key, value] of Object.entries(guide)) {
      output[key] = value;
      if (key === 'ascendancyOrder') output.pob = pob;
    }
    if (!output.pob) output.pob = pob;
    writeFileSync(path, `${JSON.stringify(output, null, 2)}\n`);
    const skipped = dropped.filter((entry) => entry.reason === 'only-image');
    console.log(
      `${guide.id}: wrote ${stepId} (${nodes.length} nodes, ${(code.length / 1024).toFixed(1)} KB)` +
        (skipped.length ? `, skipped ${skipped.length} only-image node(s)` : ''),
    );
  }
  if (failed) process.exitCode = 1;
}

main();
