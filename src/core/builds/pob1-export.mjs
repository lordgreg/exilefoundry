import metadata from './pob1-metadata.json' with { type: 'json' };
import baseTypes from '../data/base-types.json' with { type: 'json' };
import { encodePobXml } from './pob-code.mjs';

const escape = (value) => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const node = (tag, attrs = {}, contents = '') => '<' + tag + Object.entries(attrs)
  .filter(([, value]) => value !== undefined).map(([key, value]) => ' ' + key + '="' + escape(value) + '"').join('')
  + (contents ? '>' + contents + '</' + tag + '>' : '/>');
const slotNames = { Shield: 'Weapon 2', ring: 'Ring 2' };
const slotName = (slot) => slotNames[slot] ?? slot;
const bases = new Map(baseTypes.items.map((base) => [base.name, base]));
const validSlots = new Set(['Weapon 1', 'Weapon 2', 'Weapon 1 Swap', 'Weapon 2 Swap', 'Helmet', 'Body Armour', 'Gloves', 'Boots', 'Belt', 'Amulet', 'Ring 1', 'Ring 2']);
const banditChoice = { 'kill-all': 'None', oak: 'Oak', kraityn: 'Kraityn', alira: 'Alira' };
const pantheonChoice = (id) => !id ? 'None' : id === 'brineking' ? 'TheBrineKing' : id[0].toUpperCase() + id.slice(1);

function gemRecord(build, gem) {
  const candidates = metadata.gems[gem.name] ?? [];
  const support = build.gemInfo?.[gem.name]?.support;
  const data = candidates.length === 1 ? candidates[0] : candidates.find((candidate) => candidate.support === support);
  if (!data) throw new Error(`${build.id}: no unambiguous ${metadata.ref} gem ID for ${gem.name}`);
  return data;
}

function gemColor(build, gem) {
  return build.gemInfo?.[gem.name]?.color?.toUpperCase() || gemRecord(build, gem).color;
}

/** One set per authored measurement; the website's first bracket is a level-12 snapshot,
 * not level 1. Introduce only the free class start and empty sets for an honest opening. */
export function pob1Checkpoints(build) {
  const source = build.steps?.flatMap((root) => root.sub) ?? [];
  const steps = source.filter((step) => build.measurements?.[step.id]).map((step) => ({
    ...step,
    snapshot: {
      ...build.measurements[step.id],
      gear: build.gear?.[step.id] ?? build.measurements[step.id].gear ?? [],
    },
    title: `Lv ${build.measurements[step.id].level} — ${step.main}`,
  }));
  if (!steps.length) throw new Error(`${build.id}: no authored checkpoint snapshots`);
  if (steps[0].snapshot.level !== 1) {
    steps.unshift({ id: 'level-1', level: 1, title: 'Lv 1 — Empty opening (no snapshot)', labs: 0, snapshot: { level: 1, gear: [], gems: [], flasks: [], synthetic: true } });
  }
  return steps;
}

function socketCapacity(item) {
  if (item.slot === 'Body Armour') return 6;
  if (['Helmet', 'Gloves', 'Boots'].includes(item.slot)) return 4;
  if (item.slot.startsWith('Weapon')) {
    return bases.get(item.base)?.tags?.includes('two_hand_weapon') ? 6 : 3;
  }
  return item.base === 'Unset Ring' ? 1 : 0;
}

/** Socket groups are authored, not arbitrary pre-filled blue six-links.
 * No capacity or extra socket is invented for incomplete or impossible gear advice. */
function socketsFor(build, item, groups, warnings) {
  const matching = groups.filter((group) => slotName(group.slot) === slotName(item.slot));
  const count = matching.reduce((total, group) => total + group.gems.length, 0);
  if (!count) return '';
  const capacity = socketCapacity(item);
  if (count > capacity) {
    warnings.push(`${item.slot} (${item.base}): ${count} gem sockets exceed base capacity ${capacity}; groups retained, item socket layout omitted.`);
    return '';
  }
  return matching.map((group) => group.gems.map((gem) => gemColor(build, gem)).join('-')).join(' ');
}

function uniqueName(build, item) {
  return [...build.uniques.core, ...build.uniques.optional].find((unique) => unique.baseType === item.base)?.displayName;
}

function itemText(build, item, sockets) {
  if (item.rarity === 'UNIQUE' && item.pobItemText) {
    // Preserve the frozen unique variant evidence, with the checkpoint's current ilvl and links.
    const lines = item.pobItemText.trim().split(/\r?\n/).filter((line) => !/^Sockets:/.test(line));
    const ilvl = lines.findIndex((line) => /^Item Level:/.test(line));
    if (ilvl >= 0) lines[ilvl] = 'Item Level: ' + item.ilvl;
    else lines.splice(3, 0, 'Item Level: ' + item.ilvl);
    if (sockets) lines.splice(3, 0, 'Sockets: ' + sockets);
    return lines.join('\n');
  }
  const rarity = item.rarity ?? 'NORMAL';
  const lines = ['Rarity: ' + rarity];
  if (rarity === 'UNIQUE') {
    const name = uniqueName(build, item);
    if (!name) throw new Error(`${build.id}: missing authored unique identity for ${item.base}`);
    lines.push(name);
  } else if (rarity !== 'NORMAL') {
    // A label for an authored rare/magic target, not a fictional unique or added modifier.
    lines.push('Guide target');
  }
  lines.push(item.base);
  if (item.ilvl !== undefined) lines.push('Item Level: ' + item.ilvl);
  if (sockets) lines.push('Sockets: ' + sockets);
  const implicits = (item.implicits ?? []).map(({currency, mod}) => `{${currency === 'ember' ? 'exarch' : 'eater'}}${mod}`);
  lines.push('Implicits: ' + implicits.length, ...implicits, ...(item.mods ?? []));
  return lines.join('\n');
}

function allocationFor(build, step, cls, asc) {
  if (step.snapshot.synthetic) return { nodes: [cls.start], ascendancy: [], ascendClassId: 0 };
  const regular = step.snapshot.tree?.nodes?.map(({id}) => id) ?? build.tree?.checkpoints?.[step.id];
  if (!regular) throw new Error(`${build.id}: missing tree for ${step.id}`);
  let ascendancy = step.snapshot.ascendancyNodeIds ?? build.tree?.ascendancyAllocations?.[step.id];
  if (!ascendancy) {
    if (step.labs > 0) throw new Error(`${build.id}/${step.id}: missing exact authored ascendancy path`);
    ascendancy = [];
  }
  const ascendClassId = (step.labs > 0 || ascendancy.length > 0) ? asc.ascendClassId : 0;
  return { nodes: [...new Set([cls.start, ...regular, ...ascendancy, ...(ascendClassId ? [asc.start] : [])])].sort((a,b) => a-b), ascendancy, ascendClassId };
}

function configSet(build, step, index) {
  const inputs = [];
  const configInput = (name, value, type) => inputs.push(node('Input', {name, [type]: value}));
  // No pre-acquired gods/buffs on the empty level-1 opening. Guide-wide choices are
  // retained in the authored checkpoint sets; PoB loadouts keep all four sets aligned.
  const opening = step.snapshot.synthetic;
  configInput('bandit', opening ? 'None' : (banditChoice[build.bandit] ?? 'None'), 'string');
  configInput('pantheonMajorGod', opening ? 'None' : pantheonChoice(build.pantheon?.major), 'string');
  configInput('pantheonMinorGod', opening ? 'None' : pantheonChoice(build.pantheon?.minor), 'string');
  if (step.enemyLevel !== undefined) configInput('enemyLevel', step.enemyLevel, 'number');
  if (opening) configInput('resistancePenalty', 0, 'number');
  else {
    if (step.act) configInput('resistancePenalty', step.act <= 5 ? 0 : -30, 'number');
    for (const input of build.config ?? []) {
      const match = /^(number|boolean|string)="([^"]*)"$/.exec(input.value);
      if (match) configInput(input.name, match[2], match[1]);
    }
  }
  return node('ConfigSet', {id: index + 1, title: step.title}, inputs.join(''));
}

/** Serialize only the canonical snapshots, plus pinned PoB identifiers and the empty opening. */
export function buildPob1Xml(build) {
  if (build.pipeline?.treeVersion !== metadata.treeVersion) {
    throw new Error(`${build.id}: PoB runtime metadata must support frozen guide tree version ${build.pipeline?.treeVersion}`);
  }
  const cls = metadata.classes[build.class];
  const asc = cls?.ascendancies[build.ascendancyId];
  if (!cls || !asc) throw new Error(`${build.id}: unknown PoB class/ascendancy`);
  const itemPool = [], itemSets = [], specs = [], skillSets = [], configSets = [], warnings = [], steps = [];
  const addItem = (text) => {
    const id = itemPool.length + 1;
    itemPool.push(node('Item', {id}, escape('\n' + text + '\n')));
    return id;
  };
  for (const [index, step] of pob1Checkpoints(build).entries()) {
    const localWarnings = [], slots = new Map(), sockets = [];
    const snapshot = step.snapshot;
    const groups = snapshot.gems ?? [];
    const allocation = allocationFor(build, step, cls, asc);
    for (const item of snapshot.gear ?? []) {
      const target = slotName(item.slot);
      const id = addItem(itemText(build, item, socketsFor(build, item, groups, localWarnings)));
      if (item.slot.startsWith('Jewel ')) {
        const jewel = snapshot.tree?.jewels?.find(({label}) => label === item.slot);
        if (!jewel) localWarnings.push(`${item.slot}: no authored socket; retained in item pool.`);
        else sockets.push(node('Socket', {nodeId: jewel.node, itemId: id}));
      } else if (validSlots.has(target)) {
        if (slots.has(target)) localWarnings.push(`${item.slot}: competing equipment for ${target}; later authored item equipped, previous retained in item pool.`);
        slots.set(target, node('Slot', {name: target, itemId: id}));
      } else {
        localWarnings.push(`${item.slot}: no PoB equipment slot; retained in item pool.`);
      }
    }
    for (const [flaskIndex, flask] of (snapshot.flasks ?? []).entries()) {
      if (!bases.has(flask.name)) throw new Error(`${build.id}/${step.id}: unknown flask base ${flask.name}; exact unique flask metadata required`);
      const id = addItem(itemText(build, {base: flask.name, rarity: 'NORMAL'}, ''));
      if (flaskIndex < 5) slots.set('Flask ' + (flaskIndex + 1), node('Slot', {name: 'Flask ' + (flaskIndex + 1), itemId: id, active: 'false'}));
      else localWarnings.push(`${flask.name}: sixth or later flask; retained in item pool.`);
    }
    specs.push(node('Spec', {
      treeVersion: metadata.treeVersion, classId: cls.classId, ascendClassId: allocation.ascendClassId,
      nodes: allocation.nodes.join(','), title: step.title,
    }, sockets.length ? node('Sockets', {}, sockets.join('')) : ''));
    skillSets.push(node('SkillSet', {id: index + 1, title: step.title}, groups.map((group) => node('Skill', {
      enabled: 'true', slot: slotName(group.slot), mainActiveSkill: 1,
    }, group.gems.map((gem) => {
      const data = gemRecord(build, gem);
      const authored = step.gems?.find((candidate) => slotName(candidate.slot) === slotName(group.slot))?.gems
        .find((candidate) => typeof candidate === 'object' && candidate.name === gem.name);
      const variant = gem.variant ?? authored?.variant;
      if (variant && variant !== data.variantId) {
        throw new Error(`${build.id}/${step.id}: gem variant mismatch for ${gem.name}`);
      }
      if (gem.name === 'Convocation' && gem.level > 10) {
        localWarnings.push(`Convocation Lv ${gem.level} is authored, but PoB ${metadata.ref} clamps the imported level to 10.`);
      }
      return node('Gem', {gemId: data.gemId, variantId: data.variantId, skillId: data.skillId, nameSpec: gem.name,
        level: gem.level, quality: gem.quality ?? 0, enabled: 'true',
        skillPart: gem.skillPart ?? authored?.skillPart, skillPartCalcs: gem.skillPartCalcs ?? authored?.skillPart});
    }).join(''))).join('')));
    itemSets.push(node('ItemSet', {id: index + 1, title: step.title, useSecondWeaponSet: 'false'}, [...slots.values()].join('')));
    configSets.push(configSet(build, step, index));
    steps.push({id: step.id, level: snapshot.level, title: step.title, nodeIds: allocation.nodes, ascendancyNodeIds: allocation.ascendancy});
    warnings.push(...localWarnings.map((warning) => `${step.title}: ${warning}`));
  }
  const intro = [
    build.name, build.summary, '',
    'Generated from ExileFoundry authored checkpoints, not a DPS measurement.',
    ...(steps[0].id === 'level-1' ? [`The opening level 1 has no authored snapshot. Switch Loadouts to the first authored checkpoint at level ${steps[1].level}.`] : []),
    'PoB1 character level is global: set it to the level shown in each loadout title.',
    'Socket colours and linked groups follow authored gems; unspecified extra sockets and colours are not invented.',
    ...steps.map(({title}) => title), '',
    ...(build.steps ?? []).flatMap(root => root.sub).filter(step => !build.measurements?.[step.id]).map(step => `Editorial step (no authored snapshot): ${step.main}`),
    ...warnings,
  ].join('\n');
  const xml = '<?xml version="1.0" encoding="UTF-8"?>' + node('PathOfBuilding', {},
    node('Build', {level: steps[0].level, targetVersion: '3_0', className: build.class,
      ascendClassName: steps[0].ascendancyNodeIds.length ? asc.name : 'None',
      mainSocketGroup: 1, characterLevelAutoMode: 'false', viewMode: 'TREE'},
    (build.spectres ?? []).map((id) => node('Spectre', {id})).join('')) +
    node('Tree', {activeSpec: 1}, specs.join('')) +
    node('Skills', {activeSkillSet: 1}, skillSets.join('')) +
    node('Items', {activeItemSet: 1}, itemPool.join('') + itemSets.join('')) +
    node('Config', {activeConfigSet: 1}, configSets.join('')) +
    node('Notes', {}, escape(intro)));
  return { xml, ref: metadata.ref, checkpoint: steps[0].id, steps, warnings };
}

export async function generatePob1(build) {
  const result = buildPob1Xml(build);
  return {...result, code: await encodePobXml(result.xml)};
}
