import catalogue from '../../../generated/poe2/presets.json';
import economy from '../../../generated/poe2/economy.json';
import type { Poe2Filter, Poe2Rule, Poe2StyleAction } from './types.ts';

type PresetPhase = 'campaign' | 'maps' | 'endgame';
type PresetStrictness = 'soft' | 'strict' | 'uber';

export type Poe2PresetProfile =
  | { mode: 'from-scratch' }
  | { mode: 'family'; familyId: string }
  | { mode: 'ascendancy'; ascendancyId: string; familyId?: string }
  | { mode: 'build'; buildId: string };

export type Poe2PresetSelection = Poe2PresetProfile & {
  phase: PresetPhase;
  strictness: PresetStrictness;
};

export interface Poe2BuildFilterFocus {
  id: string;
  classesByPhase: Readonly<Record<PresetPhase, readonly string[]>>;
}

function gearClasses(
  selection: Poe2PresetSelection,
  buildFocus?: Poe2BuildFilterFocus,
): string[] {
  if (selection.mode === 'from-scratch') return [];
  if (selection.mode === 'build') {
    if (!buildFocus || buildFocus.id !== selection.buildId) {
      throw new Error(`Unknown PoE 2 build filter profile: ${selection.buildId}`);
    }
    return [...buildFocus.classesByPhase[selection.phase]];
  }
  let familyId = selection.familyId;
  if (selection.mode === 'ascendancy') {
    const profile = catalogue.ascendancies.find(({ id }) => id === selection.ascendancyId);
    if (!profile) throw new Error(`Unknown PoE 2 ascendancy: ${selection.ascendancyId}`);
    familyId ??= profile.defaultFamily;
  } else if (selection.mode !== 'family') {
    throw new Error('Unknown PoE 2 preset mode');
  }
  const family = catalogue.families.find(({ id }) => id === familyId);
  if (!family) throw new Error(`Unknown PoE 2 preset family: ${familyId}`);
  return [...family.gearFocus.weaponClasses, ...(family.gearFocus.offhandClasses ?? [])];
}

function stylesFor(priority: string, selection: Poe2PresetSelection): Poe2StyleAction[] {
  const campaign = priority === 'quest-items' || priority === 'skill-gem-materials';
  const mapping = priority === 'waystones' || priority === 'socketables' ||
    priority === 'currency-stack-class';
  const endgame = priority === 'waystones' || priority === 'socketables' ||
    priority === 'known-currency-bases';
  const focus =
    priority === 'gear-focus' ||
    (selection.phase === 'campaign' && campaign) ||
    (selection.phase === 'maps' && mapping) ||
    (selection.phase === 'endgame' && endgame);
  if (!focus && priority !== 'known-currency-bases') return [];

  // Use only arguments from the individual target-client style probes.
  const styles: Poe2StyleAction[] = [{ action: 'SetBorderColor', values: [0, 240, 190, 255] }];
  if (focus && selection.strictness !== 'soft') {
    styles.push({ action: 'SetTextColor', values: [0, 240, 190, 255] });
  }
  if (focus && selection.strictness === 'uber') {
    styles.push({ action: 'SetFontSize', values: [42] });
  }
  return styles;
}

function orderedBaseTypes(priority: {
  id: string;
  condition?: { baseTypes?: readonly string[] };
}): string[] {
  const names = [...(priority.condition?.baseTypes ?? [])];
  if (priority.id !== 'known-currency-bases') return names;
  const tiers = economy.tiers.currency as Record<string, number>;
  return names
    .map((name, index) => ({ name, index, tier: tiers[name] }))
    .sort((left, right) =>
      (left.tier ?? Number.POSITIVE_INFINITY) -
        (right.tier ?? Number.POSITIVE_INFINITY) ||
      left.index - right.index,
    )
    .map(({ name }) => name);
}

/** Starter presets prioritize exact reviewed names, then show all other drops. */
export function buildPoe2Preset(
  selection: Poe2PresetSelection,
  buildFocus?: Poe2BuildFilterFocus,
): Poe2Filter {
  if (!catalogue.phases.some(({ id }) => id === selection.phase)) {
    throw new Error(`Unknown PoE 2 preset phase: ${selection.phase}`);
  }
  if (!catalogue.strictness.some(({ id }) => id === selection.strictness)) {
    throw new Error(`Unknown PoE 2 preset strictness: ${selection.strictness}`);
  }

  const equipment = gearClasses(selection, buildFocus);
  const rules: Poe2Rule[] = [];
  for (const priority of catalogue.visibility.priorities) {
    const classes = priority.familySpecific ? equipment : priority.condition?.classes ?? [];
    const baseTypes = orderedBaseTypes(priority);
    for (const [condition, names] of [
      ['BaseType', baseTypes],
      ['Class', classes],
    ] as const) {
      for (const value of names) {
        rules.push({
          action: 'Show',
          conditions: [{ condition, operator: '==', value }],
          styles: stylesFor(priority.id, selection),
        });
      }
    }
  }
  rules.push({
    action: 'Show',
    conditions: [],
    styles: [{ action: 'SetBorderColor', values: [255, 0, 255, 255] }],
  });
  return { rules };
}
