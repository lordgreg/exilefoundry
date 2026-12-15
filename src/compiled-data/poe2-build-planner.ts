import type { GearItem, SkillGroup } from '../core/builds/types.ts';
import {
  poe2BuildAscendancyId,
  poe2BuildGemIds,
  poe2BuildInventorySlot,
  poe2BuildPassiveId,
  POE2_BUILD_PLANNER_VERSION,
} from '../core/data/poe2-build-planner.ts';
import { poe2GemFacts } from '../core/data/poe2-gems.ts';
import { slugify } from '../core/filter/name.ts';
import { SITE_NAME, SITE_ORIGIN } from '../core/site.ts';
import {
  poe2OrderedSteps,
  poe2StepSnapshot,
  type Poe2Guide,
  type Poe2GuideStep,
} from './poe2-guides.ts';

/**
 * One in-game PoE 2 Build Planner file (`*.build`). The game reads a single
 * Build object from JSON; passives use the official PassiveSkills ids, skills
 * use BaseItemTypes gem ids and inventory hints use Inventories ids.
 * https://www.pathofexile.com/developer/docs/game#buildplanner
 *
 * Progression is expressed with `level_interval`, not by shipping one file per
 * guide step. One file therefore covers the whole guide and the client only
 * shows the advice that applies to the player's current level.
 */
export interface BuildPlannerDocument {
  name: string;
  author: string;
  link: string;
  description: string;
  ascendancy?: string;
  passives: BuildPlannerPassive[];
  skills: BuildPlannerSkill[];
  inventory_slots: BuildPlannerInventorySlot[];
}

export interface BuildPlannerInterval {
  start: number;
  end: number;
}

export interface BuildPlannerPassive {
  id: string;
  level_interval: [number, number];
  additional_text?: string;
}

export interface BuildPlannerSupport {
  id: string;
  level_interval: [number, number];
  additional_text?: string;
}

export interface BuildPlannerSkill {
  id: string;
  level_interval: [number, number];
  additional_text?: string;
  support_skills?: BuildPlannerSupport[];
}

export interface BuildPlannerInventorySlot {
  inventory_id: string;
  slot_x?: number;
  level_interval: [number, number];
  unique_name?: string;
  additional_text: string;
}

export interface BuildPlannerCoverage {
  stepCount: number;
  firstLevel: number;
  lastLevel: number;
  label: string;
}

export interface BuildPlannerExport {
  fileName: string;
  text: string;
  document: BuildPlannerDocument;
  coverage: BuildPlannerCoverage;
  counts: {
    passives: number;
    skills: number;
    supports: number;
    items: number;
  };
  /** Ids that could not be represented in the official format. */
  warnings: string[];
}

interface StepWindow {
  step: Poe2GuideStep;
  index: number;
  start: number;
  end: number;
}

interface WindowGroup extends BuildPlannerInterval {
  windows: StepWindow[];
}

interface ResolvedGem {
  name: string;
  index: number;
  id?: string;
  kind?: 'skill' | 'support';
  note?: string;
}

interface ItemWindow {
  slot: { id: string; slot_x?: number };
  item: GearItem;
  windows: StepWindow[];
}

/** The Build Planner treats `{` and `}` as markup delimiters. */
function escapeMarkup(value: string): string {
  return value.replace(/[{}]/g, '');
}

function clampLevel(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, Math.trunc(value)));
}

/**
 * Turn the authored step order into contiguous level windows. Levels are
 * normally increasing; clamping keeps a malformed or duplicate level from
 * producing inverted or overlapping intervals.
 */
function stepWindows(guide: Poe2Guide): StepWindow[] {
  const steps = poe2OrderedSteps(guide);
  let previousEnd = -1;
  return steps.map((step, index) => {
    let start = clampLevel(step.level);
    if (start <= previousEnd) start = Math.min(100, previousEnd + 1);
    const next = steps[index + 1];
    const nextLevel = next ? clampLevel(next.level) : 101;
    const end = Math.min(100, Math.max(start, next ? nextLevel - 1 : 100));
    previousEnd = end;
    return { step, index, start, end };
  });
}

/** Collapse the windows where an entry is present into one interval per run. */
function mergeWindows(windows: StepWindow[]): WindowGroup[] {
  const ordered = windows.slice().sort((a, b) => a.index - b.index);
  const groups: WindowGroup[] = [];
  for (const window of ordered) {
    const last = groups[groups.length - 1];
    if (last && window.start <= last.end + 1) {
      last.end = Math.max(last.end, window.end);
      last.windows.push(window);
      continue;
    }
    groups.push({ start: window.start, end: window.end, windows: [window] });
  }
  return groups;
}

function addWindow(
  map: Map<string, StepWindow[]>,
  key: string,
  window: StepWindow,
): void {
  const list = map.get(key) ?? [];
  if (!list.some((entry) => entry.index === window.index)) list.push(window);
  map.set(key, list);
}

function addItemWindow(entry: ItemWindow, window: StepWindow): void {
  if (!entry.windows.some((existing) => existing.index === window.index)) {
    entry.windows.push(window);
  }
}

function rangeNote(start: number, end: number): string | undefined {
  if (start <= 1 && end >= 100) return undefined;
  if (start <= 1) return `<grey>{Until Lv ${end}}`;
  if (end >= 100) return `<grey>{From Lv ${start}}`;
  return `<grey>{Lv ${start}-${end}}`;
}

function combineNotes(...notes: (string | undefined)[]): string | undefined {
  const present = notes.filter((note): note is string => Boolean(note));
  return present.length > 0 ? present.join('\n') : undefined;
}

function resolveGroup(group: SkillGroup): ResolvedGem[] {
  return group.gems.map((gem, index) => {
    const name = typeof gem === 'string' ? gem : gem.name;
    const note = typeof gem === 'string' ? undefined : gem.note;
    const ids = poe2BuildGemIds(name);
    if (!ids) return { name, index, note };
    // The first gem in a link is normally the active skill; later positions
    // are supports. Names that exist as only one kind fall back to it, which
    // covers links authored support-first (for example Blasphemy + a curse).
    const id = index === 0 ? ids.skill ?? ids.support : ids.support ?? ids.skill;
    const kind = id === ids.support ? 'support' : 'skill';
    return { name, index, id, kind, note };
  });
}

function itemText(item: GearItem, start: number, end: number): string {
  const lines = [`<b>{${escapeMarkup(item.base)}}`];
  for (const mod of item.mods) lines.push(escapeMarkup(mod));
  for (const implicit of item.implicits ?? []) {
    lines.push(`<grey>{${escapeMarkup(implicit.mod)}}`);
  }
  if (item.note) lines.push(`<grey>{${escapeMarkup(item.note)}}`);
  const note = rangeNote(start, end);
  if (note) lines.push(note);
  return lines.join('\n');
}

/**
 * Turn the whole authored guide into one `.build` file. Every step is encoded
 * as a `level_interval`, so the page and the export share `poe2StepSnapshot`
 * and can never disagree about which passives, gems or gear apply at a level.
 */
export function buildPoe2BuildPlannerFile(
  guide: Poe2Guide,
): BuildPlannerExport {
  const windows = stepWindows(guide);
  const warnings = new Set<string>();

  const ascendancy = poe2BuildAscendancyId(guide.className, guide.ascendancy);
  if (!ascendancy) {
    throw new Error(
      `No Build Planner ascendancy id for ${guide.className} / ${guide.ascendancy}.`,
    );
  }

  const passiveWindows = new Map<string, StepWindow[]>();
  for (const window of windows) {
    const snapshot = poe2StepSnapshot(guide, window.step.id);
    for (const nodeId of [...snapshot.tree, ...snapshot.ascendancy]) {
      const id = poe2BuildPassiveId(nodeId);
      if (!id) {
        warnings.add(`Passive ${nodeId} has no official PassiveSkills id.`);
        continue;
      }
      addWindow(passiveWindows, id, window);
    }
  }

  const passives: BuildPlannerPassive[] = [];
  for (const id of [...passiveWindows.keys()].sort()) {
    for (const group of mergeWindows(passiveWindows.get(id)!)) {
      const note =
        group.end < 100
          ? `<grey>{Respec after Lv ${group.end}}`
          : undefined;
      passives.push({
        id,
        level_interval: [group.start, group.end],
        ...(note ? { additional_text: note } : {}),
      });
    }
  }

  /** Active skill id -> the step indexes where it is active and its supports. */
  const skillSteps = new Map<string, Map<number, Set<string>>>();
  // Build Planner has no native weapon-set field on skill entries. Keep the
  // authored assignment in the skill's text with its own checkpoint interval.
  const assignmentWindows = new Map<string, Map<string, StepWindow[]>>();
  const recordAssignment = (id: string, window: StepWindow, sets: readonly number[] | undefined) => {
    if (!sets?.length) return;
    const label = sets.length === 2 ? 'Weapon sets I and II' : sets[0] === 1 ? 'Weapon set I' : 'Weapon set II';
    const assignments = assignmentWindows.get(id) ?? new Map<string, StepWindow[]>();
    addWindow(assignments, label, window);
    assignmentWindows.set(id, assignments);
  };
  const gemNotes = new Map<string, string>();
  for (const window of windows) {
    for (const group of window.step.gems ?? []) {
      const resolved = resolveGroup(group);
      for (const entry of resolved) {
        if (!entry.id) {
          warnings.add(
            `Gem ${entry.name} has no id in the pinned PoB2 gem table; its link position is skipped.`,
          );
        }
      }

      const activeSkills = resolved.filter(
        (entry) => entry.kind === 'skill' && entry.id,
      );
      const active = activeSkills[0];
      if (!active?.id) {
        if (resolved.length > 0 && resolved.every((entry) => entry.id)) {
          warnings.add(`Gem group ${group.slot} has no active skill; skipped.`);
        }
        continue;
      }
      const isMeta = (entry: ResolvedGem) =>
        poe2GemFacts(entry.name).some((fact) => fact.kind === 'skill' && fact.tags?.includes('meta'));
      const supports = resolved.filter((entry) => entry.kind === 'support' && entry.id);
      const addUse = (id: string, supportIds: readonly string[], note?: string) => {
        const use = skillSteps.get(id) ?? new Map<number, Set<string>>();
        const existing = use.get(window.index) ?? new Set<string>();
        for (const support of supportIds) existing.add(support);
        use.set(window.index, existing);
        skillSteps.set(id, use);
        recordAssignment(id, window, group.weaponSets);
        if (note && !gemNotes.has(id)) gemNotes.set(id, note);
      };
      for (const support of supports) {
        if (support.id && support.note && !gemNotes.has(support.id)) gemNotes.set(support.id, support.note);
      }

      if (isMeta(active) && activeSkills.length > 1) {
        // A meta gem and its triggered skill share one socket group. Meta-only
        // supports (for example Boundless Energy) stay on the meta gem; the
        // remaining supports apply to the triggered active skill.
        const triggered = activeSkills[1]!;
        const metaSupports: string[] = [];
        const triggeredSupports: string[] = [];
        for (const support of supports) {
          if (!support.id) continue;
          if (support.name.startsWith('Boundless Energy')) metaSupports.push(support.id);
          else triggeredSupports.push(support.id);
        }
        addUse(active.id!, metaSupports, active.note);
        addUse(triggered.id!, triggeredSupports, triggered.note);
        for (const extra of activeSkills.slice(2)) {
          if (extra.id) addUse(extra.id, [], extra.note);
        }
      } else {
        const supportIds = supports.map((entry) => entry.id!);
        addUse(active.id, supportIds, active.note);
        // A group can list more than one active skill. The first one owns the
        // supports; the rest become their own hint with no supports.
        for (const other of activeSkills.slice(1)) {
          if (other.id) addUse(other.id, [], other.note);
        }
      }
    }
  }

  const skills: BuildPlannerSkill[] = [];
  for (const id of [...skillSteps.keys()].sort()) {
    const use = skillSteps.get(id)!;
    const activeWindows = windows.filter((window) => use.has(window.index));
    for (const group of mergeWindows(activeWindows)) {
      const supportWindows = new Map<string, StepWindow[]>();
      for (const window of group.windows) {
        for (const support of use.get(window.index) ?? []) {
          addWindow(supportWindows, support, window);
        }
      }

      const supports: BuildPlannerSupport[] = [];
      for (const supportId of [...supportWindows.keys()].sort()) {
        for (const interval of mergeWindows(supportWindows.get(supportId)!)) {
          const note = combineNotes(
            gemNotes.get(supportId),
            rangeNote(interval.start, interval.end),
          );
          supports.push({
            id: supportId,
            level_interval: [interval.start, interval.end],
            ...(note ? { additional_text: note } : {}),
          });
        }
      }

      const assignmentNotes = [...(assignmentWindows.get(id) ?? [])].flatMap(([label, assigned]) =>
        mergeWindows(group.windows.filter((window) => assigned.includes(window)))
          .map((interval) => `${label} (Lv ${interval.start}–${interval.end})`),
      );
      const note = combineNotes(
        gemNotes.get(id),
        rangeNote(group.start, group.end),
        ...assignmentNotes,
      );
      skills.push({
        id,
        level_interval: [group.start, group.end],
        ...(note ? { additional_text: note } : {}),
        ...(supports.length > 0 ? { support_skills: supports } : {}),
      });
    }
  }

  const itemWindows = new Map<string, ItemWindow>();
  for (const window of windows) {
    const snapshot = poe2StepSnapshot(guide, window.step.id);
    for (const item of [...snapshot.gear, ...snapshot.charms]) {
      const slot = poe2BuildInventorySlot(item.slot);
      if (!slot) {
        warnings.add(`Gear slot ${item.slot} has no Build Planner inventory id.`);
        continue;
      }
      const key = JSON.stringify([
        item.slot,
        item.rarity ?? '',
        item.base,
        item.mods,
        item.implicits ?? [],
        item.note ?? '',
      ]);
      const entry = itemWindows.get(key) ?? { slot, item, windows: [] };
      addItemWindow(entry, window);
      itemWindows.set(key, entry);
    }
  }

  const inventorySlots: BuildPlannerInventorySlot[] = [];
  for (const entry of itemWindows.values()) {
    for (const interval of mergeWindows(entry.windows)) {
      inventorySlots.push({
        inventory_id: entry.slot.id,
        ...(entry.slot.slot_x ? { slot_x: entry.slot.slot_x } : {}),
        level_interval: [interval.start, interval.end],
        ...(entry.item.rarity === 'UNIQUE'
          ? { unique_name: entry.item.base }
          : {}),
        additional_text: itemText(entry.item, interval.start, interval.end),
      });
    }
  }
  inventorySlots.sort(
    (a, b) =>
      a.inventory_id.localeCompare(b.inventory_id) ||
      (a.slot_x ?? 0) - (b.slot_x ?? 0) ||
      a.level_interval[0] - b.level_interval[0] ||
      a.additional_text.localeCompare(b.additional_text),
  );

  const firstLevel = windows[0]?.start ?? 1;
  const lastLevel = windows[windows.length - 1]?.start ?? 100;
  const stepWord = windows.length === 1 ? 'step' : 'steps';
  const coverage: BuildPlannerCoverage = {
    stepCount: windows.length,
    firstLevel,
    lastLevel,
    label: `All ${windows.length} ${stepWord} · Lv ${firstLevel}-${lastLevel}`,
  };

  const link = `${SITE_ORIGIN}/build.html?game=poe2#build=${encodeURIComponent(
    guide.id,
  )}`;
  const document: BuildPlannerDocument = {
    name: `${guide.name} - Lv ${firstLevel}-${lastLevel}`,
    author: SITE_NAME,
    link,
    description: guide.summary,
    ascendancy,
    passives,
    skills,
    inventory_slots: inventorySlots,
  };

  const supportIds = new Set<string>();
  for (const skill of skills) {
    for (const support of skill.support_skills ?? []) supportIds.add(support.id);
  }

  return {
    fileName: `exilefoundry-${slugify(guide.id)}.build`,
    text: `${JSON.stringify(document, null, 2)}\n`,
    document,
    coverage,
    counts: {
      passives: passiveWindows.size,
      skills: skillSteps.size,
      supports: supportIds.size,
      items: inventorySlots.length,
    },
    warnings: [...warnings].sort(),
  };
}

export { POE2_BUILD_PLANNER_VERSION };
