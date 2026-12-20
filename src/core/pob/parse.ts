import type {
  PobBuild,
  PobFlask,
  PobGame,
  PobGem,
  PobItem,
  PobJewel,
  PobRarity,
  PobSkillLink,
  PobStep,
} from './types.ts';

interface ParsedItemText {
  base: string;
  name?: string;
  rarity: PobRarity;
  ilvl?: number;
  mods: string[];
}

interface AlignedSet {
  el: Element;
  id: string;
  title: string;
}

const ITEM_METADATA = /^(Item Level|Quality|Sockets|LevelReq|Implicits|Note|Variant|Selected Variant|Eldritch|Requires|Radius|Limited to|Source|Corrupted|Mirrored|Unidentified|Split|Fractured|Synthesised|Influence):/i;
const RARITIES = new Set<PobRarity>(['NORMAL', 'MAGIC', 'RARE', 'UNIQUE']);

/** PoE 1 ascendancy names by PoB ascendClassId; a level-1 active build writes "None". */
const POE1_ASCENDANCIES: Record<string, Record<number, string>> = {
  Duelist: { 1: 'Slayer', 2: 'Gladiator', 3: 'Champion' },
  Marauder: { 1: 'Juggernaut', 2: 'Berserker', 3: 'Chieftain' },
  Ranger: { 1: 'Warden', 2: 'Deadeye', 3: 'Pathfinder' },
  Scion: { 1: 'Ascendant', 2: 'Reliquarian', 3: 'Luminary' },
  Shadow: { 1: 'Assassin', 2: 'Trickster', 3: 'Saboteur' },
  Templar: { 1: 'Inquisitor', 2: 'Hierophant', 3: 'Guardian' },
  Witch: { 1: 'Occultist', 2: 'Elementalist', 3: 'Necromancer' },
};

function poe1Ascendancy(className: string, spec: Element | undefined, buildValue: string | undefined): string | undefined {
  const ascendClassId = spec ? integer(attr(spec, 'ascendClassId'), 0) : 0;
  return (ascendClassId > 0 ? POE1_ASCENDANCIES[className]?.[ascendClassId] : undefined) ?? buildValue;
}

function children(parent: Element | null | undefined, tag?: string): Element[] {
  if (!parent) return [];
  return Array.from(parent.children).filter(
    (child) => !tag || child.localName === tag || child.tagName === tag,
  );
}

function child(parent: Element | null | undefined, tag: string): Element | null {
  return children(parent, tag)[0] ?? null;
}

function attr(element: Element | null | undefined, name: string): string {
  return element?.getAttribute(name)?.trim() ?? '';
}

function integer(value: string, fallback: number): number {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

function parseLevel(title: string, fallback: number): number {
  const match = /(?:^|\b)Lv\.?\s*(\d{1,3})\b/i.exec(title);
  const parsed = match ? Number.parseInt(match[1]!, 10) : NaN;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function parseNodes(value: string): number[] {
  const seen = new Set<number>();
  const nodes: number[] = [];
  for (const part of value.split(',')) {
    const id = Number.parseInt(part.trim(), 10);
    if (Number.isFinite(id) && !seen.has(id)) {
      seen.add(id);
      nodes.push(id);
    }
  }
  return nodes;
}

/** Parse one PoB item block into the fields the inventory sheet displays. */
function parseItemText(raw: string): ParsedItemText {
  const lines = raw
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length === 0) {
    return { base: 'Unknown item', rarity: 'RARE', mods: [] };
  }

  let index = 0;
  let rarity: PobRarity = 'RARE';
  const rarityLine = /^Rarity:\s*(NORMAL|MAGIC|RARE|UNIQUE)\s*$/i.exec(lines[0]!);
  if (rarityLine) {
    const upper = rarityLine[1]!.toUpperCase() as PobRarity;
    if (RARITIES.has(upper)) rarity = upper;
    index = 1;
  }

  const header: string[] = [];
  while (index < lines.length && !ITEM_METADATA.test(lines[index]!)) {
    header.push(lines[index]!);
    index += 1;
  }

  let base = header[header.length - 1] ?? 'Unknown item';
  let name: string | undefined;
  if (rarity !== 'NORMAL' && header.length >= 2) {
    name = header[0];
    base = header[header.length - 1]!;
  }
  if (name === 'Guide target' || name === base) name = undefined;

  let ilvl: number | undefined;
  const mods: string[] = [];
  for (; index < lines.length; index += 1) {
    const line = lines[index]!;
    const itemLevel = /^Item Level:\s*(\d+)/i.exec(line);
    if (itemLevel) {
      const parsed = Number.parseInt(itemLevel[1]!, 10);
      if (Number.isFinite(parsed)) ilvl = parsed;
      continue;
    }
    if (ITEM_METADATA.test(line)) continue;
    mods.push(line);
  }

  return {
    base,
    ...(name ? { name } : {}),
    rarity,
    ...(ilvl !== undefined ? { ilvl } : {}),
    mods,
  };
}

function parseSkillSet(skillSet: Element | null): PobSkillLink[] {
  const links: PobSkillLink[] = [];
  for (const skill of children(skillSet, 'Skill')) {
    if (skill.getAttribute('enabled') === 'false') continue;
    const slot = attr(skill, 'slot') || attr(skill, 'label') || 'Unassigned';
    const gems: PobGem[] = [];
    for (const gem of children(skill, 'Gem')) {
      if (gem.getAttribute('enabled') === 'false') continue;
      const name = attr(gem, 'nameSpec') || attr(gem, 'name') || attr(gem, 'skillId') || 'Unknown gem';
      gems.push({
        name,
        level: Math.max(1, integer(attr(gem, 'level'), 1)),
        quality: integer(attr(gem, 'quality'), 0),
      });
    }
    if (gems.length === 0) continue;
    const sets: (1 | 2)[] = [];
    if (skill.getAttribute('set1') === 'true') sets.push(1);
    if (skill.getAttribute('set2') === 'true') sets.push(2);
    links.push({ slot, gems, ...(sets.length > 0 ? { weaponSets: sets } : {}) });
  }
  return links;
}

function flaskSlot(
  game: PobGame,
  slot: string,
  base: string,
): PobFlask['slot'] | null {
  if (/life flask/i.test(base)) return 'life';
  if (/mana flask/i.test(base)) return 'mana';
  const number = /^Flask\s+(\d+)/i.exec(slot)?.[1];
  if (number === '1') return 'life';
  if (number === '2') return 'mana';
  return game === 'poe1' ? 'utility' : null;
}

function normalizeSlot(slot: string): string {
  return slot === 'Shield' ? 'Weapon 2' : slot;
}

function chooseSet(
  sets: readonly AlignedSet[],
  title: string,
  index: number,
  activeId: string,
  markMismatch: () => void,
): AlignedSet | null {
  if (sets.length === 0) return null;
  if (sets.length === 1) return sets[0]!;
  const exact = sets.find((entry) => entry.title === title);
  if (exact) return exact;
  markMismatch();
  return sets.find((entry) => entry.id === activeId) ?? sets[index] ?? sets[0]!;
}

function setList(parent: Element | null, tag: string): AlignedSet[] {
  return children(parent, tag).map((el, index) => ({
    el,
    id: attr(el, 'id') || String(index + 1),
    title: attr(el, 'title') || 'Default',
  }));
}

function parseXmlDocument(xml: string): Document {
  if (!xml.trim()) throw new Error('The code did not contain any Path of Building data.');
  let doc: Document;
  try {
    doc = new DOMParser().parseFromString(xml, 'application/xml');
  } catch {
    throw new Error('The Path of Building data could not be read.');
  }
  if (doc.querySelector('parsererror')) {
    throw new Error('The Path of Building data is malformed and could not be read.');
  }
  return doc;
}

/** Parse decoded PoB XML (PoE 1 PathOfBuilding or PoE 2 PathOfBuilding2) into viewable steps. */
export function parsePobXml(xml: string): PobBuild {
  const doc = parseXmlDocument(xml);
  const root = doc.documentElement;
  if (!root || (root.localName !== 'PathOfBuilding' && root.localName !== 'PathOfBuilding2')) {
    throw new Error('That code is not a Path of Building export.');
  }
  const game: PobGame = root.localName === 'PathOfBuilding2' ? 'poe2' : 'poe1';

  const buildEl = child(root, 'Build');
  if (!buildEl) throw new Error('The Path of Building data has no character build.');
  const className = attr(buildEl, 'className') || 'Unknown class';
  const ascendancyRaw = attr(buildEl, 'ascendClassName') || attr(buildEl, 'ascendancyName');
  const buildAscendancy = ascendancyRaw && ascendancyRaw.toLowerCase() !== 'none' && ascendancyRaw !== '0'
    ? ascendancyRaw
    : undefined;
  const buildLevel = Math.max(1, integer(attr(buildEl, 'level'), 1));
  const mainSocketGroup = Math.max(1, integer(attr(buildEl, 'mainSocketGroup'), 1));

  const treeEl = child(root, 'Tree');
  const specs = children(treeEl, 'Spec');
  if (specs.length === 0) {
    throw new Error('The Path of Building code has no passive tree sets to display.');
  }

  const skillsEl = child(root, 'Skills');
  const itemsEl = child(root, 'Items');
  const skillSets = setList(skillsEl, 'SkillSet');
  const itemSets = setList(itemsEl, 'ItemSet');

  const itemPool = new Map<string, ParsedItemText>();
  for (const itemEl of children(itemsEl, 'Item')) {
    const id = attr(itemEl, 'id');
    if (!id) continue;
    itemPool.set(id, parseItemText(itemEl.textContent ?? ''));
  }

  let mismatchedTitles = false;
  const markMismatch = () => { mismatchedTitles = true; };

  const steps: PobStep[] = specs.map((spec, index) => {
    const rawTitle = attr(spec, 'title');
    const title = rawTitle || (specs.length > 1 ? `Loadout ${index + 1}` : `Lv ${buildLevel}`);
    const level = parseLevel(title, buildLevel);
    const treeNodes = parseNodes(attr(spec, 'nodes'));

    const skills = parseSkillSet(chooseSet(skillSets, title, index, attr(skillsEl, 'activeSkillSet'), markMismatch)?.el ?? null);
    const itemSet = chooseSet(itemSets, title, index, attr(itemsEl, 'activeItemSet'), markMismatch)?.el ?? null;

    const gear: PobItem[] = [];
    const flasks: PobFlask[] = [];
    const jewels: PobJewel[] = [];
    const charms: PobItem[] = [];
    const socketItemIds = new Set<string>();

    for (const socket of children(child(spec, 'Sockets'), 'Socket')) {
      const itemId = attr(socket, 'itemId');
      const nodeId = Number.parseInt(attr(socket, 'nodeId'), 10);
      const parsed = itemPool.get(itemId);
      if (!parsed || !Number.isFinite(nodeId)) continue;
      socketItemIds.add(itemId);
      jewels.push({
        nodeId,
        item: { ...parsed, slot: `Jewel ${jewels.length + 1}` },
      });
    }

    if (itemSet) {
      for (const slotEl of children(itemSet, 'Slot')) {
        const slot = normalizeSlot(attr(slotEl, 'name'));
        const itemId = attr(slotEl, 'itemId');
        const parsed = itemPool.get(itemId);
        if (!slot || !parsed) continue;

        if (/^flask\b/i.test(slot) || /flask/i.test(parsed.base)) {
          const flaskType = flaskSlot(game, slot, parsed.base);
          if (flaskType) flasks.push({ slot: flaskType, name: parsed.base });
          continue;
        }
        if (/^charm\b/i.test(slot)) {
          charms.push({ ...parsed, slot: `Charm ${charms.length + 1}` });
          continue;
        }
        if (/^jewel\b/i.test(slot)) {
          if (socketItemIds.has(itemId)) continue;
          jewels.push({ item: { ...parsed, slot: `Jewel ${jewels.length + 1}` } });
          continue;
        }
        gear.push({ ...parsed, slot });
      }
    }

    const mainGroup = skills[mainSocketGroup - 1] ?? skills[0];
    const mainSkill = mainGroup?.gems[0]?.name;
    return {
      id: `step-${index + 1}`,
      title,
      level,
      treeNodes,
      skills,
      gear,
      jewels,
      flasks,
      charms,
      ...(mainSkill ? { mainSkill } : {}),
    };
  });

  const activeIndex = Math.min(
    steps.length - 1,
    Math.max(0, integer(attr(treeEl, 'activeSpec'), 1) - 1),
  );
  const isEmpty = (step: PobStep) =>
    step.skills.length === 0 &&
    step.gear.length === 0 &&
    step.jewels.length === 0 &&
    step.flasks.length === 0 &&
    step.charms.length === 0 &&
    step.treeNodes.length <= 1;
  let defaultIndex = activeIndex;
  const activeStep = steps[defaultIndex]!;
  const wantsFallback = isEmpty(activeStep)
    || (activeStep.treeNodes.length === 0 && steps.some((step) => step.treeNodes.length > 0));
  if (wantsFallback) {
    for (let index = steps.length - 1; index >= 0; index -= 1) {
      const candidate = steps[index]!;
      if (!isEmpty(candidate) && candidate.treeNodes.length > 0) {
        defaultIndex = index;
        break;
      }
    }
  }
  const defaultStep = steps[defaultIndex]!;
  const ascendancy = game === 'poe1'
    ? poe1Ascendancy(className, specs[defaultIndex], buildAscendancy)
    : buildAscendancy;
  const mainSkill = steps.find((step) => step.mainSkill)?.mainSkill;
  const title = mainSkill
    ? `${mainSkill}${ascendancy ? ` ${ascendancy}` : ''}`
    : [ascendancy, className].filter(Boolean).join(' ') || 'Path of Building character';

  const warnings: string[] = [];
  if (mismatchedTitles) {
    warnings.push('Some PoB tree, skill and item sets did not share titles; unmatched sets were paired by the active set or list position.');
  }

  return {
    game,
    title,
    className,
    ...(ascendancy ? { ascendancy } : {}),
    ...(mainSkill ? { mainSkill } : {}),
    steps,
    defaultStepId: defaultStep.id,
    warnings,
  };
}
