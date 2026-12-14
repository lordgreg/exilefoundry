#!/usr/bin/env node
/**
 * Generate the authored PoB 2 share code for every PoE 2 guide.
 *
 * One code carries every authored step as its own passive-tree spec, skill set
 * and item set, the same shape the PoE 1 guides use. PoB 2 has a single global
 * character level, so the code opens on the published checkpoint and each set
 * title carries its modeled level.
 *
 * Per-weapon-set persistent skill activation is not encoded: every authored
 * group is emitted for both sets. The code is a structural tree/skill export
 * and does not validate per-set Spirit reservations or authored gear.
 *
 * The pinned headless PoB 2 import is the authority: the script asks it to load
 * the XML, then asserts that every intended passive and ascendancy node survived
 * in every step. Items are deliberately omitted; the guide's gear is authored
 * target data, not a measured item snapshot.
 *
 * This step needs the pinned PoB 2 checkout and a LuaJIT with lua-utf8. It is
 * not part of `npm test` or the browser build. Use `pob:check:poe2` to verify
 * the committed codes without the PoB 2 runtime. PoB 2 v0.25.0 sources use
 * compound assignment (`+=`), optional chaining (`?.`) and `continue`, so the
 * LuaJIT must parse them; LuaJIT 2.1.1784580905 (the upstream test image) does,
 * older 2.1 builds do not.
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
import { fileURLToPath, pathToFileURL } from 'node:url';
import { deflateSync, inflateSync } from 'node:zlib';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const BUILDS = resolve(ROOT, 'src/builds-poe2');
const HELPER = resolve(ROOT, 'scripts/builds-poe2/pob2-export.lua');
// PoB2 release v0.25.0 (2026-12-11) is the first release that ships the PoE 2
// 1.0 tree. The tag points at commit `9a094f80`.
const POB2_REF = 'v0.25.0';

const GEM_ALIASES = {
  'Bind Spectre': 'Spectre: {0}',
  'Blood Magic': 'Lifetap',
  'Fleeting Remnants II': 'Harmonic Remnants II',
  'Interlude III': 'Remnant Potency III',
  'Mark for Death I': 'Mark for Death',
  'Skeletal Arsonist Minion': 'Skeletal Arsonist',
  'Skeletal Cleric Minion': 'Skeletal Cleric',
  'Skeletal Reaver Minion': 'Skeletal Reaver',
  'Skeletal Sniper Minion': 'Skeletal Sniper',
  'Skeletal Storm Mage Minion': 'Skeletal Storm Mage',
  'Skeletal Warrior Minion': 'Skeletal Warrior',
};

/**
 * Tamed beasts are one PoB 2 gem with a `skillMinion` variant. The pinned
 * PoB 2 table names it `Companion: {0}` and cannot infer which beast the
 * export means, so the authored companion name selects the monster metadata.
 */
const COMPANION_MINIONS = {
  'Companion: Mighty Silverfist': 'Metadata/Monsters/Quadrilla/QuadrillaBossMinion1',
  'Companion: Diretusk Boar': 'Metadata/Monsters/GoreCharger/GoreCharger',
  'Companion: Zekoa, the Headcrusher': 'Metadata/Monsters/Quadrilla/QuadrillaBossMinion2',
  'Companion: Plague Harvester': 'Metadata/Monsters/PlagueBringer/PlagueBringer',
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

/** The step the published code opens on: maps-entry, else the first maps step. */
function checkpointFor(guide) {
  const ids = orderedSteps(guide).map((step) => step.id);
  if (ids.includes('maps-entry')) return 'maps-entry';
  return ids.find((id) => id.startsWith('maps-')) ?? ids[ids.length - 1];
}

function stepTitle(step) {
  return `Lv ${step.level} — ${step.label ?? step.main ?? step.id}`;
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

/**
 * Export a connected authored checkpoint verbatim. The normal closure adds a
 * shortest path to every target, which can add nodes the guide did not author
 * when the authored tree is connected but takes a different branch; a guide
 * with reviewed connected checkpoints opts into exact export instead.
 */
function exactTargets(targets, allowed) {
  const nodes = new Set();
  const dropped = [];
  for (const target of targets) {
    const verdict = allowed(target);
    if (!verdict.ok) {
      dropped.push({ id: target, reason: verdict.reason });
      continue;
    }
    nodes.add(target);
  }
  return { nodes, dropped };
}

export function buildSkillGroups(step, gemsByName) {
  const skills = [];
  const warnings = [];
  let mainSocketGroup = 1;
  const mainName = String(step.main ?? '').toLowerCase();
  for (const group of step.gems ?? []) {
    const resolved = group.gems
      .map((gem) => {
        const name = typeof gem === 'string' ? gem : gem.name;
        const lookup = name.startsWith('Companion: ')
          ? 'Companion: {0}'
          : (GEM_ALIASES[name] ?? name);
        const records = gemsByName[lookup] ?? [];
        if (records.length === 0) {
          warnings.push(`Gem "${name}" has no id in the pinned PoB2 table and is omitted.`);
          return null;
        }
        const minion = COMPANION_MINIONS[name] ?? null;
        if (name.startsWith('Companion: ') && !minion) {
          warnings.push(`Companion "${name}" has no authored skillMinion metadata and is omitted.`);
          return null;
        }
        return { name, record: records[0], minion };
      })
      .filter(Boolean);
    // A meta gem (for example Blasphemy) stays inside the linked socket group;
    // it is not a support record but it must not be split into its own group.
    const active = resolved.find((entry) => !entry.record.support && !entry.record.meta)
      ?? resolved.find((entry) => !entry.record.support);
    if (!active) {
      warnings.push(
        `Gem group "${group.slot ?? 'unnamed'}" has no resolvable active skill and is omitted.`,
      );
      continue;
    }
    const supports = resolved.filter(
      (entry) => entry !== active && (entry.record.support || entry.record.meta),
    );
    const extras = resolved.filter(
      (entry) => entry !== active && !entry.record.support && !entry.record.meta,
    );
    const gemXml = (entry, support) => {
      const level = support
        ? 1
        : Math.min(step.level, entry.record.naturalMaxLevel ?? step.level);
      const minion = entry.minion
        ? ` skillMinion="${xmlEscape(entry.minion)}" skillMinionCalcs="${xmlEscape(entry.minion)}" skillMinionSkill="1" skillMinionSkillCalcs="1"`
        : '';
      return `<Gem count="1" variantId="${xmlEscape(entry.record.variantId)}" nameSpec="${xmlEscape(entry.name)}" level="${level}" quality="0" skillId="${xmlEscape(entry.record.skillId)}" enableGlobal1="true" gemId="${xmlEscape(entry.record.id)}" enabled="true"${minion}/>`;
    };
    const push = (main, supportsForGroup) => {
      const label = group.slot ? ` label="${xmlEscape(group.slot)}"` : '';
      skills.push(
        `<Skill${label} mainActiveSkillCalcs="1" mainActiveSkill="1" enabled="true">${gemXml(main, false)}${supportsForGroup
          .map((entry) => gemXml(entry, Boolean(entry.record.support)))
          .join('')}</Skill>`,
      );
      if (mainName && main.name.toLowerCase() === mainName) mainSocketGroup = skills.length;
    };
    push(active, supports);
    for (const extra of extras) push(extra, []);
  }
  return { skills, warnings, mainSocketGroup };
}

function buildStep(guide, step, tree, gemsByName) {
  const characterClass = tree.classes[guide.className];
  if (!characterClass) throw new Error(`unknown class ${guide.className}`);
  const ascendancy = characterClass.ascendancies[guide.ascendancy];
  if (!ascendancy) throw new Error(`unknown ascendancy ${guide.ascendancy}`);

  const adjacency = new Map();
  for (const [id, node] of Object.entries(tree.nodes)) {
    adjacency.set(Number(id), node.links.map(Number));
  }
  const nodeById = (id) => tree.nodes[String(id)];

  const normalTargets = (guide.tree.checkpoints?.[step.id] ?? []).map(Number);
  const normalAllowed = (id) => {
    const node = nodeById(id);
    if (!node) return { ok: false, reason: 'unknown' };
    if (node.type === 'OnlyImage') return { ok: false, reason: 'only-image' };
    if (node.type === 'ClassStart' || node.type === 'AscendClassStart') {
      return { ok: false, reason: 'start' };
    }
    return node.ascendancyName ? { ok: false, reason: 'ascendancy' } : { ok: true };
  };
  const normal = guide.tree.exactCheckpoints === true
    ? exactTargets(normalTargets, normalAllowed)
    : closure(normalTargets, characterClass.startNodeId, normalAllowed, adjacency);

  const ascendancyTargets = (guide.tree.ascendancyAllocations?.[step.id] ?? []).map(Number);
  const ascendancyAllowed = (id) => {
    const node = nodeById(id);
    if (!node) return { ok: false, reason: 'unknown' };
    if (node.type === 'AscendClassStart') return { ok: false, reason: 'start' };
    return node.ascendancyName === guide.ascendancy
      ? { ok: true }
      : { ok: false, reason: 'wrong-ascendancy' };
  };
  const ascended = guide.tree.exactCheckpoints === true
    ? exactTargets(ascendancyTargets, ascendancyAllowed)
    : closure(ascendancyTargets, ascendancy.startNodeId, ascendancyAllowed, adjacency);

  const dropped = [...normal.dropped, ...ascended.dropped];
  const fatal = dropped.filter((entry) => entry.reason !== 'only-image' && entry.reason !== 'start');
  if (fatal.length > 0) {
    throw new Error(
      `${guide.id} ${step.id}: ${fatal
        .map((entry) => `${entry.id} (${entry.reason})`)
        .join(', ')}; fix the authored tree before exporting`,
    );
  }

  const nodes = [...new Set([...normal.nodes, ...ascended.nodes])].sort((a, b) => a - b);

  const { skills, warnings, mainSocketGroup } = buildSkillGroups(step, gemsByName);
  if (skills.length === 0) throw new Error(`${guide.id} ${step.id}: no resolvable gem groups`);


  return {
    step,
    nodes,
    skills,
    mainSocketGroup,
    dropped,
    warnings,
    characterClass,
    ascendancy,
  };
}

function guideNotes(guide, built, activeIndex) {
  const sections = ['leveling', 'maps', 'bossing']
    .map((key) => {
      const text = guide.guide?.[key]?.text;
      return text ? `${key[0].toUpperCase()}${key.slice(1)}\n${text}` : '';
    })
    .filter(Boolean)
    .join('\n\n');
  const stepList = built
    .map((entry) => {
      const summary = entry.step.summary ? ` — ${entry.step.summary}` : '';
      return `- ${stepTitle(entry.step)}${summary}`;
    })
    .join('\n');
  const active = built[activeIndex]?.step;
  const exportWarnings = built.flatMap((entry) =>
    entry.warnings.map((warning) => `${stepTitle(entry.step)}: ${warning}`),
  );
  return [
    `${guide.name} — ${guide.season ?? 'PoE 2'} ${POB2_REF}`,
    guide.guide?.summary?.text ?? guide.summary,
    sections,
    `Step order\n${stepList}`,
    `PoB has one global character level. This code opens on ${active ? stepTitle(active) : 'the maps checkpoint'}. ` +
      'Switch the passive tree, skill set or item set to read another step; every set is titled with its modeled level. ' +
      'Items are omitted because this guide gear is authored target data, not a measured item snapshot.',
    exportWarnings.length > 0
      ? `PoB2 export notes\n${exportWarnings.join('\n')}`
      : '',
  ]
    .filter(Boolean)
    .join('\n\n');
}

function buildXml(guide, tree, gemsByName) {
  const steps = orderedSteps(guide);
  const activeIndex = steps.findIndex((step) => step.id === checkpointFor(guide));
  if (activeIndex < 0) throw new Error(`${guide.id}: no checkpoint step`);
  const built = steps.map((step) => buildStep(guide, step, tree, gemsByName));
  const active = built[activeIndex];
  const specAttributes = (entry) =>
    `treeVersion="1_0" classId="${entry.characterClass.classId}" classInternalId="${entry.characterClass.integerId}" ascendClassId="${entry.ascendancy.ascendClassId}" masteryEffects=""`;
  const specs = built
    .map(
      (entry) =>
        `<Spec title="${xmlEscape(stepTitle(entry.step))}" ${specAttributes(entry)} nodes="${entry.nodes.join(',')}"/>`,
    )
    .join('\n');
  const skillSets = built
    .map(
      (entry, index) =>
        `<SkillSet id="${index + 1}" title="${xmlEscape(stepTitle(entry.step))}">${entry.skills.join('')}</SkillSet>`,
    )
    .join('\n');
  const itemSets = built
    .map(
      (entry, index) =>
        `<ItemSet id="${index + 1}" title="${xmlEscape(stepTitle(entry.step))}" useSecondWeaponSet="false"/>`,
    )
    .join('\n');
  const notes = xmlEscape(guideNotes(guide, built, activeIndex));
  // `<Build targetVersion>` is the build's game data version, not the tree id:
  // PoB2 `GameVersions.lua` keeps `liveTargetVersion = "0_1"` for 1.0, and
  // `Build:Init` discards any other value into a conversion popup. The tree id
  // lives on each `<Spec treeVersion>` above.
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<PathOfBuilding2>
  <Build viewMode="TREE" className="${xmlEscape(guide.className)}" characterLevelAutoMode="false" targetVersion="0_1" mainSocketGroup="${active.mainSocketGroup}" ascendClassName="${xmlEscape(guide.ascendancy)}" level="${active.step.level}"/>
  <Items activeItemSet="${activeIndex + 1}">
${itemSets}
  </Items>
  <Skills activeSkillSet="${activeIndex + 1}">
${skillSets}
  </Skills>
  <Tree activeSpec="${activeIndex + 1}">
${specs}
  </Tree>
  <Config activeConfigSet="1">
    <ConfigSet id="1">
      <Input number="${active.step.level}" name="enemyLevel"/>
      <Input string="None" name="enemyIsBoss"/>
    </ConfigSet>
  </Config>
  <Notes>${notes}</Notes>
</PathOfBuilding2>`;
  return { xml, built, activeIndex, steps };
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
          'Check out the pinned v0.25.0 tree at .cache/poe2-spike/upstream or pass --source.',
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
    const { xml, built, activeIndex, steps } = buildXml(guide, tree, gems);
    const code = encode(xml);

    // The pinned importer is the oracle: every step's intended nodes and gems
    // must survive, and the code must open on the published checkpoint.
    const verifyPath = join(workDir, `verify-${guide.id}.xml`);
    writeFileSync(verifyPath, xml);
    const state = runLua('verify', verifyPath);
    if (state.class !== guide.className || state.level !== built[activeIndex].step.level) {
      throw new Error(
        `${guide.id}: PoB 2 loaded ${state.class}/${state.level}, expected ${guide.className}/${built[activeIndex].step.level}`,
      );
    }
    if (state.specs.length !== steps.length || state.skillSets.length !== steps.length) {
      throw new Error(
        `${guide.id}: PoB 2 loaded ${state.specs.length} specs and ${state.skillSets.length} skill sets for ${steps.length} steps`,
      );
    }
    if (state.activeSpec !== activeIndex + 1 || state.activeSkillSet !== activeIndex + 1) {
      throw new Error(`${guide.id}: PoB 2 did not open on the published checkpoint`);
    }
    for (const [index, entry] of built.entries()) {
      const specNodes = new Set(state.specs[index].nodes.map(String));
      const missing = entry.nodes.filter((id) => !specNodes.has(String(id)));
      if (missing.length > 0) {
        throw new Error(
          `${guide.id} ${entry.step.id}: PoB 2 dropped ${missing.length} intended node(s): ${missing.join(', ')}`,
        );
      }
      if (state.skillSets[index].groups.length === 0) {
        throw new Error(`${guide.id} ${entry.step.id}: PoB 2 loaded no gem groups`);
      }
    }

    const roundTripPath = join(workDir, `verify-${guide.id}-code.xml`);
    writeFileSync(roundTripPath, decode(code));
    const roundTrip = runLua('verify', roundTripPath);
    if (
      roundTrip.class !== guide.className ||
      roundTrip.level !== built[activeIndex].step.level ||
      roundTrip.specs.length !== steps.length
    ) {
      throw new Error(`${guide.id}: the encoded code does not round-trip`);
    }

    const pob = {
      ref: POB2_REF,
      checkpoint: built[activeIndex].step.id,
      code,
      codeHash: createHash('sha256').update(code).digest('hex'),
      steps: steps.map((step) => step.id),
    };
    if (args.check) {
      const current = guide.pob;
      if (
        !current ||
        current.code !== code ||
        current.codeHash !== pob.codeHash ||
        JSON.stringify(current.steps) !== JSON.stringify(pob.steps)
      ) {
        failed = true;
        console.error(`${guide.id}: ${relative(ROOT, path)} is out of date`);
      } else {
        console.log(
          `${guide.id}: ok (${steps.length} steps, opens ${pob.checkpoint}, ${(code.length / 1024).toFixed(1)} KB)`,
        );
      }
      continue;
    }

    const output = {};
    for (const [key, value] of Object.entries(guide)) {
      // Keep the freshly generated block; the existing `pob` must not overwrite it.
      if (key === 'pob') continue;
      output[key] = value;
      if (key === 'ascendancyOrder') output.pob = pob;
    }
    if (!output.pob) output.pob = pob;
    writeFileSync(path, `${JSON.stringify(output, null, 2)}\n`);
    const skipped = built.flatMap((entry) => entry.dropped.filter((node) => node.reason === 'only-image'));
    console.log(
      `${guide.id}: wrote ${steps.length} steps, opens ${pob.checkpoint} (${(code.length / 1024).toFixed(1)} KB)` +
        (skipped.length ? `, skipped ${skipped.length} only-image node(s)` : ''),
    );
  }
  if (failed) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
