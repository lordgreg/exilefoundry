import type { Poe2Condition } from './types.ts';

export type Poe2DefenceTag =
  | 'str_armour'
  | 'dex_armour'
  | 'int_armour'
  | 'str_dex_armour'
  | 'str_int_armour'
  | 'dex_int_armour'
  | 'str_dex_int_armour';

export interface Poe2DefenceOption {
  id: Poe2DefenceTag;
  label: string;
  hint: string;
}

interface DefenceDefinition {
  label: string;
  hint: string;
  attributes: readonly ('str' | 'dex' | 'int')[];
  /** Existing preset condition order; keep emitted bytes stable. */
  order: readonly ('str' | 'dex' | 'int')[];
}

const DEFINITIONS: Record<Poe2DefenceTag, DefenceDefinition> = {
  str_armour: {
    label: 'Armour only',
    hint: 'Strength bases with Armour and no Evasion or Energy Shield.',
    attributes: ['str'],
    order: ['str', 'dex', 'int'],
  },
  dex_armour: {
    label: 'Evasion only',
    hint: 'Dexterity bases with Evasion and no Armour or Energy Shield.',
    attributes: ['dex'],
    order: ['dex', 'str', 'int'],
  },
  int_armour: {
    label: 'Energy Shield only',
    hint: 'Intelligence bases with Energy Shield and no Armour or Evasion.',
    attributes: ['int'],
    order: ['int', 'str', 'dex'],
  },
  str_dex_armour: {
    label: 'Armour + Evasion',
    hint: 'Strength/dexterity bases with both Armour and Evasion.',
    attributes: ['str', 'dex'],
    order: ['str', 'dex', 'int'],
  },
  str_int_armour: {
    label: 'Armour + Energy Shield',
    hint: 'Strength/intelligence bases with both Armour and Energy Shield.',
    attributes: ['str', 'int'],
    order: ['str', 'int', 'dex'],
  },
  dex_int_armour: {
    label: 'Evasion + Energy Shield',
    hint: 'Dexterity/intelligence bases with both Evasion and Energy Shield.',
    attributes: ['dex', 'int'],
    order: ['dex', 'int', 'str'],
  },
  str_dex_int_armour: {
    label: 'Armour + Evasion + Energy Shield',
    hint: 'Bases with all three defences.',
    attributes: ['str', 'dex', 'int'],
    order: ['str', 'dex', 'int'],
  },
};

const TAGS = Object.keys(DEFINITIONS) as Poe2DefenceTag[];

export const POE2_DEFENCE_OPTIONS: readonly Poe2DefenceOption[] = TAGS.map(
  (id) => ({ id, ...DEFINITIONS[id] }),
);

export function isPoe2DefenceTag(value: unknown): value is Poe2DefenceTag {
  return typeof value === 'string' && (TAGS as string[]).includes(value);
}

export function poe2DefenceLabel(tag: string): string {
  return isPoe2DefenceTag(tag) ? DEFINITIONS[tag].label : tag;
}

/** Pure-base defence predicates matching the family tag names. */
export function poe2DefenceConditions(tag: Poe2DefenceTag): Poe2Condition[] {
  const { attributes, order } = DEFINITIONS[tag];
  const present = new Set(attributes);
  return order.map((attribute) => {
    const condition = attribute === 'str'
      ? 'BaseArmour'
      : attribute === 'dex'
        ? 'BaseEvasion'
        : 'BaseEnergyShield';
    return present.has(attribute)
      ? { condition, operator: '>=', value: 1 }
      : { condition, operator: '<=', value: 0 };
  });
}

function conditionKey(condition: Poe2Condition): string {
  return `${condition.condition}:${condition.operator}:${condition.value}`;
}

/**
 * Recognises the exact three-condition defence set used by preset gear rules,
 * so the shared editor can show the tag instead of three unsupported lines.
 */
export function poe2DefenceTagForConditions(
  conditions: readonly Poe2Condition[],
): Poe2DefenceTag | undefined {
  const defenceConditions = conditions.filter(
    (condition) =>
      condition.condition === 'BaseArmour' ||
      condition.condition === 'BaseEvasion' ||
      condition.condition === 'BaseEnergyShield',
  );
  if (defenceConditions.length !== 3) return undefined;
  const actual = defenceConditions.map(conditionKey).sort().join('|');
  return TAGS.find(
    (tag) => poe2DefenceConditions(tag).map(conditionKey).sort().join('|') === actual,
  );
}
