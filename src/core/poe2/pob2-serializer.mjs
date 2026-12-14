import { poe2OrderedSteps as orderedSteps, poe2CanonicalCheckpoint } from './guide-checkpoints.ts';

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

function xmlEscape(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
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
      .map((gem, index) => {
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
        // A name can exist as both a skill and a support (Unleash). The first
        // position is the active skill; later positions are supports, matching
        // the guide and Build Planner conventions.
        const record = records.find((entry) => (index === 0 ? !entry.support : entry.support))
          ?? records[0];
        return { name, record, minion };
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
      // PoB2 SkillsTab.lua loads set1/set2 attributes on socket groups.
      // Leave unspecified assignments to its normal default/reconciliation behavior.
      const sets = group.weaponSets?.length
        ? ` set1="${group.weaponSets.includes(1)}" set2="${group.weaponSets.includes(2)}"` : '';
      skills.push(
        `<Skill${label}${sets} mainActiveSkillCalcs="1" mainActiveSkill="1" enabled="true">${gemXml(main, false)}${supportsForGroup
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
      // Authored slot is canonical; a one-handed Weapon 2 may be a genuine
      // offhand (e.g. dual daggers), never infer a swap from the base type.
      const slot = item.slot;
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

function guideNotes(guide, built, activeIndex, ref) {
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
    `${guide.name} — ${guide.season ?? 'PoE 2'} ${ref}`,
    guide.guide?.summary?.text ?? guide.summary,
    sections,
    `Step order\n${stepList}`,
    `PoB has one global character level. This code opens on ${active ? stepTitle(active) : 'the maps checkpoint'}. ` +
      'Switch the passive tree, skill set or item set to read another step; every set is titled with its modeled level. ' +
      'Equipment is authored target data, not a measured item snapshot; unresolved generic targets are listed in export notes. The pinned PoB2 tree may differ from the official tree; the browser cannot validate the imported result.',
    exportWarnings.length > 0
      ? `PoB2 export notes\n${exportWarnings.join('\n')}`
      : '',
  ]
    .filter(Boolean)
    .join('\n\n');
}

export function buildXml(guide, tree, gemsByName, knownDifferences = {}, ref = 'v0.25.0') {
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
  for (const entry of built) {
    const known = (knownDifferences[guide.id]?.[entry.step.id] ?? []).filter((id) => entry.nodes.includes(id));
    if (known.length) entry.warnings.push(`Pinned PoB2 importer previously dropped authored node IDs: ${known.join(', ')}. The code preserves the official guide allocations; PoB2 may show fewer points.`);
  }
  const notes = xmlEscape(guideNotes(guide, built, activeIndex, ref));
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
