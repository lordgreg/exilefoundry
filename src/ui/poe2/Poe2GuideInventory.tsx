import type {
  Poe2DecodedBuild,
  Poe2DecodedItem,
  Poe2DecodedSlot,
} from '../../core/poe2/pob-code.ts';
import { joinSlotsAndItems } from '../../core/poe2/pob-code.ts';
import {
  InventorySheet,
  InventorySlotCell,
  type InventoryDisplayItem,
  type InventorySheetSlot,
} from '../InventoryPanel.tsx';
import { normalizeSlotName } from '../inventory.ts';

/**
 * The core inventory silhouette includes empty slots, like the PoE 1 sheet.
 * The third ring sits above the first so belt stays directly below body
 * armour, with gloves to its left and boots to its right. Optional charm and
 * flask slots appear only when recorded in the item set (the third ring only
 * when equipped). An empty box is not a modeled item.
 */
export const POE2_INVENTORY_AREAS = `
  "weapon weapon ring3 helmet amulet offhand offhand"
  "weapon weapon ring1 body ring2 offhand offhand"
  ". . gloves belt boots . ."
  "charm1 charm2 charm3 flask1 flask2 . ."
`;
export const POE2_INVENTORY_MOBILE_AREAS = `
  "weapon helmet offhand"
  "weapon body offhand"
  "ring1 amulet ring2"
  "gloves belt boots"
  "ring3 flask1 flask2"
  "charm1 charm2 charm3"
`;

const CORE_SLOTS: readonly InventorySheetSlot[] = [
  { area: 'weapon', slot: 'Weapon 1', label: 'Weapon', tall: true },
  { area: 'helmet', slot: 'Helmet', label: 'Helmet' },
  { area: 'amulet', slot: 'Amulet', label: 'Amulet', compact: true },
  { area: 'offhand', slot: 'Weapon 2', label: 'Off hand', tall: true },
  { area: 'ring1', slot: 'Ring 1', label: 'Ring', compact: true },
  { area: 'body', slot: 'Body Armour', label: 'Body Armour', tall: true },
  { area: 'ring2', slot: 'Ring 2', label: 'Ring', compact: true },
  { area: 'gloves', slot: 'Gloves', label: 'Gloves' },
  { area: 'belt', slot: 'Belt', label: 'Belt' },
  { area: 'boots', slot: 'Boots', label: 'Boots' },
];

const OPTIONAL_SLOTS: readonly InventorySheetSlot[] = [
  { area: 'ring3', slot: 'Ring 3', label: 'Ring', compact: true },
  { area: 'charm1', slot: 'Charm 1', label: 'Charm', compact: true, glyph: 'Amulet' },
  { area: 'charm2', slot: 'Charm 2', label: 'Charm', compact: true, glyph: 'Amulet' },
  { area: 'charm3', slot: 'Charm 3', label: 'Charm', compact: true, glyph: 'Amulet' },
  { area: 'flask1', slot: 'Flask 1', label: 'Flask', compact: true, glyph: 'Flask' },
  { area: 'flask2', slot: 'Flask 2', label: 'Flask', compact: true, glyph: 'Flask' },
];

const SWAP_SLOTS: readonly InventorySheetSlot[] = [
  { slot: 'Weapon 1 Swap', label: 'Weapon · alt set', tall: true, glyph: 'Weapon 1' },
  { slot: 'Weapon 2 Swap', label: 'Off hand · alt set', tall: true, glyph: 'Weapon 2' },
];

const MEASURED_ANNOTATION = 'Decoded from the measured PoB2 build code';

type PopulatedSlot = { slot: Poe2DecodedSlot; item: Poe2DecodedItem };

function isPopulated(entry: {
  slot: Poe2DecodedSlot;
  item: Poe2DecodedItem | undefined;
}): entry is PopulatedSlot {
  return entry.item !== undefined;
}

function displayItem(slotName: string, item: Poe2DecodedItem): InventoryDisplayItem {
  return {
    slot: slotName,
    base: item.name,
    rarity: item.rarity,
    mods: item.modifiers,
    ilvl: item.itemLevel,
    requirements: item.requirements,
  };
}

function swapEntry(slotName: string): InventorySheetSlot {
  const weapon1 = normalizeSlotName(slotName) === 'weapon 1 swap';
  return {
    slot: slotName,
    label: weapon1 ? 'Weapon · alt set' : 'Off hand · alt set',
    tall: true,
    glyph: weapon1 ? 'Weapon 1' : 'Weapon 2',
  };
}

/**
 * Measured PoE 2 equipment in the same dark sheet as the PoE 1 inventory.
 * The decoded build code is the only source: no budget band, item level or
 * flask is added when PoB2 did not supply it. Every populated slot renders,
 * including PoB2 slots this layout does not know (for example jewel sockets).
 */
export default function Poe2GuideInventory({ build }: { build: Poe2DecodedBuild }) {
  const populated = joinSlotsAndItems(build).filter(isPopulated);
  const present = new Set(build.slots.map((slot) => normalizeSlotName(slot.name)));
  const populatedKeys = new Set(populated.map(({ slot }) => normalizeSlotName(slot.name)));
  const mainSlots = [
    ...CORE_SLOTS,
    ...OPTIONAL_SLOTS.filter((slot) => {
      const key = normalizeSlotName(slot.slot);
      // PoB2 saves Ring 3 even when the build has no additional ring slot.
      return present.has(key) && (key !== 'ring 3' || populatedKeys.has(key));
    }),
  ];
  const mainKeys = new Set(mainSlots.map((slot) => normalizeSlotName(slot.slot)));
  const swapKeys = new Set(SWAP_SLOTS.map((slot) => normalizeSlotName(slot.slot)));
  const alternate = populated.filter(({ slot }) =>
    swapKeys.has(normalizeSlotName(slot.name)),
  );
  const other = populated.filter(({ slot }) => {
    const key = normalizeSlotName(slot.name);
    return !mainKeys.has(key) && !swapKeys.has(key);
  });

  return (
    <InventorySheet
      label="Inventory"
      note="decoded PoB2 equipment"
      slots={mainSlots}
      items={populated.map(({ slot, item }) => displayItem(slot.name, item))}
      areas={POE2_INVENTORY_AREAS}
      mobileAreas={POE2_INVENTORY_MOBILE_AREAS}
      annotation={MEASURED_ANNOTATION}
    >
      {alternate.length > 0 && (
        <div className="mt-3 border-t border-[#3a3529] pt-2">
          <p className="text-[10px] uppercase tracking-[0.2em] text-[#8d7a4c]">
            Alternate weapon set
          </p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {alternate.map(({ slot, item }) => (
              <InventorySlotCell
                key={slot.name}
                entry={swapEntry(slot.name)}
                item={displayItem(slot.name, item)}
                annotation={MEASURED_ANNOTATION}
              />
            ))}
          </div>
        </div>
      )}

      {other.length > 0 && (
        <div className="mt-3 border-t border-[#3a3529] pt-2">
          <p className="text-[10px] uppercase tracking-[0.2em] text-[#8d7a4c]">
            Other equipped slots
          </p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {other.map(({ slot, item }) => (
              <InventorySlotCell
                key={slot.name}
                entry={{ slot: slot.name, label: slot.name }}
                item={displayItem(slot.name, item)}
                annotation={MEASURED_ANNOTATION}
              />
            ))}
          </div>
        </div>
      )}
    </InventorySheet>
  );
}
