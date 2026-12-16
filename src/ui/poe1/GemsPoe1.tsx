import type { Build, GearItem, GemAvailability, GemGroup } from '../../core/builds/types.ts';
import { socketLimit, splitGemLinks, type GemLinkGroup } from '../../core/builds/gems.ts';
import ItemArtwork from '../assets/ItemArtwork.tsx';
import { gemArtFallbackKey } from '../assets/item-art-fallback.ts';
import SlotGlyph from '../SlotGlyph.tsx';
import Tooltip from '../Tooltip.tsx';
import BuildGemTooltipFacts, { type GemTooltipRole } from './BuildGemTooltipFacts.tsx';

function wikiUrl(name: string): string {
  return `https://www.poewiki.net/wiki/${encodeURIComponent(name.replaceAll(' ', '_'))}`;
}

/** PoE gem colours: strength red, dexterity green, intelligence blue, universal white. */
const GEM_COLOURS: Record<string, string> = {
  r: '#ff8a8a',
  g: '#8fe08f',
  b: '#8fb4ff',
  w: '#e6e6e6',
};

/** Saturated socket rings; the gem name keeps the softer text colour. */
const SOCKET_COLOURS: Record<string, string> = {
  r: '#d96b62',
  g: '#7bc47f',
  b: '#6f9fdd',
  w: '#d8d8d8',
};

const RARITY_TEXT: Record<string, string> = {
  NORMAL: 'text-zinc-200',
  MAGIC: 'text-[#8888ff]',
  RARE: 'text-[#ffff77]',
  UNIQUE: 'text-[#af6025]',
};

const SOCKET_SIZE = 44;
const SOCKET_GAP = 24;

export function gemColour(colour: string | null | undefined): string {
  return GEM_COLOURS[colour ?? 'w'] ?? GEM_COLOURS.w;
}

function socketColour(colour: string | null | undefined): string {
  return SOCKET_COLOURS[colour ?? 'w'] ?? SOCKET_COLOURS.w;
}

/** A gem name that links to its wiki page and carries the gem's socket colour. */
export function GemLink({
  name,
  colour,
  strong = false,
}: {
  name: string;
  colour: string | null | undefined;
  strong?: boolean;
}) {
  return (
    <a
      href={wikiUrl(name)}
      target="_blank"
      rel="noreferrer noopener"
      className={strong ? 'font-semibold underline-offset-2 hover:underline' : 'underline-offset-2 hover:underline'}
      style={{ color: gemColour(colour) }}
    >
      {name}
    </a>
  );
}

/** One line saying how this class obtains the gem. */
export function gemSourceLabel(info: GemAvailability | undefined): string | null {
  if (!info) return null;
  const { kind, act, quest } = info.source;
  const actPart = act === null ? null : `Act ${act}`;
  if (kind === 'reward') return ['Quest reward', actPart, quest].filter(Boolean).join(' · ');
  if (kind === 'vendor') {
    return ['Vendor', actPart, quest ? `after ${quest}` : null].filter(Boolean).join(' · ');
  }
  if (kind === 'siosa') return 'Siosa · Act 3 Library, after A Fixture of Fate';
  if (kind === 'lilly') return 'Lilly Roth · Act 6, after Fallen from Grace';
  if (kind === 'divine-font') return 'Divine Font · end of any Labyrinth, or trade';
  return `Buy it at level ${info.requiredLevel}`;
}

/**
 * The game draws up to six sockets in two wide columns, snaking through the
 * item: 1-2 across, down to 3, back to 4, down to 5, across to 6.
 */
function socketPosition(index: number): { column: number; row: number } {
  const row = Math.floor(index / 2);
  return { column: row % 2 === 0 ? index % 2 : 1 - (index % 2), row };
}

function linkSizeLabel(link: GemLinkGroup): string {
  return link.gems.length > 1 ? `${link.gems.length}-link` : 'Solo';
}

function linkLabel(links: GemLinkGroup[]): string {
  if (links.length > 1) return `${links.length} links`;
  return links[0] ? linkSizeLabel(links[0]) : 'Solo';
}

function roleFor(
  link: GemLinkGroup,
  index: number,
  gemInfo: Build['gemInfo'],
): GemTooltipRole {
  const info = gemInfo?.[link.gems[index]!.name];
  if (index > 0) return info?.support ? 'support' : 'linked skill';
  if (info?.tags?.includes('trigger')) return 'trigger';
  if (info?.support) return 'support';
  return link.gems.length > 1 ? 'main skill' : 'solo skill';
}

function gearForSlot(slot: string, gear: GearItem[] | undefined): GearItem | undefined {
  return (
    gear?.find((item) => item.slot === slot) ??
    (slot === 'Shield' ? gear?.find((item) => item.slot === 'Weapon 2') : undefined)
  );
}

function GemTooltip({
  gem,
  role,
  gemInfo,
  showQuality,
}: {
  gem: GemLinkGroup['gems'][number];
  role: GemTooltipRole;
  gemInfo: Build['gemInfo'];
  showQuality: boolean;
}) {
  const info = gemInfo?.[gem.name];
  return (
    <>
      <strong className="block text-gold-200">{gem.name}</strong>
      <BuildGemTooltipFacts gem={gem} role={role} availability={info} />
      {info?.description && (
        <span className="mt-1 block leading-snug text-zinc-400">{info.description}</span>
      )}
      {info?.support && (
        <span className="mt-1 block text-[10px] uppercase tracking-wide text-zinc-400">
          Support gem
        </span>
      )}
      {info?.effect?.length ? (
        <span className="mt-2 block border-t border-ink-700 pt-1.5">
          <span className="block text-[9px] uppercase tracking-[0.14em] text-zinc-400">
            What it does
          </span>
          {info.effect.map((line) => (
            <span key={line} className="block text-zinc-300">
              {line}
            </span>
          ))}
        </span>
      ) : null}
      {info?.tags?.length ? (
        <span className="mt-1 block text-[10px] text-zinc-400">
          Tags: {info.tags.join(', ')}
        </span>
      ) : null}
      {showQuality && info && (
        <span className="mt-1 block text-zinc-400">
          {info.qualityWorth === 'none'
            ? '20% quality: no effect.'
            : info.qualityEffect
              ? `20% quality: ${info.qualityEffect}`
              : '20% quality: optional.'}
        </span>
      )}
      {showQuality && gem.level > 20 && (
        <span className="mt-1 block text-amber-300">
          Vaaled: level 21+ requires a Vaal Orb.
        </span>
      )}
      {gem.maxLevel && (
        <span className="mt-1 block text-amber-300">
          Do not level above {gem.maxLevel}.{gem.note ? ` ${gem.note}` : ''}
        </span>
      )}
      {/* The base line above already covers a level-only source. */}
      {gemSourceLabel(info) && info?.source.kind !== 'level' && (
        <span className="mt-1 block text-zinc-400">{gemSourceLabel(info)}</span>
      )}
    </>
  );
}

function Socket({
  gem,
  role,
  index,
  gemInfo,
  showQuality,
}: {
  gem: GemLinkGroup['gems'][number];
  role: GemTooltipRole;
  index: number;
  gemInfo: Build['gemInfo'];
  showQuality: boolean;
}) {
  const colour = socketColour(gemInfo?.[gem.name]?.color);
  const position = socketPosition(index);
  return (
    <Tooltip
      asChild
      preferredSide="above"
      className="w-64"
      content={<GemTooltip gem={gem} role={role} gemInfo={gemInfo} showQuality={showQuality} />}
    >
      <button
        type="button"
        aria-label={`${gem.name}, level ${gem.level}, socket ${index + 1}`}
        className="relative grid place-items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-300 focus-visible:ring-offset-2 focus-visible:ring-offset-ink-900"
        style={{
          gridColumn: position.column + 1,
          gridRow: position.row + 1,
          width: SOCKET_SIZE,
          height: SOCKET_SIZE,
          background:
            'radial-gradient(circle at 34% 28%, #2b333f 0%, #141920 60%, #0b0e13 100%)',
          boxShadow: `inset 0 0 0 2px ${colour}, inset 0 0 0 3px rgba(0,0,0,0.55), 0 0 0 1px rgba(0,0,0,0.6), 0 4px 10px rgba(0,0,0,0.45)`,
        }}
      >
        <ItemArtwork
          kind="gem"
          name={gem.name}
          fallbackKey={gemArtFallbackKey(Boolean(gemInfo?.[gem.name]?.support || role === 'support'))}
          compactLabel
          frames="composite"
          className="relative h-8 w-8"
        />
        <span className="absolute -bottom-1 -right-1 min-w-[17px] rounded-md border border-[#05070a] bg-ink-900 px-1 text-center text-[9px] font-semibold leading-[15px] text-gold-200">
          {gem.level}
        </span>
      </button>
    </Tooltip>
  );
}

function SocketGrid({
  links,
  gemInfo,
  showQuality,
}: {
  links: GemLinkGroup[];
  gemInfo: Build['gemInfo'];
  showQuality: boolean;
}) {
  const sockets = links.flatMap((link, linkIndex) =>
    link.gems.map((gem, index) => ({ gem, linkIndex, index, link })),
  );
  const rows = Math.ceil(sockets.length / 2);
  const width = SOCKET_SIZE * 2 + SOCKET_GAP;
  const height = rows * SOCKET_SIZE + Math.max(0, rows - 1) * SOCKET_GAP;

  const bars = sockets.slice(0, -1).map((socket, index) => {
    const next = sockets[index + 1];
    if (!next || next.linkIndex !== socket.linkIndex) return null;
    const from = socketPosition(index);
    const to = socketPosition(index + 1);
    if (from.row === to.row) {
      const left = Math.min(from.column, to.column) * (SOCKET_SIZE + SOCKET_GAP) + SOCKET_SIZE;
      return (
        <span
          key={`bar-${index}`}
          aria-hidden
          className="absolute rounded-sm"
          style={{
            left,
            top: from.row * (SOCKET_SIZE + SOCKET_GAP) + SOCKET_SIZE / 2 - 1,
            width: SOCKET_GAP,
            height: 2,
            background: 'linear-gradient(90deg, #6d552c 0%, #d9b26a 45%, #8d6f3c 100%)',
            boxShadow: '0 0 6px rgba(217, 178, 106, 0.35)',
          }}
        />
      );
    }
    const left = Math.min(from.column, to.column) * (SOCKET_SIZE + SOCKET_GAP) + SOCKET_SIZE / 2 - 1;
    return (
      <span
        key={`bar-${index}`}
        aria-hidden
        className="absolute rounded-sm"
        style={{
          left,
          top: Math.min(from.row, to.row) * (SOCKET_SIZE + SOCKET_GAP) + SOCKET_SIZE,
          width: 2,
          height: SOCKET_GAP,
          background: 'linear-gradient(180deg, #6d552c 0%, #d9b26a 45%, #8d6f3c 100%)',
          boxShadow: '0 0 6px rgba(217, 178, 106, 0.35)',
        }}
      />
    );
  });

  return (
    <div className="relative flex-none" style={{ width, height }}>
      <div
        className="grid"
        style={{ gridTemplateColumns: `${SOCKET_SIZE}px ${SOCKET_SIZE}px`, gap: SOCKET_GAP }}
      >
        {sockets.map((socket, index) => (
          <Socket
            key={`${socket.gem.name}-${index}`}
            gem={socket.gem}
            role={roleFor(socket.link, socket.index, gemInfo)}
            index={index}
            gemInfo={gemInfo}
            showQuality={showQuality}
          />
        ))}
      </div>
      {bars}
    </div>
  );
}

function GemPanel({
  group,
  base,
  mainSkill,
  gemInfo,
  showQuality,
}: {
  group: GemGroup;
  base: GearItem | undefined;
  mainSkill: string | undefined;
  gemInfo: Build['gemInfo'];
  showQuality: boolean;
}) {
  const links = splitGemLinks(group, gemInfo);
  const used = links.reduce((sum, link) => sum + link.gems.length, 0);
  const limit = Math.max(socketLimit(group.slot, base?.base), used);
  const isMain = links.some((link) => link.gems.some((gem) => gem.name === mainSkill));
  const hasLinkedPair = links.some((link) => link.gems.length > 1);

  return (
    <article
      className={`rounded-xl border bg-gradient-to-br from-ink-800/80 to-ink-950/95 p-3.5 shadow-[0_12px_26px_-18px_rgba(0,0,0,0.9)] ${
        isMain ? 'border-gold-400/30' : 'border-ink-700'
      }`}
    >
      <header className="flex items-center gap-2.5 border-b border-white/[0.06] pb-2.5">
        <SlotGlyph slot={group.slot === 'Shield' ? 'Weapon 2' : group.slot} inline />
        <div className="min-w-0">
          <h4 className="text-[13.5px] font-semibold tracking-[0.01em] text-white">
            {group.slot}
          </h4>
          <p className="mt-0.5 truncate text-[11px] text-zinc-500">
            {base ? (
              <span className={RARITY_TEXT[base.rarity ?? 'RARE'] ?? RARITY_TEXT.RARE!}>
                {base.base}
              </span>
            ) : (
              'No item snapshot'
            )}
          </p>
        </div>
        <div className="ml-auto flex flex-none items-center gap-2">
          <span
            className="inline-flex gap-[3px]"
            title={`${used} of up to ${limit} ${limit === 1 ? 'socket' : 'sockets'} used`}
            aria-hidden
          >
            {Array.from({ length: limit }, (_, index) => (
              <i
                key={index}
                className={`h-1.5 w-1.5 rounded-full ${
                  index < used
                    ? 'bg-gold-400 shadow-[0_0_5px_rgba(217,178,106,0.45)]'
                    : 'bg-ink-900 ring-1 ring-inset ring-zinc-600'
                }`}
              />
            ))}
          </span>
          <span className="rounded border border-gold-400/35 bg-gold-400/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.06em] text-gold-200">
            {linkLabel(links)}
          </span>
        </div>
      </header>

      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-start">
        <SocketGrid links={links} gemInfo={gemInfo} showQuality={showQuality} />
        <ol className="grid min-w-0 flex-1 gap-2">
          {links.map((link, linkIndex) => (
            <li
              key={`link-${linkIndex}`}
              className="rounded-md border border-white/[0.05] bg-ink-950/55 px-2.5 py-1.5"
            >
              <span className="flex items-baseline gap-1.5 text-[9px] uppercase tracking-[0.14em] text-zinc-400">
                <b className="font-semibold text-gold-300">
                  {links.length > 1 ? `Link ${linkIndex + 1}` : linkSizeLabel(link)}
                </b>
                {links.length > 1 && <span>{linkSizeLabel(link)}</span>}
              </span>
              {link.gems.map((gem, gemIndex) => {
                const info = gemInfo?.[gem.name];
                return (
                  <p
                    key={gem.name}
                    className="mt-0.5 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 text-xs leading-relaxed"
                  >
                    {gemIndex > 0 && (
                      <span aria-hidden className="text-zinc-500">
                        +
                      </span>
                    )}
                    <Tooltip
                      preferredSide="above"
                      className="w-64"
                      content={
                        <GemTooltip
                          gem={gem}
                          role={roleFor(link, gemIndex, gemInfo)}
                          gemInfo={gemInfo}
                          showQuality={showQuality}
                        />
                      }
                    >
                      <a
                        href={wikiUrl(gem.name)}
                        target="_blank"
                        rel="noreferrer noopener"
                        className={`${gemIndex === 0 ? 'font-semibold' : ''} underline-offset-2 hover:underline`}
                        style={{ color: gemColour(info?.color) }}
                      >
                        {gem.name}
                      </a>
                    </Tooltip>
                    <span className="text-[10px] tabular-nums text-zinc-500">
                      L{gem.level}
                    </span>
                    {showQuality && gem.quality ? (
                      <span className="text-[9px] text-emerald-300/80">{gem.quality}%</span>
                    ) : null}
                    {gem.maxLevel ? (
                      <span className="text-[9px] text-amber-300">max {gem.maxLevel}</span>
                    ) : null}
                  </p>
                );
              })}
            </li>
          ))}
        </ol>
      </div>

      <footer className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 border-t border-dashed border-white/[0.07] pt-2.5 text-[10px] text-zinc-500">
        {hasLinkedPair && (
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden className="h-0.5 w-3.5 rounded-full bg-gold-400" />
            Gold bar = one link
          </span>
        )}
        {links.length > 1 && (
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden className="h-0.5 w-3.5 rounded-full bg-ink-500" />
            No bar = separate link
          </span>
        )}
        <span>Up to {limit} {limit === 1 ? 'socket' : 'sockets'}</span>
      </footer>
    </article>
  );
}

/** PoE 1's gem panel: each worn item shows its socketed links and tooltip facts. */
export default function GemsPoe1({
  groups,
  level,
  showQuality,
  gemInfo,
  gear,
  mainSkill,
}: {
  groups: GemGroup[];
  level: number;
  showQuality: boolean;
  gemInfo: Build['gemInfo'];
  gear?: GearItem[];
  mainSkill?: string;
}) {
  return (
    <section aria-labelledby="gems">
      <h3
        id="gems"
        className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400"
      >
        Gems at level {level}
      </h3>
      <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">
        Each panel is one worn item. A gold bar joins gems in the same socket link; a
        gem with no bar works alone.
      </p>
      {!showQuality && (
        <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">
          Quality and Vaal corruption are not assumed at this step; they are
          endgame investments from red maps on.
        </p>
      )}
      <div className="mt-3 grid items-start gap-3 xl:grid-cols-2">
        {groups.map((group) => (
          <GemPanel
            key={group.slot}
            group={group}
            base={gearForSlot(group.slot, gear)}
            mainSkill={mainSkill}
            gemInfo={gemInfo}
            showQuality={showQuality}
          />
        ))}
      </div>
    </section>
  );
}
