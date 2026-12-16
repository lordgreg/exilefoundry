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
