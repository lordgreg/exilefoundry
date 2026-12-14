#!/usr/bin/env node
/** Verify the browser-generated PoB1 code with the real pinned headless importer.
 * Unlike the old code-hash/count check, this checks every actual allocation,
 * socket, item and gem group in every set, not just the active endgame build.
 * Needs LuaJIT and lua-utf8; npm test remains offline and runtime-independent.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';
import { Window } from 'happy-dom';
import { generatePob1 } from '../../src/core/builds/pob1-export.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const PIN = JSON.parse(readFileSync(join(ROOT, 'src/core/builds/pob1-metadata.json'), 'utf8'));
const BUILDS = join(ROOT, 'src/generated/poe1/builds');
const WORK = join(ROOT, '.cache/pob1-check');
const LUA = join(ROOT, 'scripts/builds-poe1/pob1-runtime.lua');
const flags = process.argv.slice(2);
const onlyBuild = flags.find(arg => arg.startsWith('--build='))?.split('=')[1];
if (flags.some(arg => arg !== '--check' && !arg.startsWith('--build='))) throw new Error('Use --build=<id> to verify one build');
const source = resolve(process.env.POB1_SOURCE ?? join(ROOT, '.cache/pob'));
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: source, encoding: 'utf8' }).trim();
assert.equal(head, PIN.commit, 'PoB1 source must match the browser metadata pin');
assert.equal(execFileSync('git', ['rev-parse', PIN.ref + '^{commit}'], { cwd: source, encoding: 'utf8' }).trim(), head);
assert.equal(execFileSync('git', ['status', '--porcelain', '--untracked-files=no'], { cwd: source, encoding: 'utf8' }).trim(), '');
const luaCpath = process.env.POB1_LUA_CPATH;
const env = {
  ...process.env,
  LUA_PATH: './?.lua;../runtime/lua/?.lua;../runtime/lua/?/init.lua;;',
  ...(luaCpath ? { LUA_CPATH: `${resolve(luaCpath)}/?.so;;` } : {}),
};
// Relative executable paths supplied by the calling shell must not resolve
// inside the PoB checkout when the Lua process changes directory.
const lua = process.env.POB1_LUAJIT ?? 'luajit';
const executable = lua.includes('/') ? resolve(lua) : lua;
const parser = new (new Window()).DOMParser();
const sortedNumbers = entries => [...new Set(entries)].sort((a, b) => a - b);
const sortedSlots = entries => entries.sort((a, b) => a.slot.localeCompare(b.slot));
const trimRaw = raw => raw.trim().split(/\r?\n/).map(line => line.trim()).join('\n');
const num = (element, key) => Number(element.getAttribute(key));
const attr = (element, key) => element.getAttribute(key);
const nodes = element => attr(element, 'nodes').split(',').filter(Boolean).map(Number);
const list = (element, query) => [...element.querySelectorAll(query)];
const same = (actual, expected, label) => assert.deepEqual(actual, expected, label);
const slotName = slot => ({ Shield: 'Weapon 2', ring: 'Ring 2' })[slot] ?? slot;
// Pinned PoB1 clamps this historically frozen gem to its supported maximum.
// Preserve the authored level in XML and verify the exact documented importer
// change; any different lost gem or level remains a hard failure.
const KNOWN_CONVOCATION_CLAMPS = {
  'absolution-guardian': { 'leveling-38-68': 19, 'maps-white': 20, 'maps-red': 20, 'endgame-pinnacle': 21 },
  'animate-weapon-necromancer': { 'leveling-38-68': 19, 'maps-white': 20, 'maps-red': 20, 'endgame-pinnacle': 21 },
  'meta-animate-weapon-ranged-arms-necromancer': { 'maps-white': 20, 'maps-red': 20, 'endgame-pinnacle': 21 },
  'skeletons-of-mages-necromancer': { 'leveling-38-68': 19, 'maps-white': 20, 'maps-red': 20, 'endgame-pinnacle': 21 },
  'summon-skeletons-necromancer': { 'leveling-38-68': 19, 'maps-white': 20, 'maps-red': 20, 'endgame-pinnacle': 21 },
};
const importGemLevel = (build, step, name, level) =>
  name === 'Convocation' && KNOWN_CONVOCATION_CLAMPS[build]?.[step] === level ? 10 : level;
const check = (state, parsed, build, checkpoints) => {
  const tree = parsed.querySelector('Tree');
  const skills = parsed.querySelector('Skills');
  const items = parsed.querySelector('Items');
  const config = parsed.querySelector('Config');
  const configSets = list(config, 'ConfigSet');
  const buildElement = parsed.querySelector('Build');
  const specs = list(tree, 'Spec');
  const itemSets = list(items, 'ItemSet');
  const skillSets = list(skills, 'SkillSet');
  same([num(tree, 'activeSpec'), num(skills, 'activeSkillSet'), num(items, 'activeItemSet')], [1, 1, 1], 'encoded active selectors');
  same([state.activeSpec, state.activeSkillSet, state.activeItemSet, state.activeConfigSet], [1, 1, 1, 1], 'loaded active selectors');
  same(state.level, 1, 'character level');
  same(state.class, build.class, 'character class');
  same(attr(buildElement, 'ascendClassName'), 'None', 'opening build ascendancy');
  same(state.ascendancy, 'None', 'opening loaded ascendancy');
  same(specs.length, checkpoints.length, 'encoded checkpoint count');
  same([state.specs.length, state.skillSets.length, state.itemSets.length, state.configSets.length], [specs.length, specs.length, specs.length, specs.length], 'loaded checkpoint counts');

  const actualItems = new Map(state.items.map(item => [item.id, item]));
  const encodedItems = list(items, 'Item');
  same(actualItems.size, encodedItems.length, 'every item parsed (including socketed jewels)');
  for (const item of encodedItems) {
    const id = num(item, 'id');
    const loaded = actualItems.get(id);
    assert.ok(loaded, `missing item ${id}`);
    same(trimRaw(loaded.raw), trimRaw(item.textContent), `item ${id} raw text`);
    const socketLine = trimRaw(item.textContent).split('\n').find(line => line.startsWith('Sockets: '));
    if (socketLine) {
      const sockets = socketLine.slice('Sockets: '.length).split(' ').flatMap((group, index) => group.split('-').map(color => ({ color, group: index })));
      same(loaded.sockets, sockets, `item ${id} socket colors/link groups`);
    }
  }

  let itemOffset = 0;
  let clampedGems = 0;
  for (let i = 0; i < specs.length; i++) {
    const spec = specs[i];
    const expected = checkpoints[i];
    const label = `${expected.id} level ${expected.level}`;
    const loaded = state.specs[i];
    const configInput = name => attr(configSets[i].querySelector(`Input[name="${name}"]`), 'string');
    const configChoices = [configInput('bandit'), configInput('pantheonMajorGod'), configInput('pantheonMinorGod')];
    same([state.configSets[i].bandit, state.configSets[i].major, state.configSets[i].minor], configChoices, `${label} loaded bandit/Pantheon choices`);
    const pantheon = id => id === 'brineking' ? 'TheBrineKing' : id ? id[0].toUpperCase() + id.slice(1) : 'None';
    const bandit = ({ 'kill-all': 'None', alira: 'Alira', oak: 'Oak', kraityn: 'Kraityn' })[build.bandit] ?? 'None';
    same(configChoices, expected.id === 'level-1' ? ['None', 'None', 'None'] : [bandit, pantheon(build.pantheon?.major), pantheon(build.pantheon?.minor)], `${label} canonical bandit/Pantheon choices`);
    same([loaded.title, state.skillSets[i].title, state.itemSets[i].title], [attr(spec, 'title'), attr(skillSets[i], 'title'), attr(itemSets[i], 'title')], `${label} set titles`);
    same(loaded.class, build.class, `${label} spec class`);
    same(loaded.ascendClassId, num(spec, 'ascendClassId'), `${label} ascendancy ID`);
    same(loaded.classId, num(spec, 'classId'), `${label} class ID`);
    same(loaded.treeVersion, attr(spec, 'treeVersion'), `${label} tree version`);
    // The pinned importer always adds the selected class and ascendancy starts
    // (free nodes). No other loaded allocation is allowed to be invented.
    const encodedNodes = sortedNumbers([...nodes(spec), loaded.classStart, loaded.ascendancyStart].filter(Number.isInteger));
    same(sortedNumbers(loaded.nodes), encodedNodes, `${label} exact passive node IDs (including free starts)`);
    const sockets = list(spec, 'Sockets Socket').map(socket => ({ nodeId: num(socket, 'nodeId'), itemId: num(socket, 'itemId') })).sort((a, b) => a.nodeId - b.nodeId);
    same(loaded.sockets, sockets, `${label} jewel sockets and item IDs`);
    for (const socket of loaded.sockets) assert.ok(actualItems.has(socket.itemId), `${label} jewel item ${socket.itemId} parsed`);
    const groups = list(skillSets[i], 'Skill');
    const loadedGroups = state.skillSets[i].groups;
    same(loadedGroups.length, groups.length, `${label} skill group count`);
    for (let j = 0; j < groups.length; j++) {
      const group = groups[j], actual = loadedGroups[j];
      same(actual.slot, attr(group, 'slot') ?? undefined, `${label} group ${j + 1} socket slot`);
      const gems = list(group, 'Gem');
      same(actual.gems.length, gems.length, `${label} group ${j + 1} gem count`);
      for (let k = 0; k < gems.length; k++) {
        const gem = gems[k], resolved = actual.gems[k];
        const authoredLevel = num(gem, 'level');
        const expectedLevel = importGemLevel(build.id, expected.id, attr(gem, 'nameSpec'), authoredLevel);
        if (expectedLevel !== authoredLevel) {
          clampedGems++;
          console.warn(`${build.id}/${expected.id}: pinned importer clamps Convocation ${authoredLevel} to ${expectedLevel}; original authored level retained in XML`);
        }
        same([resolved.name, resolved.level, resolved.quality], [attr(gem, 'nameSpec'), expectedLevel, num(gem, 'quality')], `${label} gem ${j + 1}/${k + 1}`);
        assert.ok(resolved.supported, `${label} gem ${resolved.name} did not resolve to actual pinned gem/skill data`);
      }
    }
    const slots = sortedSlots(list(itemSets[i], 'Slot').map(slot => ({ slot: attr(slot, 'name'), itemId: num(slot, 'itemId'), active: attr(slot, 'active') === 'true' })).filter(slot => slot.itemId > 0));
    same(sortedSlots(state.itemSets[i].slots), slots, `${label} exact equipment and flask slots`);
    for (const slot of state.itemSets[i].slots) assert.ok(actualItems.has(slot.itemId), `${label} equipped item ${slot.itemId} parsed`);

    const measurement = build.measurements?.[expected.id];
    if (!measurement) {
      same(loaded.nodes.filter(id => !loaded.starts.includes(id)), [], `${label} no authored opening passives`);
      same([slots.length, groups.length, sockets.length], [0, 0, 0], `${label} no invented opening equipment/gems/jewels`);
      continue;
    }
    same(expected.level, measurement.level, `${label} canonical character level`);
    const normalLoaded = loaded.nodes.filter(id => !loaded.ascendancyNodes.includes(id) && !loaded.starts.includes(id));
    const normalAuthored = measurement.tree.nodes.map(node => node.id).filter(id => id !== measurement.tree.start && !loaded.starts.includes(id));
    same(sortedNumbers(normalLoaded), sortedNumbers(normalAuthored), `${label} exact canonical paid-passive IDs`);
    if (measurement.ascendancyNodeIds) {
      same(sortedNumbers(loaded.ascendancyNodes), sortedNumbers(measurement.ascendancyNodeIds.filter(id => !loaded.starts.includes(id))), `${label} exact frozen ascendancy IDs`);
    }
    same(groups.length, measurement.gems.length, `${label} canonical socket group count`);
    for (const [j, authored] of measurement.gems.entries()) {
      same(attr(groups[j], 'slot'), slotName(authored.slot), `${label} canonical gem group slot`);
      const encoded = list(groups[j], 'Gem').map(gem => [attr(gem, 'nameSpec'), num(gem, 'level'), num(gem, 'quality')]);
      same(encoded, authored.gems.map(gem => [gem.name, gem.level, gem.quality ?? 0]), `${label} canonical gem names/levels/quality in XML`);
    }
    // Every authored item (including conflicting targets retained in the pool)
    // receives an ID in checkpoint/gear order. Independently compare identity,
    // rarity, modifiers and item level, then validate the exact equipped IDs.
    const expectedSlots = new Map();
    for (const item of measurement.gear) {
      const encoded = encodedItems[itemOffset++];
      const id = num(encoded, 'id');
      const actual = actualItems.get(id);
      same([actual.base, actual.rarity], [item.base, item.rarity], `${label} canonical gear ${item.slot}`);
      const rawLines = trimRaw(actual.raw).split('\n');
      assert.ok(rawLines.includes(`Item Level: ${item.ilvl}`), `${label} ${item.slot} canonical item level`);
      if (item.rarity === 'UNIQUE' && item.pobItemText) {
        const stable = text => trimRaw(text).split('\n').filter(line => !/^Sockets:|^Item Level:/.test(line));
        same(stable(actual.raw), stable(item.pobItemText), `${label} ${item.slot} frozen unique text`);
      } else {
        for (const mod of item.mods ?? []) assert.ok(rawLines.includes(mod), `${label} ${item.slot} missing exact mod ${mod}`);
        for (const implicit of item.implicits ?? []) {
          assert.ok(rawLines.some(line => line.endsWith(implicit.mod)), `${label} ${item.slot} missing exact implicit ${implicit.mod}`);
        }
      }
      if (item.slot.startsWith('Jewel ')) {
        const jewel = measurement.tree.jewels?.find(jewel => jewel.label === item.slot);
        if (jewel) assert.ok(sockets.some(socket => socket.nodeId === jewel.node && socket.itemId === id), `${label} ${item.slot} assigned to exact canonical jewel socket`);
      } else expectedSlots.set(slotName(item.slot), id);
    }
    for (const [index, flask] of (measurement.flasks ?? []).entries()) {
      const id = num(encodedItems[itemOffset++], 'id');
      same(actualItems.get(id).base, flask.name, `${label} canonical flask item ${index + 1}`);
      if (index < 5) expectedSlots.set(`Flask ${index + 1}`, id);
    }
    same(slots.map(slot => [slot.slot, slot.itemId]), [...expectedSlots].sort(([a], [b]) => a.localeCompare(b)), `${label} canonical equipment/flask slot assignments`);
    const authoredFlasks = (measurement.flasks ?? []).map(flask => flask.name).sort();
    const loadedFlasks = slots.filter(slot => slot.slot.startsWith('Flask ')).map(slot => actualItems.get(slot.itemId).base).sort();
    same(loadedFlasks, authoredFlasks, `${label} exact canonical flasks`);
    const authoredJewels = (measurement.tree.jewels ?? []).map(jewel => jewel.node).sort((a, b) => a - b);
    same(sockets.map(socket => socket.nodeId), authoredJewels, `${label} exact authored passive jewel sockets`);
  }
  same(itemOffset, encodedItems.length, 'all and only authored gear/flasks serialized');
  return clampedGems;
};

mkdirSync(WORK, { recursive: true });
const generated = [];
for (const name of readdirSync(BUILDS).sort()) {
  if (!name.endsWith('.json') || (onlyBuild && name !== `${onlyBuild}.json`)) continue;
  const build = JSON.parse(readFileSync(join(BUILDS, name), 'utf8'));
  if (!build.id || !build.measurements) continue;
  const result = await generatePob1(build);
  assert.match(result.code, /^[A-Za-z0-9_-]+={0,2}$/);
  const decoded = inflateSync(Buffer.from(result.code, 'base64url')).toString('utf8');
  same(decoded, result.xml, `${build.id} exact compressed code round-trip`);
  const parsed = parser.parseFromString(decoded, 'application/xml');
  same(parsed.documentElement.nodeName, 'PathOfBuilding', `${build.id} XML root`);
  const path = join(WORK, `${build.id}.xml`);
  writeFileSync(path, decoded);
  generated.push({ build, result, parsed, path });
}
assert.ok(generated.length, 'no compiled builds to validate');
const output = execFileSync(executable, [LUA, ...generated.map(entry => entry.path)], {
  cwd: join(source, 'src'), env, encoding: 'utf8', maxBuffer: 128 * 1024 * 1024, timeout: 600_000,
});
const states = output.split('\n').filter(line => line.startsWith('POBJSON ')).map(line => JSON.parse(line.slice(8)));
same(states.length, generated.length, 'headless importer returned one result per build');
let failures = 0;
let steps = 0;
let clampedGems = 0;
for (const [i, entry] of generated.entries()) {
  try {
    same(states[i].path, entry.path, 'runtime file identity');
    clampedGems += check(states[i], entry.parsed, entry.build, entry.result.steps);
    steps += entry.result.steps.length;
    console.log(`${entry.build.id}: verified ${entry.result.steps.length} checkpoints`);
  } catch (error) {
    failures++;
    console.error(`${entry.build.id}: ${error.message}`);
    if (error.actual !== undefined) console.error('  actual:', JSON.stringify(error.actual), '\n  expected:', JSON.stringify(error.expected));
  }
}
if (failures) throw new Error(`${failures}/${generated.length} PoB1 generated codes failed pinned-runtime validation`);
console.log(`${generated.length} PoB1 guides, ${steps} checkpoints verified; ${clampedGems} documented Convocation level clamps`);
