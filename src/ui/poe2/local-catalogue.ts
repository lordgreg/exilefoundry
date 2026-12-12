import generated from '../../generated/poe2/presets.json';
import {
  poe2CatalogueIds,
  toPoe2Catalogue,
} from './catalogue.ts';

const adapted = toPoe2Catalogue(generated);

/** Generated preset metadata only; safe to load in production bundles. */
export const POE2_LOCAL_CATALOGUE = adapted.ok ? adapted.catalogue : null;
export const POE2_LOCAL_CATALOGUE_IDS = POE2_LOCAL_CATALOGUE
  ? poe2CatalogueIds(POE2_LOCAL_CATALOGUE)
  : undefined;
export const POE2_PRESET_VERSION = generated.version;

export interface Poe2FamilyGearFocus {
  weaponClasses: readonly string[];
  offhandClasses: readonly string[];
}

/**
 * The compiled family gear focus, kept alongside the adapted catalogue so a
 * build can inherit the same weapon and offhand classes as its family.
 */
export const POE2_FAMILY_GEAR_FOCUS: Readonly<
  Record<string, Poe2FamilyGearFocus>
> = Object.fromEntries(
  generated.families.map((family) => [
    family.id,
    {
      weaponClasses: family.gearFocus?.weaponClasses ?? [],
      offhandClasses: family.gearFocus?.offhandClasses ?? [],
    },
  ]),
);
