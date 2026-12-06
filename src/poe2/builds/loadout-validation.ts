import Ajv2020 from 'ajv/dist/2020.js';
import buildSchema from './schema/build.schema.json' with { type: 'json' };

const validateSeed = new Ajv2020({ allErrors: true, strict: false }).compile(buildSchema);

/** Validate authored seed fields against the canonical schema, excluding production evidence. */
export function isValidPoe2Loadout(value: unknown): boolean {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const { evidence: _evidence, ...seed } = value as Record<string, unknown>;
  void _evidence;
  if (!validateSeed(seed)) return false;
  const loadout = value as {
    charms: { slot: number }[];
    weaponSets: { set: number }[];
    equipment: { slot: string }[];
  };
  const unique = <T>(items: readonly T[], key: (item: T) => unknown) =>
    new Set(items.map(key)).size === items.length;
  return unique(loadout.charms, (charm) => charm.slot) &&
    unique(loadout.weaponSets, (set) => set.set) &&
    unique(loadout.equipment, (item) => item.slot);
}
