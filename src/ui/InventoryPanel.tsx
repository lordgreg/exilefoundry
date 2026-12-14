import { useState, type CSSProperties, type ReactNode } from 'react';
import type { FlaskChoice, GearItem, UniqueRef } from '../core/builds/types.ts';
import SlotGlyph from './SlotGlyph.tsx';
import Tooltip from './Tooltip.tsx';
import ItemArtwork from './assets/ItemArtwork.tsx';
import { flaskArtFallbackKey, normalizedItemBase } from './assets/item-art-fallback.ts';
import {
  FLASK_COUNT,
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
}: {
  item: InventoryDisplayItem;
  slotLabel: string;
  uniqueName?: string;
  annotation?: string;
}) {
  const colour = RARITY_COLOUR[item.rarity ?? 'RARE'] ?? RARITY_COLOUR.RARE!;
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
  const narrowSide = entry.slot === 'Weapon 1' || entry.slot === 'Weapon 2';
  const modLimit = compact ? 1 : tall ? 5 : 2;
  const cell = (
    <div
      style={entry.area ? { gridArea: entry.area } : undefined}
      // No overflow clip: the tooltip is the full item card and must be able to
      // leave a 4.4rem amulet box. The glow stays inside because it is inset.
      // A focused cell opens the same tooltip, so keyboard readers get it too.
      tabIndex={item ? 0 : undefined}
      className={
        'group relative flex flex-col justify-between rounded-[3px] border bg-[#090c12]/80 shadow-[inset_0_0_22px_rgba(0,0,0,0.75)] outline-none ' +
        (item ? border : 'border-[#3a3529]') +
        (compact
          ? ' h-[4.4rem] w-[4.4rem] min-h-0 justify-self-center self-center p-1'
          : tall
            ? ' min-h-[10rem] p-2'
            : ' min-h-[5.6rem] p-2') +
        (narrowSide ? ' w-[80%] justify-self-center' : '') +
        (item ? ' focus-visible:ring-2 focus-visible:ring-gold-400/70' : '')
      }
    >
      {!item && <SlotGlyph slot={entry.glyph ?? entry.slot} tall={tall} />}
      {item && (
        <>
          <SlotArt
            game={game}
            item={item}
            uniqueName={uniqueName}
            className="absolute inset-0 flex items-center justify-center p-1 opacity-30"
          />
          <ArtScrim />
        </>
      )}

      <span className="relative z-10 text-[9px] uppercase tracking-[0.16em] text-[#6f6754]">
        {entry.label}
      </span>
      {item ? (
        <span
          className={`relative z-10 mt-1 block break-words leading-tight ${
            compact ? 'text-[9px]' : 'text-xs'
          }`}
        >
          <span className={`block ${colour}`}>{item.base}</span>
          {!compact && item.implicits && item.implicits.length > 0 && (
            <span className="mt-0.5 block text-[9px] text-[#a794e0]">
              {item.implicits.map((implicit) => implicit.mod).join(' · ')}
            </span>
          )}
          <span className="mt-0.5 block space-y-0.5 text-[9px] leading-snug text-zinc-400">
            {item.mods.slice(0, modLimit).map((mod) => (
              <span key={mod} className="block truncate">
                {mod}
              </span>
            ))}
            {item.mods.length > modLimit && (
              <span className="block text-[9px] text-zinc-400">
                +{item.mods.length - modLimit} more
              </span>
            )}
          </span>
        </span>
      ) : (
        <span className="relative z-10 mt-1 block text-[10px] text-zinc-500">{emptyText}</span>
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
      content={<ItemTooltipContent item={item} slotLabel={entry.label} uniqueName={uniqueName} annotation={annotation} />}
    >
      {cell}
    </Tooltip>
  );
}

function WeaponInventory({
  game, shared, children, bySlot, uniqueNames, annotation, label, note, weaponSkills,
}: {
  game: InventoryGame;
  shared: ReactNode;
  children?: ReactNode;
  bySlot: ReadonlyMap<string, InventoryDisplayItem>;
  uniqueNames?: ReadonlyMap<string, string | undefined>;
  annotation?: string;
  label: string;
  note?: string;
  weaponSkills?: readonly { name: string; sets: readonly (1 | 2)[] }[];
}) {
  const [active, setActive] = useState<1 | 2>(1);
  const names = weaponSetSlots(active);
  const skills = weaponSkills?.filter(skill => skill.sets.includes(active)) ?? [];
  const hasSet = names.some(name => bySlot.has(normalizeSlotName(name)));
  return (
    <div className="space-y-2 rounded-lg border border-[#5b4a28] bg-[#11161e] p-2">
      <div className="flex items-center justify-between border-b border-[#3a3529] pb-1.5">
        <h4 className="text-[10px] uppercase tracking-[0.28em] text-[#8d7a4c]">{label}</h4>
        {note && <span className="text-[9px] uppercase tracking-[0.16em] text-[#8d7a4c]">{note}</span>}
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_minmax(0,1fr)]">
        {names.map((slot, hand) => {
          const item = bySlot.get(normalizeSlotName(slot));
          const main = hand === 0;
          return (
            <div key={hand} className={main ? 'min-w-0 sm:col-start-1 sm:row-start-1' : 'min-w-0 sm:col-start-3 sm:row-start-1'}>
              <div className="mb-1 flex justify-center gap-1" role="group" aria-label={main ? 'Main hand weapon set' : 'Off hand weapon set'}>
                {([1, 2] as const).map(index => (
                  <button key={index} type="button" aria-label={`Switch to weapon set ${index}`} aria-pressed={active === index} onClick={() => setActive(index)}
                    className={`h-7 w-8 rounded-sm border text-xs font-semibold focus-visible:outline focus-visible:outline-gold-400 ${active === index ? 'border-gold-400 bg-[#302718] text-gold-400' : 'border-ink-700 text-zinc-400'}`}>
                    {index === 1 ? 'I' : 'II'}
                  </button>
                ))}
              </div>
              <InventorySlotCell entry={{ slot: main ? 'Weapon 1' : 'Weapon 2', label: main ? 'Main hand' : 'Off hand', tall: true }}
                item={item} game={game} uniqueName={uniqueNames?.get(slot)} annotation={annotation} emptyText="Not authored" />
            </div>
          );
        })}
        <div className="col-span-2 min-w-0 sm:col-span-1 sm:col-start-2 sm:row-start-1">{shared}</div>
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-ink-700 pt-2 text-xs text-zinc-400" aria-live="polite">
        <span className="text-gold-400">Weapon set {active === 1 ? 'I' : 'II'}</span>
        {!hasSet && <span>No equipment authored for this set at this checkpoint.</span>}
        {skills.length > 0 && <span>Assigned skills: {skills.map(skill => skill.name).join(', ')}</span>}
      </div>
      {children}
    </div>
  );
}

/**
 * The dark inventory sheet around a grid of slots. PoE 1 passes its budget gear;
 * the measured PoE 2 guide passes decoded equipment with no budget band.
 */
export function InventorySheet({
  label,
  note,
  slots,
  items,
  areas,
  mobileAreas,
  annotation,
  uniqueNames,
  weaponSkills,
  children,
  game = 'poe1',
}: {
  label: string;
  note?: string;
  slots: readonly InventorySheetSlot[];
  items: readonly InventoryDisplayItem[];
  areas: string;
  mobileAreas?: string;
  annotation?: string;
  uniqueNames?: ReadonlyMap<string, string | undefined>;
  weaponSkills?: readonly { name: string; sets: readonly (1 | 2)[] }[];
  children?: ReactNode;
  game?: InventoryGame;
}) {
  const slotKey = mobileAreas ? normalizeSlotName : (name: string) => name;
  const bySlot = new Map(items.map((item) => [slotKey(item.slot), item]));
  const original = (
    <div className={mobileAreas ? 'min-w-0' : 'overflow-x-auto md:overflow-visible'}>
      <div
        className={`${mobileAreas ? '' : 'min-w-[640px] '}rounded-lg border border-[#5b4a28] p-3 shadow-[0_18px_50px_rgba(0,0,0,0.45)]`}
        style={{
          backgroundImage:
            'radial-gradient(ellipse at 50% 0%, rgba(68, 84, 99, 0.35), transparent 58%), radial-gradient(ellipse at 8% 100%, rgba(44, 51, 61, 0.35), transparent 45%), linear-gradient(145deg, #11161e 0%, #0a0d13 45%, #0e131b 100%)',
        }}
      >
        <div className="mb-2 flex items-center justify-between border-b border-[#3a3529] pb-1.5">
          <span className="text-[10px] uppercase tracking-[0.28em] text-[#8d7a4c]">
            {label}
          </span>
          {note && (
            <span className="text-[9px] uppercase tracking-[0.16em] text-[#5b5548]">
              {note}
            </span>
          )}
        </div>

        <div
          className={mobileAreas
            ? 'grid grid-cols-3 gap-2 [grid-template-areas:var(--inventory-mobile-areas)] sm:grid-cols-7 sm:[grid-template-areas:var(--inventory-areas)] [&_svg]:max-w-full'
            : 'grid gap-2'}
          style={mobileAreas
            ? { '--inventory-areas': areas, '--inventory-mobile-areas': mobileAreas } as CSSProperties
            : { gridTemplateAreas: areas, gridTemplateColumns: 'repeat(7, minmax(0, 1fr))' }}
        >
          {slots.map((entry) => (
            <InventorySlotCell
              key={entry.slot}
              entry={entry}
              item={bySlot.get(slotKey(entry.slot))}
              uniqueName={uniqueNames?.get(entry.slot)}
              annotation={annotation}
              game={game}
            />
          ))}
        </div>

        {children}
      </div>
    </div>
  );
  if (!slots.some(entry => entry.slot === 'Weapon 1')) return original;

  const shared = (
    <section className="min-w-0 rounded border border-[#5b4a28] p-2" aria-label="Shared equipment">
      <h4 className="mb-2 text-xs uppercase tracking-widest text-gold-400">Shared equipment</h4>
      <div className="grid grid-cols-3 gap-2"
        style={{ gridTemplateAreas: '". helmet amulet" "ring1 body ring2" "gloves belt boots"' }}>
        {slots.filter(entry => entry.slot !== 'Weapon 1' && entry.slot !== 'Weapon 2').map(entry => (
          <InventorySlotCell key={entry.slot} entry={{ ...entry, compact: false }}
            item={bySlot.get(slotKey(entry.slot))} uniqueName={uniqueNames?.get(entry.slot)} annotation={annotation} game={game} />
        ))}
      </div>
    </section>
  );
  return <WeaponInventory game={game} shared={shared} bySlot={new Map(items.map(item => [normalizeSlotName(item.slot), item]))} uniqueNames={uniqueNames} annotation={annotation} label={label} note={note} weaponSkills={weaponSkills}>{children}</WeaponInventory>;

}

function FlaskCell({ flask, index }: { flask?: FlaskChoice; index: number }) {
  const cell = (
    <div
      tabIndex={flask ? 0 : undefined}
      aria-label={flask ? `${flask.name}, ${flask.slot} flask` : undefined}
      className="relative flex min-h-[6.4rem] flex-col justify-between rounded-[3px] border border-[#3a3529] bg-[#090c12]/80 p-1.5 shadow-[inset_0_0_18px_rgba(0,0,0,0.75)] outline-none focus-visible:ring-2 focus-visible:ring-gold-400/70"
    >
      {!flask && <SlotGlyph slot="Flask" />}
      {flask && (
        <>
          <ItemArtwork
            kind="flask"
            name={flask.name}
            fallbackKey={flaskArtFallbackKey('poe1', flask.name, flask.slot)}
            frames="composite"
            className="absolute inset-0 flex items-center justify-center p-1 opacity-30"
          />
          <ArtScrim />
        </>
      )}
      <span className="relative z-10 text-[9px] uppercase tracking-[0.16em] text-[#6f6754]">
        Flask {index + 1}
      </span>
      {flask ? (
        <>
          <span className="relative z-10 mt-1 block text-[11px] leading-tight text-[#8fb4ff]">
            {flask.name}
          </span>
          <span className="relative z-10 mt-0.5 block text-[9px] uppercase tracking-wide text-zinc-400">
            {flask.slot}
          </span>
        </>
      ) : (
        <span className="relative z-10 mt-1 block text-[10px] text-[#3e3a31]">Empty</span>
      )}
    </div>
  );
  if (!flask) return cell;

  return (
    <Tooltip
      asChild
      preferredSide="above"
      className="w-56"
      content={
        <div>
          <strong className="block text-[#8fb4ff]">{flask.name}</strong>
          <span className="block text-zinc-400">{flask.slot} flask</span>
          {flask.note && <span className="mt-1 block">{flask.note}</span>}
        </div>
      }
    >
      {cell}
    </Tooltip>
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
  uniques = [],
  checkpointBand,
  note = 'budget gear',
  showFlasks = true,
  slotLabels,
  weaponSkills,
  game = 'poe1',
}: {
  gear: GearItem[];
  flasks?: FlaskChoice[];
  uniques?: readonly UniqueRef[];
  checkpointBand?: string;
  note?: string;
  showFlasks?: boolean;
  slotLabels?: Partial<Record<string, string>>;
  weaponSkills?: readonly { name: string; sets: readonly (1 | 2)[] }[];
  game?: InventoryGame;
}) {
  const { bySlot, jewels } = splitGear(gear);
  const flaskSlots = Array.from({ length: FLASK_COUNT }, (_, index) => flasks[index]);
  const slots = INVENTORY_SLOTS.map((entry) => ({
    ...entry,
    label: slotLabels?.[entry.slot] ?? entry.label,
  }));

  return (
    <InventorySheet
      label="Inventory"
      note={note}
      slots={slots}
      items={gear}
      areas={INVENTORY_AREAS}
      uniqueNames={new Map([...bySlot].map(([slot, item]) => [
        slot, uniqueNameForItem(item, uniques, checkpointBand),
      ]))}
      weaponSkills={weaponSkills}
      game={game}
    >
      {showFlasks && (
        <div className="mx-auto mt-2 grid w-full max-w-[34rem] grid-cols-5 gap-2 border-t border-[#3a3529] pt-2">
          {flaskSlots.map((flask, index) => (
            <FlaskCell key={`flask-${index}`} flask={flask} index={index} />
          ))}
        </div>
      )}

      {jewels.length > 0 && (
        <div className="mt-3 border-t border-[#3a3529] pt-2">
          <p className="text-[10px] uppercase tracking-[0.2em] text-[#8d7a4c]">
            Jewels socketed
          </p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {jewels.map((jewel) => {
              const rarity = jewel.rarity ?? 'RARE';
              const jewelUnique = uniqueNameForItem(jewel, uniques, checkpointBand);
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
