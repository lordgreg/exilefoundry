import type { SkillGroup } from '../../core/builds/types.ts';
import {
  poe2GemColourHex,
  poe2GemColourName,
  poe2GemFact,
  type Poe2GemFact,
  type Poe2GemRole,
} from '../../core/data/poe2-gems.ts';
import Tooltip from '../Tooltip.tsx';
import Poe2GemArt from './Poe2GemArt.tsx';
import { useGemView } from './gem-view.ts';

interface GuideGem {
  name: string;
  maxLevel?: number;
  note?: string;
}

interface ResolvedLink {
  gem: GuideGem;
  fact?: Poe2GemFact;
}

function weaponSetLabel(group: SkillGroup): string | undefined {
  if (!group.weaponSets?.length) return undefined;
  return `Set ${group.weaponSets.map(set => set === 1 ? 'I' : 'II').join(' + ')}`;
}

function guideGem(gem: SkillGroup['gems'][number]): GuideGem {
  return typeof gem === 'string' ? { name: gem } : gem;
}

function resolvedGroup(group: SkillGroup): {
  main: ResolvedLink;
  links: ResolvedLink[];
} {
  const gems = group.gems.map(guideGem);
  const [main = { name: 'Unknown gem' }, ...links] = gems;
  return {
    main: { gem: main, fact: poe2GemFact(main.name, 'main') },
    links: links.map((gem) => ({
      gem,
      fact: poe2GemFact(gem.name, 'link'),
    })),
  };
}

function gemColour(fact: Poe2GemFact | undefined): string {
  return fact ? poe2GemColourHex(fact.colour) : '#e6e6e6';
}

function roleLabel(role: Poe2GemRole, fact: Poe2GemFact | undefined): string {
  if (role === 'main') return 'Main skill';
  return fact?.kind === 'support' ? 'Support gem' : 'Linked gem';
}

function attributeLine(fact: Poe2GemFact | undefined): string | null {
  if (!fact) return null;
  const weights = [
    fact.requirements.strength > 0 ? `${fact.requirements.strength}% Str` : null,
    fact.requirements.dexterity > 0 ? `${fact.requirements.dexterity}% Dex` : null,
    fact.requirements.intelligence > 0 ? `${fact.requirements.intelligence}% Int` : null,
  ].filter(Boolean);
  if (fact.attribute === 'None') return 'No single attribute';
  return weights.length > 0
    ? `${fact.attribute} (${weights.join(' · ')})`
    : fact.attribute;
}

function GemTooltip({
  link,
  role,
}: {
  link: ResolvedLink;
  role: Poe2GemRole;
}) {
  const { gem, fact } = link;
  return (
    <>
      <span className="flex items-center justify-between gap-2 text-[9px] uppercase tracking-[0.14em] text-zinc-500">
        <span className="text-gold-300">{roleLabel(role, fact)}</span>
        <span>
          {fact
            ? `${poe2GemColourName(fact.colour)} · ${fact.attribute}`
            : 'Colour unknown'}
        </span>
      </span>
      <strong className="mt-1 block text-base font-semibold" style={{ color: gemColour(fact) }}>
        {gem.name}
      </strong>
      {fact?.sourceName && (
        <span className="mt-0.5 block text-[10px] text-zinc-500">
          RePoE 0.5.5.10 source record: {fact.sourceName}
        </span>
      )}
      {fact && fact.tags.length > 0 && (
        <span className="mt-1 block text-[10px] uppercase tracking-[0.08em] text-zinc-500">
          {fact.tags.join(' · ')}
        </span>
      )}
      <span className="mt-2 block border-t border-ink-700 pt-1.5 text-[11px] text-zinc-300">
        <span className="block text-[9px] uppercase tracking-[0.14em] text-zinc-500">
          Pinned metadata
        </span>
        {fact ? (
          <>
            <span className="block">Type: {fact.gemType}</span>
            {fact.tier !== undefined && <span className="block">Tier {fact.tier}</span>}
            {fact.category && <span className="block">Category: {fact.category}</span>}
            {fact.kind === 'skill' && fact.maxLevel !== undefined && (
              <span className="block">Maximum gem level {fact.maxLevel}</span>
            )}
            <span className="block">Attribute: {attributeLine(fact)}</span>
          </>
        ) : (
          <span className="block">
            No pinned metadata for this gem; neutral styling is used.
          </span>
        )}
      </span>
      {gem.maxLevel && (
        <span className="mt-1 block text-amber-300">
          Do not level above {gem.maxLevel}.{gem.note ? ` ${gem.note}` : ''}
        </span>
      )}
      {!gem.maxLevel && gem.note && (
        <span className="mt-1 block text-zinc-400">{gem.note}</span>
      )}
      <span className="mt-1 block text-[10px] text-zinc-500">
        RePoE 0.5.5.10 metadata; no measured quality or links.
      </span>
    </>
  );
}

function GemTrigger({
  link,
  role,
  size,
  showArt = true,
  showName = true,
  className = '',
}: {
  link: ResolvedLink;
  role: Poe2GemRole;
  size: number;
  showArt?: boolean;
  showName?: boolean;
  className?: string;
}) {
  const { gem, fact } = link;
  const kind = role === 'main' ? 'skill' : 'support';
  const colour = fact?.colour ?? 'white';
  const description = fact
    ? `${roleLabel(role, fact)}, ${poe2GemColourName(fact.colour)} ${fact.attribute}`
    : `${roleLabel(role, fact)}, metadata unavailable`;
  return (
    <Tooltip
      asChild
      preferredSide="above"
      className="w-72 p-2.5"
      content={<GemTooltip link={link} role={role} />}
    >
      <button
        type="button"
        aria-label={`${gem.name} — ${description}`}
        className={`inline-flex items-center gap-1.5 rounded-md border border-transparent text-left outline-none transition-colors hover:border-ink-600 hover:bg-white/[0.03] focus-visible:ring-2 focus-visible:ring-gold-400/70 ${className}`}
      >
        {showArt && (
          <Poe2GemArt
            fact={fact}
            name={gem.name}
            kind={kind}
            colour={colour}
            size={size}
          />
        )}
        {showName && (
          <span className="font-semibold" style={{ color: gemColour(fact) }}>
            {gem.name}
          </span>
        )}
        {gem.maxLevel && (
          <span className="text-[9px] uppercase tracking-[0.08em] text-amber-300">
            max {gem.maxLevel}
          </span>
        )}
      </button>
    </Tooltip>
  );
}

function EmptySocket() {
  return (
    <span
      role="img"
      aria-label="Empty support socket"
      title="Empty support socket"
      className="inline-grid size-6 shrink-0 place-items-center rounded-full border border-ink-600 bg-ink-950 shadow-[inset_0_2px_5px_rgba(0,0,0,0.75)]"
    >
      <span className="size-2.5 rounded-full border border-white/5" />
    </span>
  );
}

function LinkRail({ links }: { links: ResolvedLink[] }) {
  const empty = Math.max(0, 5 - links.length);
  return (
    <div
      className="mt-2 flex flex-wrap items-center gap-1.5"
      title="A link is one main gem plus up to five socketed gems"
    >
      <span className="mr-0.5 text-[8px] uppercase tracking-[0.14em] text-zinc-600">
        Linked gems
      </span>
      {links.length === 0 && (
        <span className="text-[11px] italic text-zinc-600">None socketed</span>
      )}
      {links.map((link, index) => (
        <GemTrigger
          key={`${link.gem.name}-${index}`}
          link={link}
          role="link"
          size={22}
          className="rounded-full border-ink-600 bg-ink-900/70 px-1.5 py-0.5 text-[11px]"
        />
      ))}
      {Array.from({ length: empty }, (_, index) => (
        <EmptySocket key={`empty-${index}`} />
      ))}
      <span className="ml-1 text-[9px] uppercase tracking-[0.08em] text-zinc-600">
        {links.length}/5 sockets
      </span>
    </div>
  );
}

function BoardView({
  groups,
  level,
}: {
  groups: SkillGroup[];
  level: number;
}) {
  return (
    <ol className="mt-3 divide-y divide-ink-700">
      {groups.map((group, groupIndex) => {
        const { main, links } = resolvedGroup(group);
        const meta = [
          main.fact?.gemType,
          main.fact?.tier !== undefined ? `Tier ${main.fact.tier}` : null,
          main.fact?.attribute !== 'None' ? main.fact?.attribute : null,
        ].filter(Boolean).join(' · ');
        return (
          <li
            key={`${group.slot}-${groupIndex}`}
            className="relative py-4 pl-3"
          >
            <span
              className="absolute inset-y-4 left-0 w-0.5 rounded"
              style={{ backgroundColor: gemColour(main.fact) }}
              aria-hidden="true"
            />
            <div className="flex items-start gap-3">
              <GemTrigger
                link={main}
                role="main"
                size={52}
                showName={false}
                className="mt-0.5 rounded-full p-0.5"
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <span className="rounded border border-ink-600 bg-ink-800/40 px-1.5 py-0.5 text-[8px] uppercase tracking-[0.14em] text-zinc-400">
                    {group.slot}
                  </span>
                  {weaponSetLabel(group) && <span className="rounded border border-[#5b4a28] px-1.5 py-0.5 text-[10px] text-gold-400">{weaponSetLabel(group)}</span>}
                  <h4 className="text-base font-semibold leading-tight">
                    <GemTrigger
                      link={main}
                      role="main"
                      size={0}
                      showArt={false}
                      className="inline p-0 text-base leading-tight"
                    />
                  </h4>
                  <span className="text-[9px] uppercase tracking-[0.08em] text-zinc-500">
                    {meta}
                  </span>
                  <span className="ml-auto mr-0.5 rounded border border-gold-400/30 px-1.5 py-0.5 text-[9px] uppercase tracking-[0.08em] text-gold-300">
                    Step Lv {level}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-zinc-500">
                  {main.fact && main.fact.tags.length > 0
                    ? main.fact.tags.join(' · ')
                    : 'Pinned metadata unavailable for this gem.'}
                </p>
                <LinkRail links={links} />
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function TableView({ groups }: { groups: SkillGroup[] }) {
  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full text-left text-sm text-zinc-300">
        <thead>
          <tr className="text-[10px] uppercase tracking-[0.14em] text-zinc-500">
            <th className="py-1 pr-4 font-normal">Link</th>
            <th className="py-1 font-normal">Gems, main first</th>
            <th className="py-1 pl-3 font-normal">Slots</th>
          </tr>
        </thead>
        <tbody>
          {groups.map((group, groupIndex) => {
            const { main, links } = resolvedGroup(group);
            return (
              <tr
                key={`${group.slot}-${groupIndex}`}
                className="border-t border-ink-700 align-top"
              >
                <td className="whitespace-nowrap py-2 pr-4 text-[11px] text-zinc-400">
                  {group.slot}
                  {weaponSetLabel(group) && <span className="block text-gold-400">{weaponSetLabel(group)}</span>}
                </td>
                <td className="py-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <GemTrigger
                      link={main}
                      role="main"
                      size={24}
                      className="rounded-full border-ink-600 bg-ink-900/70 px-1.5 py-0.5 text-[11px] font-semibold"
                    />
                    {links.map((link, index) => (
                      <GemTrigger
                        key={`${link.gem.name}-${index}`}
                        link={link}
                        role="link"
                        size={22}
                        className="rounded-full border-ink-600 bg-ink-900/70 px-1.5 py-0.5 text-[11px]"
                      />
                    ))}
                    {links.length === 0 && (
                      <span className="text-[11px] italic text-zinc-600">
                        No linked gems
                      </span>
                    )}
                  </div>
                </td>
                <td className="whitespace-nowrap py-2 pl-3 text-[11px] text-zinc-500">
                  {links.length}/5
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function ViewIcon({ table }: { table: boolean }) {
  return table ? (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="size-3.5" focusable="false">
      <path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="2.5" cy="4.5" r="1" fill="currentColor" />
      <circle cx="2.5" cy="8" r="1" fill="currentColor" />
      <circle cx="2.5" cy="11.5" r="1" fill="currentColor" />
    </svg>
  ) : (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="size-3.5" focusable="false">
      <rect x="2" y="3" width="12" height="10" rx="1.2" fill="none" stroke="currentColor" strokeWidth="1.3" />
      <path d="M2 6.4h12M2 9.6h12M5.8 3v10M10.2 3v10" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
    </svg>
  );
}

/** PoE 2's authored gem links, with the socket-board and compact table views. */
export default function GemsPoe2({
  groups,
  level,
}: {
  groups: SkillGroup[];
  level: number;
}) {
  const [view, setView] = useGemView();
  const visibleGroups = groups.filter((group) => group.gems.length > 0);
  if (visibleGroups.length === 0) return null;
  const supportCount = visibleGroups.reduce(
    (total, group) => total + Math.max(0, group.gems.length - 1),
    0,
  );
  return (
    <section aria-labelledby="gems">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3
            id="gems"
            className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400"
          >
            Gems at this step
          </h3>
          <p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-zinc-500">
            One main gem and up to five linked sockets. Hover or tap a gem for its
            pinned RePoE 0.5.5.10 metadata. The guide does not claim measured
            quality or links.
          </p>
          <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[9px] uppercase tracking-[0.12em] text-zinc-600">
            <span>{visibleGroups.length} links</span>
            <span>{supportCount} linked gems</span>
            <span>Max 5 sockets</span>
          </p>
        </div>
        <button
          type="button"
          aria-pressed={view === 'table'}
          aria-label={view === 'table' ? 'Switch to board view' : 'Switch to table view'}
          onClick={() => setView(view === 'table' ? 'board' : 'table')}
          className="inline-flex items-center gap-1.5 rounded-lg border border-ink-600 bg-ink-800/60 px-2.5 py-1.5 text-[10px] uppercase tracking-[0.12em] text-zinc-400 outline-none transition-colors hover:border-gold-400 hover:text-gold-200 focus-visible:ring-2 focus-visible:ring-gold-400/70"
        >
          <ViewIcon table={view === 'table'} />
          {view === 'table' ? 'Board view' : 'Table view'}
        </button>
      </div>
      {view === 'table' ? (
        <TableView groups={visibleGroups} />
      ) : (
        <BoardView groups={visibleGroups} level={level} />
      )}
    </section>
  );
}
