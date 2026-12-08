import type { GearItem } from '../core/builds/types.ts';
import {
  poe2BuildAscendancyId,
  poe2BuildGemIds,
  poe2BuildInventorySlot,
  poe2BuildPassiveId,
  POE2_BUILD_PLANNER_VERSION,
} from '../core/data/poe2-build-planner.ts';
import { slugify } from '../core/filter/name.ts';
import { SITE_NAME, SITE_ORIGIN } from '../core/site.ts';
import { poe2StepSnapshot, type Poe2Guide } from './poe2Guides.ts';

/**
 * One in-game PoE 2 Build Planner file (`*.build`). The game reads a single
 * Build object from JSON; passives use the official PassiveSkills ids, skills
 * use BaseItemTypes gem ids and inventory hints use Inventories ids.
 * https://www.pathofexile.com/developer/docs/game#buildplanner
 */
export interface BuildPlannerDocument {
  name: string;
  author: string;
  link: string;
  description: string;
  ascendancy?: string;
  passives: string[];
  skills: {
    id: string;
    support_skills?: string[];
  }[];
  inventory_slots: {
    inventory_id: string;
    slot_x?: number;
    additional_text: string;
  }[];
}

export interface BuildPlannerExport {
  fileName: string;
  text: string;
  document: BuildPlannerDocument;
  stepLabel: string;
  counts: {
    passives: number;
    skills: number;
    supports: number;
    items: number;
  };
  /** Ids that could not be represented in the official format. */
  warnings: string[];
}

/** The Build Planner treats `{` and `}` as markup delimiters. */
function escapeMarkup(value: string): string {
  return value.replace(/[{}]/g, '');
}

function itemText(item: GearItem): string {
  const lines = [`<b>{${escapeMarkup(item.base)}}`];
  for (const mod of item.mods) lines.push(escapeMarkup(mod));
  return lines.join('\n');
}

function stepLabel(guide: Poe2Guide, step: string): string {
  const snapshot = poe2StepSnapshot(guide, step);
  const label = snapshot.stepData?.label ?? snapshot.stepData?.main;
  return label ? `${label} (Lv ${snapshot.stepData?.level ?? '?'})` : step;
}

/**
 * Turn one authored guide step into the game's `.build` file. The page and the
 * export share `poe2StepSnapshot`, so the hints match exactly what the reader
 * sees: inherited checkpoints, ascendancy points, gems and gear.
 */
export function buildPoe2BuildPlannerFile(
  guide: Poe2Guide,
  step: string,
): BuildPlannerExport {
  const snapshot = poe2StepSnapshot(guide, step);
  const warnings: string[] = [];

  const ascendancy = poe2BuildAscendancyId(guide.className, guide.ascendancy);
  if (!ascendancy) {
    throw new Error(
      `No Build Planner ascendancy id for ${guide.className} / ${guide.ascendancy}.`,
    );
  }

  const passives: string[] = [];
  const seenPassives = new Set<string>();
  for (const nodeId of [...snapshot.tree, ...snapshot.ascendancy]) {
    const id = poe2BuildPassiveId(nodeId);
    if (!id) {
      warnings.push(`Passive ${nodeId} has no official PassiveSkills id.`);
      continue;
    }
    if (seenPassives.has(id)) continue;
    seenPassives.add(id);
    passives.push(id);
  }

  const skills: BuildPlannerDocument['skills'] = [];
  let supportCount = 0;
  for (const group of snapshot.stepData?.gems ?? []) {
    const resolved = group.gems.map((gem, index) => {
      const name = typeof gem === 'string' ? gem : gem.name;
      const ids = poe2BuildGemIds(name);
      if (!ids) {
        return { name, index, id: undefined, kind: undefined };
      }
      // The first gem in a link is normally the active skill; later positions
      // are supports. Names that exist as only one kind fall back to it, which
      // covers links authored support-first (for example Blasphemy + a curse).
      const id = index === 0 ? ids.skill ?? ids.support : ids.support ?? ids.skill;
      const kind = id === ids.support ? 'support' : 'skill';
      return { name, index, id, kind };
    });

    const missing = resolved.filter((entry) => !entry.id);
    for (const entry of missing) {
      warnings.push(
        `Gem ${entry.name} has no id in the pinned PoB2 gem table; its link position is skipped.`,
      );
    }

    const active = resolved.find((entry) => entry.kind === 'skill');
    if (!active?.id) {
      if (resolved.length > 0 && missing.length === 0) {
        warnings.push(`Gem group ${group.slot} has no active skill; skipped.`);
      }
      continue;
    }

    const supports = resolved
      .filter((entry) => entry.kind === 'support' && entry.id)
      .map((entry) => entry.id!);
    supportCount += supports.length;
    skills.push({
      id: active.id,
      ...(supports.length > 0 ? { support_skills: supports } : {}),
    });

    // A group can list more than one active skill. The first one owns the
    // supports; the rest become their own hint with no supports.
    for (const entry of resolved) {
      if (entry === active || entry.kind !== 'skill' || !entry.id) continue;
      skills.push({ id: entry.id });
    }
  }

  const inventorySlots: BuildPlannerDocument['inventory_slots'] = [];
  const pushItem = (item: GearItem, slotName: string) => {
    const slot = poe2BuildInventorySlot(slotName);
    if (!slot) {
      warnings.push(`Gear slot ${slotName} has no Build Planner inventory id.`);
      return;
    }
    inventorySlots.push({
      inventory_id: slot.id,
      ...(slot.slot_x ? { slot_x: slot.slot_x } : {}),
      additional_text: itemText(item),
    });
  };
  for (const item of snapshot.gear) pushItem(item, item.slot);
  for (const charm of snapshot.charms) pushItem(charm, charm.slot);

  const label = stepLabel(guide, step);
  const link = `${SITE_ORIGIN}/build.html?game=poe2#build=${encodeURIComponent(
    guide.id,
  )}&step=${encodeURIComponent(step)}`;
  const document: BuildPlannerDocument = {
    name: `${guide.name} - ${label}`,
    author: SITE_NAME,
    link,
    description: guide.summary,
    ascendancy,
    passives,
    skills,
    inventory_slots: inventorySlots,
  };

  return {
    fileName: `exilefoundry-${slugify(guide.id)}-${slugify(step)}.build`,
    text: `${JSON.stringify(document, null, 2)}\n`,
    document,
    stepLabel: label,
    counts: {
      passives: passives.length,
      skills: skills.length,
      supports: supportCount,
      items: inventorySlots.length,
    },
    warnings,
  };
}

export { POE2_BUILD_PLANNER_VERSION };
