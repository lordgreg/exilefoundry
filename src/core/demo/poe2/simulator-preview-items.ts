import type { PreviewItem } from '../../preview/match.ts';
import { parsePoe2ClipboardText, type Poe2ClipboardItem } from './parse-clipboard.ts';
import { POE2_SIMULATOR_SAMPLES } from './simulator-samples.ts';

/**
 * Randomize draws 14 labels per board, so a small pool repeats most drops.
 * Keep this aligned with the reviewed fixture set rather than lowering it.
 */
export const MINIMUM_POE2_SIMULATOR_POOL_SIZE = 30;

export function poe2ClipboardItemToPreviewItem(
  item: Poe2ClipboardItem,
  id: string,
): PreviewItem | null {
  if (!item.className || !item.rarity) return null;
  return {
    id,
    name: item.baseType ?? item.className,
    itemClass: item.className,
    baseType: item.baseType ?? '',
    rarity: item.rarity as PreviewItem['rarity'],
    ...(item.itemLevel !== undefined ? { itemLevel: item.itemLevel } : {}),
    // The clipboard has no area level. Use item level as the preview's area
    // proxy so the campaign leveling bands evaluate in the simulator the same
    // way they do in game; the filter itself still uses the real AreaLevel.
    ...(item.areaLevel !== undefined || item.itemLevel !== undefined
      ? { areaLevel: item.areaLevel ?? item.itemLevel }
      : {}),
    ...(item.stackSize !== undefined ? { stackSize: item.stackSize } : {}),
    ...(item.waystoneTier !== undefined ? { mapTier: item.waystoneTier } : {}),
    ...(item.baseArmour !== undefined ? { baseArmour: item.baseArmour } : {}),
    ...(item.baseEvasion !== undefined ? { baseEvasion: item.baseEvasion } : {}),
    ...(item.baseEnergyShield !== undefined
      ? { baseEnergyShield: item.baseEnergyShield }
      : {}),
  };
}

function buildSimulatorPreviewItems(): PreviewItem[] {
  // Flatten the parsed blocks first so the index is unique even if a fixture
  // ever expands to more than one item. The fixture test asserts the minimum
  // pool size and id uniqueness; production never throws at module scope.
  const parsed = POE2_SIMULATOR_SAMPLES.flatMap((text) =>
    parsePoe2ClipboardText(text).filter(({ usable }) => usable),
  );
  return parsed.flatMap(({ item }, index) => {
    const converted = poe2ClipboardItemToPreviewItem(
      item,
      `poe2-sample-${index}`,
    );
    return converted ? [converted] : [];
  });
}

export const POE2_SIMULATOR_PREVIEW_ITEMS: readonly PreviewItem[] =
  buildSimulatorPreviewItems();
