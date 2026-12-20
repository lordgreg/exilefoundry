import { useState, type CSSProperties, type ReactNode } from 'react';
import type { FlaskChoice, GearItem, UniqueRef } from '../core/builds/types.ts';
import SlotGlyph from './SlotGlyph.tsx';
import Tooltip from './Tooltip.tsx';
import ItemArtwork from './assets/ItemArtwork.tsx';
import { flaskArtFallbackKey, normalizedItemBase } from './assets/item-art-fallback.ts';
import {
  ARMOUR_ATTRIBUTE_INFO,
  armourBaseProfile,
  type ArmourAttribute,
  type ArmourBaseProfile,
} from '../core/data/armour-base.ts';
import {
  CHARM_COUNT,
  FLASK_COUNT,
  INVENTORY_COLUMNS,
  INVENTORY_ROWS,
  INVENTORY_AREAS,
  INVENTORY_SLOTS,
  normalizeSlotName,
  splitGear,
  weaponSetSlots,
} from './inventory.ts';

export type InventoryGame = 'poe1' | 'poe2';

/** PoE's item-name colours, so the sheet reads at a glance. */
const RARITY_COLOUR: Record<string, string> = {
  NORMAL: 'text-zinc-200',
  MAGIC: 'text-[#8888ff]',
  RARE: 'text-[#ffff77]',
  UNIQUE: 'text-[#af6025]',
};

const RARITY_LABEL: Record<string, string> = {
  NORMAL: 'Normal',
  MAGIC: 'Magic',
  RARE: 'Rare',
  UNIQUE: 'Unique',
};

const RARITY_BORDER: Record<string, string> = {
  NORMAL: 'border-[#3f4650]',
  MAGIC: 'border-[#3f4f8f]',
  RARE: 'border-[#7a6f2a]',
  UNIQUE: 'border-[#7a4a1f]',
};

const RARITY_GLOW: Record<string, string> = {
  NORMAL: 'from-zinc-800/30',
  MAGIC: 'from-[#1b2240]/50',
  RARE: 'from-[#2d2a14]/60',
  UNIQUE: 'from-[#2c1a10]/60',
};

/** PoE attribute colours: Strength red, Dexterity green, Intelligence blue. */
const ATTRIBUTE_COLOURS: Record<ArmourAttribute, { chip: string; bar: string }> = {
  str: { chip: 'border-[#9f463a] bg-[#3a1b17]/85 text-[#f0b7ae]', bar: 'bg-[#c15545]' },
  dex: { chip: 'border-[#4f8a58] bg-[#18301d]/85 text-[#b8e0be]', bar: 'bg-[#5ea268]' },
  int: { chip: 'border-[#4f6fae] bg-[#18233d]/85 text-[#b8c9ef]', bar: 'bg-[#6286c9]' },
};

function ArmourProfileChips({ profile, compact = false }: { profile: ArmourBaseProfile; compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1">
      {profile.attributes.map((attribute) => (
        <span
          key={attribute}
          data-armour-attribute={attribute}
          className={`rounded-sm border px-1 font-semibold uppercase leading-tight tracking-wide ${
            compact ? 'text-[clamp(5px,1.25cqw,7px)]' : 'text-[8px]'
          } ${ATTRIBUTE_COLOURS[attribute].chip}`}
        >
          {ARMOUR_ATTRIBUTE_INFO[attribute].short}
        </span>
      ))}
    </span>
  );
}

/**
 * The smallest item shape the sheet renders. `GearItem` satisfies it, and the
 * measured PoE 2 decoder supplies `itemLevel` without a PoE 1 budget band.
 */
export interface InventoryDisplayItem {
  slot: string;
  base: string;
  mods: readonly string[];
  implicits?: readonly { mod: string; currency: string }[];
  /** Measured item level, when the source records one. */
  ilvl?: number;
  /** Exact requirements decoded from the source item text, when present. */
  requirements?: string;
  /** PoE 1 budget band; absent when the item was decoded, not authored. */
  budget?: string;
  rarity?: string;
  note?: string;
}

/** One box in an inventory grid. `area` is optional for non-grid sections. */
export interface InventorySheetSlot {
  area?: string;
  slot: string;
  label: string;
  tall?: boolean;
  compact?: boolean;
  /** Glyph to draw; defaults to `slot` so PoE 1 names keep their art. */
  glyph?: string;
}

export function ItemTooltipContent({
  item,
  slotLabel,
  uniqueName,
  annotation,
  game = 'poe1',
}: {
  item: InventoryDisplayItem;
  slotLabel: string;
  uniqueName?: string;
  annotation?: string;
  game?: InventoryGame;
}) {
  const colour = RARITY_COLOUR[item.rarity ?? 'RARE'] ?? RARITY_COLOUR.RARE!;
  const armour = armourBaseProfile(game, item.slot, item.base);
  const details = [
    slotLabel,
    item.ilvl === undefined ? '' : `item level ${item.ilvl}`,
    item.requirements ? `requires ${item.requirements}` : '',
    item.budget ?? '',
  ].filter(Boolean);
  return (
    <div>
      <span className="mb-1 block text-[9px] uppercase tracking-[0.14em] text-gold-400">
        {annotation ?? (item.rarity === 'UNIQUE' ? 'Suggested unique' : 'Build gear recommendation')}
      </span>
      {uniqueName && <strong className={`block ${colour}`}>{uniqueName}</strong>}
      <span className={`block ${colour}`}>{item.base}</span>
      <span className={`block ${colour}`}>
        {RARITY_LABEL[item.rarity ?? 'RARE'] ?? item.rarity ?? 'Rare'} item
      </span>
      <span className="block text-zinc-400">{details.join(' · ')}</span>
      {armour && (
        <span data-armour-profile={armour.shortLabel} className="mt-1.5 block">
          <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
            <ArmourProfileChips profile={armour} />
            <span className="text-zinc-300">{armour.title}</span>
            {armour.attributes.length === 1 && (
              <span className="text-zinc-400">· {armour.detail}</span>
            )}
          </span>
          {armour.attributes.length > 1 && (
            <span className="mt-0.5 block text-[10px] leading-snug text-zinc-400">
              {armour.detail}
            </span>
          )}
        </span>
      )}
      {item.implicits && item.implicits.length > 0 && (
        <span className="mt-2 block border-t border-ink-700 pt-1.5">
          <span className="block text-[9px] uppercase tracking-[0.14em] text-[#8f7ad6]">
            Eldritch implicits
          </span>
          {item.implicits.map((implicit) => (
            <span key={`${implicit.currency}-${implicit.mod}`} className="block text-[#b7a6ef]">
              {implicit.mod}
              <span className="ml-1 text-[9px] uppercase tracking-wide text-zinc-400">
                {implicit.currency === 'ember' ? 'Ember' : 'Ichor'}
              </span>
            </span>
          ))}
        </span>
      )}
      {item.note && <span className="mt-1 block text-zinc-400">{item.note}</span>}
      <span className="mt-1 block">
        {item.mods.map((mod) => (
          <span key={mod} className="block text-zinc-300">
            {mod}
          </span>
        ))}
      </span>
    </div>
  );
}

function uniqueSlotMatches(uniqueSlot: string, gearSlot: string): boolean {
  switch (uniqueSlot) {
    case 'weapon': return gearSlot === 'Weapon 1' || gearSlot === 'Weapon 1 Swap';
    case 'offhand': return gearSlot === 'Weapon 2' || gearSlot === 'Weapon 2 Swap';
    case 'helmet': return gearSlot === 'Helmet';
    case 'body': return gearSlot === 'Body Armour';
    case 'amulet': return gearSlot === 'Amulet';
    case 'ring': return gearSlot === 'Ring 1' || gearSlot === 'Ring 2';
    case 'gloves': return gearSlot === 'Gloves';
    case 'belt': return gearSlot === 'Belt';
    case 'boots': return gearSlot === 'Boots';
    case 'jewel': return gearSlot.startsWith('Jewel');
    default: return false;
  }
}

export function uniqueNameForItem(
  item: GearItem | undefined,
  uniques: readonly UniqueRef[],
  checkpointBand?: string,
): string | undefined {
  if (!item || item.rarity !== 'UNIQUE') return undefined;
  const matches = uniques.filter((unique) =>
    unique.baseType === item.base &&
    uniqueSlotMatches(unique.slot, item.slot) &&
    (unique.from !== 'pinnacle' || checkpointBand === 'pinnacle'),
  );
  return matches.length === 1 ? matches[0]?.displayName : undefined;
}

/** Both games resolve exact official art, then a shared original archetype. */
function SlotArt({
  game,
  item,
  uniqueName,
  className,
}: {
  game: InventoryGame;
  item: InventoryDisplayItem;
  uniqueName?: string;
  className: string;
}) {
  const unique = uniqueName ?? (game === 'poe2' && item.rarity?.toUpperCase() === 'UNIQUE' ? item.base : undefined);
  return (
    <ItemArtwork
      game={game}
      kind={unique ? 'unique' : 'base'}
      name={unique ?? normalizedItemBase(item.base)}
      item={item}
      className={className}
    />
  );
}

/** Keeps the item text readable over its art without hiding the art. */
function ArtScrim() {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-t from-[#090c12] via-[#090c12]/40 to-transparent"
    />
  );
}

/** Where a tooltip opens: top slots open down, bottom slots open up. */
const TOOLTIP_BELOW = new Set(['weapon', 'helmet', 'amulet', 'offhand']);
export function InventorySlotCell({
  entry,
  item,
  uniqueName,
  annotation,
  emptyText = 'Empty',
  game = 'poe1',
}: {
  entry: InventorySheetSlot;
  emptyText?: string;
  item?: InventoryDisplayItem;
  uniqueName?: string;
  annotation?: string;
  game?: InventoryGame;
}) {
  const tall = entry.tall ?? false;
  const rarity = item?.rarity ?? 'RARE';
  const colour = RARITY_COLOUR[rarity] ?? RARITY_COLOUR.RARE!;
  const border = RARITY_BORDER[rarity] ?? RARITY_BORDER.RARE!;
  const glow = RARITY_GLOW[rarity] ?? RARITY_GLOW.RARE!;
  const compact = entry.compact ?? (entry.slot === 'Amulet' || entry.slot.startsWith('Ring'));
  const armour = item ? armourBaseProfile(game, item.slot, item.base) : undefined;
  const cell = (
    <div
      style={entry.area ? { gridArea: entry.area } : undefined}
      data-inventory-slot={entry.slot}
      tabIndex={item ? 0 : undefined}
      aria-label={`${entry.label}: ${item ? uniqueName ?? item.base : emptyText}${armour ? `, ${armour.title}` : ''}`}
      className={
        'group relative flex h-full min-h-0 min-w-0 flex-col justify-between rounded-[3px] border bg-[#090c12]/80 p-[clamp(2px,0.65cqw,5px)] shadow-[inset_0_0_22px_rgba(0,0,0,0.75)] outline-none [&_svg]:max-h-full [&_svg]:max-w-full ' +
        (item ? border + ' focus-visible:ring-2 focus-visible:ring-gold-400/70' : 'border-[#3a3529]')
      }
    >
      {!item && <SlotGlyph slot={entry.glyph ?? entry.slot} tall={tall} />}
      {item && (
        <>
          <SlotArt
            game={game}
            item={item}
            uniqueName={uniqueName}
            className={`absolute inset-x-0 top-[15%] flex items-center justify-center p-1 opacity-90 ${compact ? 'bottom-0' : 'bottom-[10%]'}`}
          />
          {!compact && <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 z-[1] h-1/3 bg-gradient-to-t from-[#090c12] to-transparent" />}
        </>
      )}
      {item && armour && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 z-20 flex h-[3px] overflow-hidden rounded-t-[2px]"
        >
          {armour.attributes.map((attribute) => (
            <span key={attribute} className={`flex-1 ${ATTRIBUTE_COLOURS[attribute].bar}`} />
          ))}
        </span>
      )}
      <span className={`relative z-10 truncate text-[clamp(7px,1.65cqw,10px)] uppercase leading-tight tracking-wide text-[#b3a68a] ${item && armour ? 'sm:pr-8' : ''}`}>
        {entry.label}
      </span>
      {item && armour && (
        <span className="pointer-events-none absolute right-[clamp(2px,0.65cqw,5px)] top-[clamp(2px,0.65cqw,5px)] z-20 hidden sm:block">
          <ArmourProfileChips profile={armour} compact />
        </span>
      )}
      {item ? (
        <>
          <span className={compact ? 'sr-only' : `relative z-10 block truncate text-[clamp(8px,2cqw,12px)] leading-tight ${colour}`}>
            {item.base}
          </span>
          <span className="sr-only">
            {item.implicits?.map(implicit => implicit.mod).join(' · ')}
            {item.mods.join(' · ')}
          </span>
        </>
      ) : (
        <span className="relative z-10 truncate text-[clamp(7px,1.5cqw,10px)] leading-tight text-zinc-500">{emptyText}</span>
      )}
      {item && (
        <span
          className={`pointer-events-none absolute inset-0 rounded-[2px] bg-gradient-to-br ${glow} to-transparent`}
          aria-hidden
        />
      )}
    </div>
  );
  if (!item) return cell;

  return (
    <Tooltip
      asChild
      preferredSide={entry.area && TOOLTIP_BELOW.has(entry.area) ? 'below' : 'above'}
      className="w-72 p-2.5"
      content={<ItemTooltipContent item={item} slotLabel={entry.label} uniqueName={uniqueName} annotation={annotation} game={game} />}
    >
      {cell}
    </Tooltip>
  );
}

/** One proportional sheet, including the consumable row, at every viewport. */
export function InventorySheet({
  label, note, slots, items, uniqueNames, annotation, weaponSkills, consumables, children, game = 'poe1',
}: {
  label: string;
  note?: string;
  slots: readonly InventorySheetSlot[];
  items: readonly InventoryDisplayItem[];
  uniqueNames?: ReadonlyMap<string, string | undefined>;
  annotation?: string;
  weaponSkills?: readonly { name: string; sets: readonly (1 | 2)[] }[];
  consumables?: ReactNode;
  children?: ReactNode;
  game?: InventoryGame;
}) {
  const [active, setActive] = useState<1 | 2>(1);
  const names = weaponSetSlots(active);
  const bySlot = new Map(items.map(item => [normalizeSlotName(item.slot), item]));
  const skills = weaponSkills?.filter(skill => skill.sets.includes(active)) ?? [];
  const hasSet = names.some(name => bySlot.has(normalizeSlotName(name)));
  const tracks = `repeat(${INVENTORY_COLUMNS}, minmax(0, 1fr))`;
  return (
    <div className="space-y-2 rounded-lg border border-[#5b4a28] bg-[#11161e] p-2">
      <div className="flex items-center justify-between border-b border-[#3a3529] pb-1.5">
        <h4 className="text-[10px] uppercase tracking-[0.28em] text-[#8d7a4c]">{label}</h4>
        {note && <span className="text-[9px] uppercase tracking-[0.16em] text-[#8d7a4c]">{note}</span>}
      </div>
      <div className="mx-auto w-full max-w-[36rem]" style={{ containerType: 'inline-size' }}>
        <div className="space-y-2" style={{
          '--inventory-gap': 'clamp(2px, 1.2cqw, 8px)',
          '--inventory-unit': `calc((100cqw - ${INVENTORY_COLUMNS - 1} * var(--inventory-gap)) / ${INVENTORY_COLUMNS})`,
        } as CSSProperties}>
          <div className="grid gap-[var(--inventory-gap)]" style={{ gridTemplateColumns: tracks }}>
            {names.map((_, hand) => (
              <div key={hand} className={`flex justify-center gap-1 ${hand === 0 ? 'col-span-2 col-start-1' : 'col-span-2 col-start-7'}`}
                role="group" aria-label={hand === 0 ? 'Main hand weapon set' : 'Off hand weapon set'}>
                {([1, 2] as const).map(index => (
                  <button key={index} type="button" aria-label={`Switch to weapon set ${index}`} aria-pressed={active === index} onClick={() => setActive(index)}
                    className={`h-8 min-w-0 flex-1 max-w-10 rounded-sm border text-xs font-semibold focus-visible:outline focus-visible:outline-gold-400 ${active === index ? 'border-gold-400 bg-[#302718] text-gold-400' : 'border-ink-700 text-zinc-400'}`}>
                    {index === 1 ? 'I' : 'II'}
                  </button>
                ))}
              </div>
            ))}
          </div>
          <div data-inventory-grid className="grid gap-[var(--inventory-gap)]" style={{
            gridTemplateColumns: tracks,
            gridTemplateRows: `repeat(${INVENTORY_ROWS}, var(--inventory-unit))`,
            gridTemplateAreas: INVENTORY_AREAS,
          }}>
            {slots.map(entry => {
              const hand = entry.slot === 'Weapon 1' ? 0 : entry.slot === 'Weapon 2' ? 1 : -1;
              const slot = hand === -1 ? entry.slot : names[hand]!;
              return (
                <InventorySlotCell key={entry.slot} entry={entry} item={bySlot.get(normalizeSlotName(slot))}
                  uniqueName={uniqueNames?.get(slot)} annotation={annotation} game={game} emptyText="Not authored" />
              );
            })}
          </div>
          {consumables}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-ink-700 pt-2 text-xs text-zinc-400" aria-live="polite">
        <span className="text-gold-400">Weapon set {active === 1 ? 'I' : 'II'}</span>
        {!hasSet && <span>No equipment authored for this set at this checkpoint.</span>}
        {skills.length > 0 && <span>Assigned skills: {skills.map(skill => skill.name).join(', ')}</span>}
        <span className="ml-auto text-[10px]">Hover or tap items for details</span>
      </div>
      {children}
    </div>
  );
}

function FlaskCell({ flask, label, game }: { flask?: FlaskChoice; label: string; game: InventoryGame }) {
  const cell = (
    <div
      data-inventory-slot={label}
      tabIndex={flask ? 0 : undefined}
      aria-label={flask ? `${label}: ${flask.name}, ${flask.slot} flask` : `${label}: Not authored`}
      className="relative flex h-full min-h-0 min-w-0 flex-col justify-between rounded-[3px] border border-[#3a3529] bg-[#090c12]/80 p-1 shadow-[inset_0_0_18px_rgba(0,0,0,0.75)] outline-none focus-visible:ring-2 focus-visible:ring-gold-400/70 [&_svg]:max-h-full [&_svg]:max-w-full"
    >
      {!flask && <SlotGlyph slot="Flask" />}
      {flask && (
        <>
          <ItemArtwork
            game={game}
            kind="flask"
            name={flask.name}
            fallbackKey={flaskArtFallbackKey(game, flask.name, flask.slot)}
            frames={game === 'poe1' ? 'composite' : 'single'}
            className="absolute inset-x-0 bottom-0 top-[15%] flex items-center justify-center p-1 opacity-90"
          />
          <span className="sr-only">{flask.name} · {flask.slot}</span>
        </>
      )}
      <span className="relative z-10 truncate text-[clamp(7px,1.65cqw,10px)] uppercase leading-tight tracking-wide text-[#b3a68a]">{label === 'Life Flask' ? 'Life' : label === 'Mana Flask' ? 'Mana' : label}</span>
      {!flask && <span className="relative z-10 truncate text-[clamp(7px,1.5cqw,10px)] leading-tight text-zinc-500">Not authored</span>}
    </div>
  );
  if (!flask) return cell;
  return (
    <Tooltip asChild preferredSide="above" className="w-56"
      content={
        <div>
          <strong className="block text-[#8fb4ff]">{flask.name}</strong>
          <span className="block text-zinc-400">{flask.slot} flask</span>
          {flask.note && <span className="mt-1 block">{flask.note}</span>}
        </div>
      }>
      {cell}
    </Tooltip>
  );
}

function ConsumableRow({ game, flasks, charms }: {
  game: InventoryGame;
  flasks: readonly FlaskChoice[];
  charms: readonly InventoryDisplayItem[];
}) {
  const flaskSize = { width: 'var(--inventory-unit)', height: 'calc(2 * var(--inventory-unit) + var(--inventory-gap))' };
  const squareSize = { width: 'var(--inventory-unit)', height: 'var(--inventory-unit)' };
  const flaskSlot = (label: string, flask?: FlaskChoice) => (
    <div key={label} className="shrink-0" style={flaskSize}>
      <FlaskCell game={game} label={label} flask={flask} />
    </div>
  );
  return (
    <div data-inventory-consumables role="group" aria-label={game === 'poe2' ? 'Flasks and charms' : 'Flasks'}
      className="flex items-center justify-center gap-[var(--inventory-gap)]">
      {game === 'poe1' ? Array.from({ length: FLASK_COUNT }, (_, index) => flaskSlot(`Flask ${index + 1}`, flasks[index])) : (
        <>
          {flaskSlot('Life Flask', flasks.find(flask => flask.slot === 'life'))}
          {Array.from({ length: CHARM_COUNT }, (_, index) => {
            const slot = `Charm ${index + 1}`;
            return (
              <div key={slot} className="shrink-0" style={squareSize}>
                <InventorySlotCell game={game} entry={{ slot, label: slot, compact: true, glyph: 'Jewel' }}
                  item={charms.find(charm => normalizeSlotName(charm.slot) === normalizeSlotName(slot))}
                  emptyText="Not authored" />
              </div>
            );
          })}
          {flaskSlot('Mana Flask', flasks.find(flask => flask.slot === 'mana'))}
        </>
      )}
    </div>
  );
}

/**
 * Gear laid out where the game puts it. The panel is a CSS grid, not a copy of
 * the game's art: a dark textured sheet with gold-edged slots, the same reading
 * order as the inventory screen, with item details on hover, focus, or touch.
 */
export default function InventoryPanel({
  gear,
  flasks = [],
  charms = [],
  uniques = [],
  checkpointBand,
  note = 'budget gear',
  showFlasks = true,
  slotLabels,
  annotation,
  uniqueNames: importedUniqueNames,
  weaponSkills,
  game = 'poe1',
}: {
  gear: GearItem[];
  flasks?: FlaskChoice[];
  charms?: readonly InventoryDisplayItem[];
  uniques?: readonly UniqueRef[];
  checkpointBand?: string;
  note?: string;
  showFlasks?: boolean;
  slotLabels?: Partial<Record<string, string>>;
  /** Tooltip source line, e.g. "Imported from Path of Building". */
  annotation?: string;
  /** Explicit slot → unique name map, e.g. from an imported PoB item text. */
  uniqueNames?: ReadonlyMap<string, string | undefined>;
  weaponSkills?: readonly { name: string; sets: readonly (1 | 2)[] }[];
  game?: InventoryGame;
}) {
  const { bySlot, jewels } = splitGear(gear);
  const slots = INVENTORY_SLOTS.map((entry) => ({
    ...entry,
    label: slotLabels?.[entry.slot] ?? entry.label,
  }));
  const uniqueNames = new Map([...bySlot].map(([slot, item]) => [
    slot, importedUniqueNames?.get(slot) ?? uniqueNameForItem(item, uniques, checkpointBand),
  ]));

  return (
    <InventorySheet
      label="Inventory"
      note={note}
      slots={slots}
      items={gear}
      consumables={showFlasks && <ConsumableRow game={game} flasks={flasks} charms={charms} />}
      uniqueNames={uniqueNames}
      annotation={annotation}
      weaponSkills={weaponSkills}
      game={game}
    >
      {jewels.length > 0 && (
        <div className="mt-3 border-t border-[#3a3529] pt-2">
          <p className="text-[10px] uppercase tracking-[0.2em] text-[#8d7a4c]">
            Jewels socketed
          </p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {jewels.map((jewel) => {
              const rarity = jewel.rarity ?? 'RARE';
              const jewelUnique = importedUniqueNames?.get(jewel.slot)
                ?? uniqueNameForItem(jewel, uniques, checkpointBand);
              return (
                <Tooltip
                  key={jewel.slot}
                  asChild
                  preferredSide="above"
                  className="w-72 p-2.5"
                  content={
                    <ItemTooltipContent
                      item={jewel}
                      slotLabel={jewel.slot}
                      uniqueName={jewelUnique}
                      annotation={annotation}
                      game={game}
                    />
                  }
                >
                  <div
                    tabIndex={0}
                    aria-label={`${jewel.base}, ${jewel.slot}`}
                    className="group relative flex min-h-[4rem] flex-col justify-between rounded-[3px] border border-[#3f4f8f] bg-[#090c12]/80 p-2 shadow-[inset_0_0_18px_rgba(0,0,0,0.75)] outline-none focus-visible:ring-2 focus-visible:ring-gold-400/70"
                  >
                    {/* The art layer is the jewel's glyph; the empty glyph
                        would ghost through the low-opacity backdrop. */}
                    <SlotArt
                      game={game}
                      item={jewel}
                      uniqueName={jewelUnique}
                      className="absolute inset-0 flex items-center justify-center p-1 opacity-30"
                    />
                    <ArtScrim />

                    <span className="relative z-10 text-[9px] uppercase tracking-[0.16em] text-[#6f6754]">
                      {jewel.slot}
                    </span>
                    <span
                      className={`relative z-10 mt-1 block break-words text-xs leading-tight ${
                        RARITY_COLOUR[rarity] ?? RARITY_COLOUR.RARE!
                      }`}
                    >
                      {jewel.base}
                    </span>
                    <span className="relative z-10 mt-0.5 block space-y-0.5 text-[9px] leading-snug text-zinc-400">
                      {jewel.mods.slice(0, 3).map((mod) => (
                        <span key={mod} className="block truncate">
                          {mod}
                        </span>
                      ))}
                      {jewel.mods.length > 3 && (
                        <span className="block text-zinc-400">
                          +{jewel.mods.length - 3} more
                        </span>
                      )}
                    </span>
                  </div>
                </Tooltip>
              );
            })}
          </div>
        </div>
      )}
    </InventorySheet>
  );
}
