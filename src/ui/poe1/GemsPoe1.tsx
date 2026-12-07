import type { Build, GemAvailability, GemGroup } from '../../core/builds/types.ts';
import Poe1ItemIcon from '../assets/Poe1ItemIcon.tsx';
import Tooltip from '../Tooltip.tsx';
import BuildGemTooltipFacts from './BuildGemTooltipFacts.tsx';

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

export function gemColour(colour: string | null | undefined): string {
  return GEM_COLOURS[colour ?? 'w'] ?? GEM_COLOURS.w;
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

/** PoE 1's measured gem table: socket colour, tooltip facts and quality advice. */
export default function GemsPoe1({
  groups,
  level,
  showQuality,
  gemInfo,
}: {
  groups: GemGroup[];
  level: number;
  showQuality: boolean;
  gemInfo: Build['gemInfo'];
}) {
  return (
    <section aria-labelledby="gems">
      <h3
        id="gems"
        className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400"
      >
        Gems at level {level}
      </h3>
      {!showQuality && (
        <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">
          Quality and Vaal corruption are not assumed at this step; they are
          endgame investments from red maps on.
        </p>
      )}
      <div className="mt-3">
        <table className="w-full text-left text-sm text-zinc-300">
          <thead>
            <tr className="text-[11px] uppercase tracking-[0.16em] text-zinc-400">
              <th className="py-1 pr-4 font-normal">Gear slot</th>
              <th className="py-1 font-normal">Gems, main first</th>
            </tr>
          </thead>
          <tbody>
            {groups.map((group) => (
              <tr key={group.slot} className="border-t border-ink-700 align-top">
                <td className="py-2 pr-4 whitespace-nowrap text-zinc-400">{group.slot}</td>
                <td className="py-2">
                  {group.gems.map((gem, index) => (
                    <span key={gem.name}>
                      {index > 0 && <span className="text-zinc-400"> · </span>}
                      <Tooltip
                        preferredSide="above"
                        className="w-64"
                        content={
                          <>
                            <strong className="block text-gold-200">{gem.name}</strong>
                            <BuildGemTooltipFacts
                              gem={gem}
                              role={index === 0 ? 'main skill' : 'support'}
                              availability={gemInfo?.[gem.name]}
                            />
                            {gemInfo?.[gem.name]?.description && (
                              <span className="mt-1 block leading-snug text-zinc-400">
                                {gemInfo[gem.name].description}
                              </span>
                            )}
                            {gemInfo?.[gem.name]?.support && (
                              <span className="mt-1 block text-[10px] uppercase tracking-wide text-zinc-400">
                                Support gem
                              </span>
                            )}
                            {gemInfo?.[gem.name]?.effect?.length ? (
                              <span className="mt-2 block border-t border-ink-700 pt-1.5">
                                <span className="block text-[9px] uppercase tracking-[0.14em] text-zinc-400">
                                  What it does
                                </span>
                                {gemInfo[gem.name].effect?.map((line) => (
                                  <span key={line} className="block text-zinc-300">
                                    {line}
                                  </span>
                                ))}
                              </span>
                            ) : null}
                            {gemInfo?.[gem.name]?.tags?.length ? (
                              <span className="mt-1 block text-[10px] text-zinc-400">
                                Tags: {gemInfo[gem.name].tags?.join(', ')}
                              </span>
                            ) : null}
                            {showQuality && gemInfo?.[gem.name] && (
                              <span className="mt-1 block text-zinc-400">
                                {gemInfo?.[gem.name]?.qualityWorth === 'none'
                                  ? '20% quality: no effect.'
                                  : gemInfo?.[gem.name]?.qualityEffect
                                    ? `20% quality: ${gemInfo[gem.name].qualityEffect}`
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
                                Do not level above {gem.maxLevel}.
                                {gem.note ? ` ${gem.note}` : ''}
                              </span>
                            )}
                            {/* The base line above already covers a level-only source. */}
                            {gemSourceLabel(gemInfo?.[gem.name]) &&
                              gemInfo?.[gem.name]?.source.kind !== 'level' && (
                                <span className="mt-1 block text-zinc-400">
                                  {gemSourceLabel(gemInfo?.[gem.name])}
                                </span>
                              )}
                            <span className="mt-1 block text-zinc-400">
                              click for the wiki page
                            </span>
                          </>
                        }
                      >
                        <a
                          href={wikiUrl(gem.name)}
                          target="_blank"
                          rel="noreferrer noopener"
                          className={
                            index === 0
                              ? 'font-semibold underline-offset-2 hover:underline'
                              : 'underline-offset-2 hover:underline'
                          }
                          style={{ color: gemColour(gemInfo?.[gem.name]?.color) }}
                        >
                          <Poe1ItemIcon
                            kind="gem"
                            name={gem.name}
                            width={40}
                            height={14}
                            fit="contain"
                            decorative
                            className="mr-1 align-middle"
                          />
                          {gem.name}
                          <span className="ml-1 text-[10px] text-zinc-400">{gem.level}</span>
                          {showQuality && gem.level > 20 && (
                            <span className="ml-1 rounded bg-amber-500/20 px-1 text-[9px] uppercase tracking-wide text-amber-300">
                              Vaaled
                            </span>
                          )}
                          {gem.maxLevel && (
                            <span className="ml-1 text-[9px] text-amber-300">
                              max {gem.maxLevel}
                            </span>
                          )}
                          {showQuality &&
                            gemInfo?.[gem.name]?.qualityWorth === 'recommended' && (
                              <span className="ml-1 rounded bg-emerald-500/20 px-1 text-[9px] uppercase tracking-wide text-emerald-300">
                                20q
                              </span>
                            )}
                          {showQuality &&
                            gemInfo?.[gem.name]?.qualityWorth === 'optional' && (
                              <span className="ml-1 rounded bg-ink-700 px-1 text-[9px] uppercase tracking-wide text-zinc-400">
                                20q?
                              </span>
                            )}
                          {showQuality &&
                            gemInfo?.[gem.name]?.qualityWorth === 'none' && (
                              <span className="ml-1 rounded bg-zinc-700/40 px-1 text-[9px] uppercase tracking-wide text-zinc-400">
                                no 20q
                              </span>
                            )}
                        </a>
                      </Tooltip>
                    </span>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
