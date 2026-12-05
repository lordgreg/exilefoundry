import catalogue from '../../../generated/poe2/presets.json';
import economy from '../../../generated/poe2/economy.json';
import type { Poe2Filter, Poe2Rule, Poe2StyleAction, Poe2Theme } from './types.ts';
import { DEFAULT_THEME, themeColors, type ThemeColorRole } from '../themes.ts';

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
  league?: 'current' | 'standard';
  theme?: Poe2Theme;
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
  const role: ThemeColorRole =
    priority === 'gold' ? 'gold'
      : priority === 'known-currency-bases' ? 'valuable-currency'
        : priority === 'currency-stack-class' ? 'currency'
          : priority === 'skill-gem-materials' ? 'gem'
            : priority === 'socketables' ? 'fragment'
              : priority === 'waystones' ? 'map'
                : priority === 'quest-items' ? 'quest'
                  : priority === 'gear-focus' ? 'equipment'
                    : 'fallback';
  const colors = themeColors(selection.theme ?? DEFAULT_THEME, role);
  const rgba = (color: readonly number[]) =>
    [...color.slice(0, 3), color[3] ?? 255] as [number, number, number, number];
  const styles: Poe2StyleAction[] = [
    { action: 'SetTextColor', values: rgba(colors.textColor ?? [255, 255, 255, 255]) },
    { action: 'SetBorderColor', values: rgba(colors.borderColor ?? [255, 255, 255, 255]) },
    { action: 'SetBackgroundColor', values: rgba(colors.backgroundColor ?? [0, 0, 0, 255]) },
  ];
  // Strictness controls emphasis only; themes never change matching, sounds,
  // minimap actions, or font-size semantics.
  const campaignPriority = priority === 'quest-items' || priority === 'skill-gem-materials';
  const mappingPriority = priority === 'waystones' || priority === 'socketables' ||
    priority === 'currency-stack-class';
  const endgamePriority = priority === 'waystones' || priority === 'socketables' ||
    priority === 'known-currency-bases';
  const focus = priority === 'gear-focus' ||
    (selection.phase === 'campaign' && campaignPriority) ||
    (selection.phase === 'maps' && mappingPriority) ||
    (selection.phase === 'endgame' && endgamePriority);
  if (focus && selection.strictness === 'uber') {
    styles.push({ action: 'SetFontSize', values: [42] });
  }
  return styles;
}

function orderedBaseTypes(priority: {
  id: string;
  condition?: { baseTypes?: readonly string[] };
}, selection: Poe2PresetSelection): string[] {
  const names = [...(priority.condition?.baseTypes ?? [])];
  if (priority.id !== 'known-currency-bases' || selection.league === 'standard') return names;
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
    const baseTypes = orderedBaseTypes(priority, selection);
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
