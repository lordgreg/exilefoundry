// Compatibility exports for existing PoE 2 artwork key callers. Both games now
// resolve against the same original, metadata-driven fallback catalogue.
export {
  ARMOUR_SLOTS as POE2_ARMOUR_SLOTS,
  ARMOUR_PROFILES as POE2_ARMOUR_PROFILES,
  UTILITY_ART_KEYS as POE2_UTILITY_ART_KEYS,
  ITEM_ART_KEYS as POE2_ART_KEYS,
  itemArtFallbackUrl as poe2ItemArtUrl,
} from '../assets/item-art-fallback.ts';
export type {
  ArmourSlot as Poe2ArmourSlot,
  ArmourProfile as Poe2ArmourProfile,
  ArmourArtKey as Poe2ArmourArtKey,
  UtilityArtKey as Poe2UtilityArtKey,
  ItemArtKey as Poe2ArtKey,
} from '../assets/item-art-fallback.ts';
import { itemArtFallbackKey, type FallbackItem } from '../assets/item-art-fallback.ts';
export function poe2ItemArtKey(item: FallbackItem) {
  return itemArtFallbackKey('poe2', item);
}
