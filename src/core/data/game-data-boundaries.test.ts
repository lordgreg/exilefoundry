import { describe, expect, it } from 'vitest';
import generatedPresets from '../../generated/poe1/presets.json';
import generatedBaseTypes from './base-types.json';
import knownBases from './known-base-types.json';
import knownClasses from './known-classes.json';
import classMap from './class-map.json';
import {
  baseTypeMeta,
  baseTypes,
  getGameBaseTypes,
} from './base-types.ts';
import {
  FILTER_CLASSES,
  getGameClassRegistry,
  getGameEquipmentClasses,
  getGameFlaskClasses,
  knownClassMeta,
  knownClasses as currentKnownClasses,
} from './classes.ts';
import { ECONOMY, getGameEconomy } from './economy.ts';
import {
  EMIT_SAFE_BASE_TYPES,
  EMIT_SAFE_CLASSES,
  getGameEmitSafeBaseTypes,
  getGameEmitSafeClasses,
} from './emit-safe.ts';
import { getGameBaseTypeNames } from './game-base-registry.ts';
import { getGamePresets } from './game-presets.ts';
import { PRESET_VERSION } from '../../compiled-data/index.ts';

describe('game-scoped dataset owners', () => {
  it('scopes base types and preserves the existing PoE 1 exports', () => {
    const data = getGameBaseTypes('poe1');
    expect(data.items).toBe(baseTypes);
    expect(data.meta).toBe(baseTypeMeta);
    expect(data.items).toEqual(generatedBaseTypes.items);
    expect(data.meta).toEqual(generatedBaseTypes.meta);
    expect(() => getGameBaseTypes('poe2')).toThrow(
      'Base types are not available for "poe2"',
    );
    expect(getGameBaseTypeNames('poe1')).toBe(knownBases.names);
    expect(() => getGameBaseTypeNames('poe2')).toThrow(
      'Base-type registry is not available for "poe2"',
    );
  });

  it('scopes class registries and preserves their existing PoE 1 exports', () => {
    const registry = getGameClassRegistry('poe1');
    expect(registry.knownClasses).toBe(currentKnownClasses);
    expect(registry.meta).toBe(knownClassMeta);
    expect(registry.filterClasses).toBe(FILTER_CLASSES);
    expect(registry.knownClasses).toBe(knownClasses.names);
    expect(registry.filterClasses).toBe(classMap);
    expect(() => getGameClassRegistry('poe2')).toThrow(
      'Class registry is not available for "poe2"',
    );
  });

  it('scopes equipment classes and emit-safe names without PoE 1 fallback', () => {
    const equipment = getGameEquipmentClasses('poe1');
    expect(equipment).toContain('Body Armours');
    expect(getGameFlaskClasses('poe1')).toEqual(
      equipment.filter((name) => name.endsWith('Flasks')),
    );
    expect(() => getGameEquipmentClasses('poe2')).toThrow(
      'Equipment classes are not available for "poe2"',
    );
    expect(() => getGameFlaskClasses('poe2')).toThrow(
      'Equipment classes are not available for "poe2"',
    );

    expect(getGameEmitSafeBaseTypes('poe1')).toBe(EMIT_SAFE_BASE_TYPES);
    expect(getGameEmitSafeClasses('poe1')).toBe(EMIT_SAFE_CLASSES);
    expect(() => getGameEmitSafeBaseTypes('poe2')).toThrow(
      'Base-type registry is not available for "poe2"',
    );
    expect(() => getGameEmitSafeClasses('poe2')).toThrow(
      'Class registry is not available for "poe2"',
    );
  });

  it('scopes compiled presets and economy without conflating their identities', () => {
    expect(getGamePresets('poe1')).toBe(generatedPresets);
    expect(getGameEconomy('poe1')).toBe(ECONOMY);
    expect(PRESET_VERSION).toBe(generatedPresets.version);
    expect(() => getGamePresets('poe2')).toThrow(
      'Compiled presets are not available for "poe2"',
    );
    expect(() => getGameEconomy('poe2')).toThrow(
      'Economy data is not available for "poe2"',
    );
  });
});
