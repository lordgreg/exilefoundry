import type {
  FlaskChoice,
  GearItem,
  GemAvailability,
  GemGroup,
  GemLink,
  SkillGroup,
  TreeView,
} from '../../core/builds/types.ts';
import type { Poe1GemData } from '../../core/builds/poe1-guide.ts';
import type { PobBuild, PobGame, PobItem, PobStep } from '../../core/pob/types.ts';
import type { InventoryDisplayItem } from '../InventoryPanel.tsx';
import { loadPoe1TreeGeometry, type Poe1TreeGeometry } from '../poe1/PassiveTreePoe1.tsx';
import {
  loadPoe2TreeGeometry,
  type Poe2TreeGeometry,
} from '../poe2/poe2-tree-geometry.ts';
import gemLevelsJson from '../../generated/poe1/gem-levels.json';

const POE1_GEMS = gemLevelsJson.gems as unknown as Record<string, Poe1GemData>;

export type PobGeometry =
  | { game: 'poe1'; data: Poe1TreeGeometry }
  | { game: 'poe2'; data: Poe2TreeGeometry };

/** Load the geometry the tree component already uses, sharing its module cache. */
export async function loadPobGeometry(game: PobGame): Promise<PobGeometry | null> {
  try {
    if (game === 'poe1') {
      return { game, data: await loadPoe1TreeGeometry() };
    }
    return { game, data: await loadPoe2TreeGeometry() };
  } catch {
    return null;
  }
}

/** The PoE 1 export's empty opening has only the class start and no gear/skills. */
export function isEmptyPobStep(step: PobStep): boolean {
  return (
    step.skills.length === 0 &&
    step.gear.length === 0 &&
    step.jewels.length === 0 &&
    step.flasks.length === 0 &&
    step.charms.length === 0 &&
    step.treeNodes.length <= 1
  );
}

export interface PobStepStats {
  points: number;
  notables: string[];
  jewels: number;
  gems: number;
  gear: number;
}

export function getPobStepStats(step: PobStep, geometry: PobGeometry | null): PobStepStats {
  if (isEmptyPobStep(step)) {
    return { points: 0, notables: [], jewels: 0, gems: 0, gear: 0 };
  }
  let points = 0;
  let notables: string[] = [];
  if (geometry?.game === 'poe1') {
    const taken = new Set(step.treeNodes);
    const visible = geometry.data.nodes.filter((node) => taken.has(node.id));
    points = visible.length;
    notables = visible.filter((node) => node.notable).map((node) => node.name);
  } else if (geometry?.game === 'poe2') {
    const taken = new Set(step.treeNodes.map(String));
    const byId = new Map(
      geometry.data.nodes
        .filter((node) => !node.ascendancyName)
        .map((node) => [node.id, node]),
    );
    points = step.treeNodes.filter((id) => {
      const node = byId.get(String(id));
      return Boolean(node) && !node?.classesStart?.length && !node?.onlyImage;
    }).length;
    notables = [...byId.values()]
      .filter((node) => taken.has(node.id) && (node.notable || node.keystone))
      .map((node) => node.name);
  }
  return {
    points,
    notables,
    jewels: step.jewels.length,
    gems: step.skills.reduce((sum, link) => sum + link.gems.length, 0),
    gear: step.gear.length + step.jewels.length + step.charms.length,
  };
}

export function poe1TreeView(step: PobStep, geometry: Poe1TreeGeometry): TreeView {
  const byId = new Map(geometry.nodes.map((node) => [node.id, node]));
  const taken = new Set(step.treeNodes);
  const nodes = geometry.nodes
    .filter((node) => taken.has(node.id))
    .map((node) => ({
      id: node.id,
      x: node.x,
      y: node.y,
      notable: node.notable,
      name: node.name,
    }));
  const edges = geometry.edges.filter(
    ([from, to]) => taken.has(from) && taken.has(to),
  );
  const jewels = step.jewels.flatMap((jewel, index) =>
    jewel.nodeId === undefined
      ? []
      : [{
          node: jewel.nodeId,
          label: jewel.item.slot || `Jewel ${index + 1}`,
          base: jewel.item.base,
        }],
  );
  return {
    nodes,
    edges,
    notables: nodes.filter((node) => byId.get(node.id)?.notable).map((node) => node.name),
    ...(jewels.length > 0 ? { jewels } : {}),
  };
}

/** Merge PoB per-link skill groups into the guide's flat per-slot group model. */
export function poe1GemGroups(step: PobStep): GemGroup[] {
  const bySlot = new Map<string, GemLink[]>();
  for (const link of step.skills) {
    const slot = link.slot || 'Unassigned';
    const gems = bySlot.get(slot) ?? [];
    for (const [index, gem] of link.gems.entries()) {
      gems.push({
        name: gem.name,
        level: gem.level,
        ...(gem.quality > 0 ? { quality: gem.quality } : {}),
        ...(index === 0 ? { linkStart: true } : {}),
      });
    }
    bySlot.set(slot, gems);
  }
  return [...bySlot.entries()].map(([slot, gems]) => ({ slot, gems }));
}

export function poe1GemInfo(step: PobStep): Record<string, GemAvailability> | undefined {
  const info: Record<string, GemAvailability> = {};
  for (const link of step.skills) {
    for (const gem of link.gems) {
      if (info[gem.name]) continue;
      const data = POE1_GEMS[gem.name];
      if (!data) continue;
      info[gem.name] = {
        requiredLevel: data.levels?.['1'] ?? 1,
        source: { kind: 'level', act: null, quest: null },
        ...(data.color ? { color: data.color } : {}),
        ...(data.support !== undefined ? { support: data.support } : {}),
        ...(data.description ? { description: data.description } : {}),
        ...(data.effect?.length ? { effect: data.effect } : {}),
        ...(data.tags?.length ? { tags: data.tags } : {}),
        ...(data.qualityEffect ? { qualityEffect: data.qualityEffect } : {}),
        ...(data.qualityWorth ? { qualityWorth: data.qualityWorth } : {}),
      };
    }
  }
  return Object.keys(info).length > 0 ? info : undefined;
}

export function poe2SkillGroups(step: PobStep): SkillGroup[] {
  return step.skills.map((link) => ({
    slot: link.slot || 'Skills',
    ...(link.weaponSets?.length ? { weaponSets: link.weaponSets } : {}),
    gems: link.gems.map((gem) => ({ name: gem.name })),
  }));
}

function gearItem(item: PobItem): GearItem {
  return {
    slot: item.slot,
    base: item.base,
    mods: item.mods,
    budget: '',
    ilvl: item.ilvl ?? 0,
    rarity: item.rarity,
    ...(item.name && item.rarity !== 'UNIQUE' ? { note: item.name } : {}),
  };
}

export function pobGearItems(step: PobStep): GearItem[] {
  return [
    ...step.gear.map(gearItem),
    ...step.jewels.map((jewel) => gearItem(jewel.item)),
  ];
}

export function pobFlasks(step: PobStep): FlaskChoice[] {
  return step.flasks.map((flask) => ({ slot: flask.slot, name: flask.name }));
}

export function pobCharms(step: PobStep): InventoryDisplayItem[] {
  return step.charms.map((item) => ({
    slot: item.slot,
    base: item.base,
    mods: item.mods,
    ...(item.ilvl !== undefined ? { ilvl: item.ilvl } : {}),
    rarity: item.rarity,
  }));
}

export function pobUniqueNames(step: PobStep): Map<string, string> {
  const names = new Map<string, string>();
  for (const item of [
    ...step.gear,
    ...step.jewels.map((jewel) => jewel.item),
    ...step.charms,
  ]) {
    if (item.rarity === 'UNIQUE' && item.name) names.set(item.slot, item.name);
  }
  return names;
}

export function pobWeaponSkills(step: PobStep): { name: string; sets: (1 | 2)[] }[] {
  return step.skills.flatMap((link) => {
    const main = link.gems[0];
    return link.weaponSets?.length && main
      ? [{ name: main.name, sets: link.weaponSets }]
      : [];
  });
}

export function pobGameLabel(game: PobGame): string {
  return game === 'poe1' ? 'Path of Exile 1' : 'Path of Exile 2';
}

export function stepShortLabel(step: PobStep): string {
  return `Lv ${step.level}`;
}

export interface PobSourceLinks {
  name: string;
  guideHref: string;
  filterHref: string;
}

/**
 * Link an ExileFoundry-generated PoB back to its guide and build filter.
 * User codes that merely share a guide's name are ignored unless the Notes
 * carry the ExileFoundry export signature.
 */
export async function findPobSourceLinks(build: PobBuild): Promise<PobSourceLinks | null> {
  if (!build.generatedByExileFoundry || !build.sourceTitle) return null;
  const { buildGuidePath } = await import('../../core/build-urls.ts');

  if (build.game === 'poe1') {
    const { BUILDS } = await import('../../compiled-data/builds.ts');
    const match = BUILDS.find((entry) => entry.name === build.sourceTitle);
    if (!match) return null;
    return {
      name: match.name,
      guideHref: buildGuidePath('poe1', match.id),
      filterHref: `/filter.html#mode=build&build=${encodeURIComponent(match.id)}&phase=endgame&strictness=strict`,
    };
  }

  const [{ POE2_GUIDES }, { encodePoe2CandidateHash }, { DEFAULT_THEME }] = await Promise.all([
    import('../../compiled-data/poe2-guides.ts'),
    import('../poe2/candidate-state.ts'),
    import('../../core/filter/themes.ts'),
  ]);
  const match = POE2_GUIDES.find((guide) =>
    build.sourceTitle === guide.name || build.sourceTitle!.startsWith(`${guide.name} —`),
  );
  if (!match) return null;
  return {
    name: match.name,
    guideHref: buildGuidePath('poe2', match.id),
    filterHref: `/filter.html?game=poe2${encodePoe2CandidateHash({
      mode: 'build',
      buildId: match.id,
      phase: 'endgame',
      strictness: 'strict',
      league: 'current',
      theme: DEFAULT_THEME,
    })}`,
  };
}
