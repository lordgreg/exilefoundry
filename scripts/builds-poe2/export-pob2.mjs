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
 * group is emitted for both sets. Equipment is an authored target, not a
 * measured snapshot; per-set Spirit reservations are not validated.
 *
 * The pinned headless PoB 2 import is the authority: the script asks it to load
 * the XML, then asserts that every intended passive and ascendancy node survived
 * in every step. Exact authored equipment is exported as targets, not measured snapshots.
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
import { poe2OrderedSteps as orderedSteps, poe2CanonicalCheckpoint } from '../../src/core/poe2/guide-checkpoints.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const BUILDS = resolve(ROOT, 'src/builds-poe2');
const HELPER = resolve(ROOT, 'scripts/builds-poe2/pob2-export.lua');
// PoB2 release v0.25.0 (2026-12-11) is the first release that ships the PoE 2
// 1.0 tree. The tag points at commit `9a094f80`.
const POB2_REF = 'v0.25.0';
// Reviewed importer differences for this pin. Never silently accept new losses.
const KNOWN_IMPORT_DIFFERENCES = JSON.parse(readFileSync(join(dirname(HELPER), 'pob2-known-import-differences.json'), 'utf8'));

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

function stepTitle(step) {
  return `Lv ${step.level} — ${step.label ?? step.main ?? step.id}`;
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

  const checkpoint = poe2CanonicalCheckpoint(guide, step.id);
  const nodes = [];
  const dropped = [];
  for (const [ids, asc] of [[checkpoint.tree, false], [checkpoint.ascendancy, true]]) {
    for (const id of ids) {
      const node = tree.nodes[String(id)];
      if (!node) throw new Error(`${guide.id} ${step.id}: unknown node ${id}`);
      if (['ClassStart', 'AscendClassStart', 'OnlyImage'].includes(node.type)) {
        dropped.push({ id, reason: node.type === 'OnlyImage' ? 'only-image' : 'start' });
        continue;
      }
      if (asc ? node.ascendancyName !== guide.ascendancy : node.ascendancyName) {
        throw new Error(`${guide.id} ${step.id}: wrong allocation category ${id}`);
      }
      nodes.push(id);
    }
  }
  nodes.sort((a, b) => a - b);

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

/** Exact named items only; generic targets stay in notes, never guessed. */
function buildItemSets(guide, built, tree) {
  const items = [];
  const sets = built.map((entry, index) => {
    const snapshot = poe2CanonicalCheckpoint(guide, entry.step.id);
    const slots = [];
    entry.items = {};
    for (const item of [...snapshot.gear, ...snapshot.charms]) {
      const base = item.rarity === 'UNIQUE' ? tree.uniques[item.base] :
        (tree.bases[item.base] ? item.base : item.base.replace(/^(Rare|Magic|Normal) /i, ''));
      const metadata = tree.bases[base];
      if (!metadata) {
        entry.warnings.push(`Gear target ${item.slot}: ${item.base} — ${item.mods.join('; ')} (no exact PoB2 base; not equipped)`);
        continue;
      }
      const rarity = item.rarity ?? 'RARE';
      const offhand = ['Shield', 'Focus', 'Quiver', 'Buckler'].includes(metadata.type);
      const explicitSwap = /weapon set 2/i.test(item.note ?? '');
      const slot = item.slot === 'Weapon 2' && (explicitSwap || !offhand)
        ? (offhand ? 'Weapon 2 Swap' : 'Weapon 1 Swap') : item.slot;
      const raw = [`Rarity: ${rarity}`,
        ...(rarity === 'RARE' ? ['Authored target', base] : rarity === 'UNIQUE' ? [item.base, base] : [base]),
        ...(item.ilvl ? [`Item Level: ${item.ilvl}`] : []),
        'Implicits: 0', ...item.mods].join('\n');
      const id = items.length + 1;
      items.push(`<Item id="${id}">${xmlEscape(raw)}</Item>`);
      slots.push(`<Slot name="${xmlEscape(slot)}" itemId="${id}"/>`);
      entry.items[slot] = base;
    }
    return `<ItemSet id="${index + 1}" title="${xmlEscape(stepTitle(entry.step))}" weaponSet="1">${slots.join('')}</ItemSet>`;
  });
  return [...items, ...sets].join('\n');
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
      'Equipment is authored target data, not a measured item snapshot; unresolved generic targets are listed in export notes.',
    exportWarnings.length > 0
      ? `PoB2 export notes\n${exportWarnings.join('\n')}`
      : '',
  ]
    .filter(Boolean)
    .join('\n\n');
}

function buildXml(guide, tree, gemsByName) {
  const steps = orderedSteps(guide);
  const activeIndex = 0;
  if (steps.length === 0 || steps[0].level !== 1) throw new Error(`${guide.id}: no checkpoint step`);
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
  const itemSets = buildItemSets(guide, built, tree);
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
    let { xml, built, activeIndex, steps } = buildXml(guide, tree, gems);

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
    if (state.specs.length !== steps.length || state.skillSets.length !== steps.length || state.itemSets.length !== steps.length) {
      throw new Error(
        `${guide.id}: PoB 2 loaded ${state.specs.length} specs and ${state.skillSets.length} skill sets for ${steps.length} steps`,
      );
    }
    if (state.activeSpec !== activeIndex + 1 || state.activeSkillSet !== activeIndex + 1 || state.activeItemSet !== activeIndex + 1) {
      throw new Error(`${guide.id}: PoB 2 did not open on the published checkpoint`);
    }
    for (const [index, entry] of built.entries()) {
      for (const [slot, base] of Object.entries(entry.items)) {
        if (state.itemSets[index].slots[slot] !== base) throw new Error(
          `${guide.id} ${entry.step.id}: item ${slot} ${base} failed import (got ${state.itemSets[index].slots[slot]})`);
      }
      const specNodes = new Set(state.specs[index].nodes.map(String));
      const missing = entry.nodes.filter((id) => !specNodes.has(String(id)));
      const extra = state.specs[index].nodes.filter((id) => !entry.nodes.includes(id) && !['ClassStart', 'AscendClassStart', 'OnlyImage'].includes(tree.nodes[String(id)]?.type));
      if (extra.length) throw new Error(`${guide.id} ${entry.step.id}: unexpected nodes ${extra.join(', ')}`);
      const knownMissing = KNOWN_IMPORT_DIFFERENCES[guide.id]?.[entry.step.id] ?? [];
      if (JSON.stringify(missing) !== JSON.stringify(knownMissing)) {
        throw new Error(`${guide.id} ${entry.step.id}: unexpected importer difference; expected [${knownMissing}], got [${missing}]`);
      }
      if (missing.length > 0) {
        const warning = `Pinned PoB2 importer dropped authored node IDs: ${missing.join(', ')}. The code preserves the official guide allocations; PoB2 may show fewer points.`;
        entry.warnings.push(warning);
        console.warn(`${guide.id} ${entry.step.id}: ${warning}`);
      }
      if (state.skillSets[index].groups.length === 0) {
        throw new Error(`${guide.id} ${entry.step.id}: PoB 2 loaded no gem groups`);
      }
    }

    // Importer warnings must travel in the code, not just the generator log.
    xml = xml.replace(/<Notes>[\s\S]*?<\/Notes>/, () =>
      `<Notes>${xmlEscape(guideNotes(guide, built, activeIndex))}</Notes>`);
    const code = encode(xml);
    const roundTripPath = join(workDir, `verify-${guide.id}-code.xml`);
    writeFileSync(roundTripPath, decode(code));
    const roundTrip = runLua('verify', roundTripPath);
    if (
      roundTrip.class !== guide.className ||
      roundTrip.level !== built[activeIndex].step.level ||
      JSON.stringify(roundTrip) !== JSON.stringify(state)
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
