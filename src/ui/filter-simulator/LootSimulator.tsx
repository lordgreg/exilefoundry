import { useEffect, useMemo, useState } from 'react';
import { parseItemText } from '../../core/demo/parse-item.ts';
import { baseTypes } from '../../core/data/base-types.ts';
import type { Rule } from '../../core/filter/types.ts';
import {
  evaluateRules,
  type PreviewItem,
} from '../../core/preview/match.ts';
import { SAMPLE_ITEMS } from '../../core/preview/samples.ts';
import {
  playAlertFeedback,
  stopAlertVoice,
} from './alert-sound.ts';
import { lootLabelStyle, LOOT_LABEL_CLASS, RARITY_COLOR } from './loot-label.ts';
import SoundLegend from './SoundLegend.tsx';
import SiteHeader from '../SiteHeader.tsx';
import SiteFooter from '../SiteFooter.tsx';
import SkipLink from '../SkipLink.tsx';
import { PageHeading } from '../PageHeading.tsx';
import { LEGACY_STORAGE_PREFIX, SITE_NAME, STORAGE_PREFIX } from '../../core/site.ts';
import { readMigratedItem, writeItem } from '../legacy-storage.ts';
import type { ReactNode } from 'react';
import type { GameId } from '../../core/games/types.ts';

const SOUND_KEY = 'demo-sound.v1';
const VOICE_KEY = 'demo-voice.v1';
const VOLUME_KEY = 'demo-volume.v1';

function readDemoVolume(): number {
  const raw = readMigratedItem(
    `${STORAGE_PREFIX}${VOLUME_KEY}`,
    [`${LEGACY_STORAGE_PREFIX}${VOLUME_KEY}`],
  );
  if (raw === null) return 100;
  const volume = Number(raw);
  return Number.isFinite(volume) ? Math.min(100, Math.max(0, volume)) : 100;
}

export function readDemoToggle(suffix: string): boolean {
  const raw = readMigratedItem(
    `${STORAGE_PREFIX}${suffix}`,
    [`${LEGACY_STORAGE_PREFIX}${suffix}`],
  );
  return raw !== 'off';
}

export function writeDemoToggle(suffix: string, value: boolean): void {
  writeItem(`${STORAGE_PREFIX}${suffix}`, value ? 'on' : 'off');
}

function cx(...parts: (string | false | undefined)[]): string {
  return parts.filter(Boolean).join(' ');
}

export function shouldPlayMatchedAlert(
  result: ReturnType<typeof evaluateRules>,
): boolean {
  return result.shown && result.rule?.action === 'Show';
}

function hash(value: string, seed: number): number {
  let result = 2166136261 ^ seed;
  for (let index = 0; index < value.length; index += 1) {
    result ^= value.charCodeAt(index);
    result = Math.imul(result, 16777619);
  }
  return Math.abs(result);
}

function layoutPositions(
  ids: readonly string[],
  seed: number,
): { x: number; y: number }[] {
  const placed: { x: number; y: number }[] = [];

  for (const id of ids) {
    let best = { x: 50, y: 50 };
    let bestScore = -1;
    for (let attempt = 0; attempt < 40; attempt += 1) {
      const x = 10 + (hash(id, seed + attempt * 17) % 80);
      const y = 8 + (hash(id, seed + attempt * 29 + 7) % 84);
      const score =
        placed.length === 0
          ? 999
          : Math.min(
              ...placed.map((point) =>
                Math.hypot((x - point.x) * 1.4, y - point.y),
              ),
            );
      if (score > bestScore) {
        best = { x, y };
        bestScore = score;
      }
      if (score >= 16) break;
    }
    placed.push(best);
  }

  return placed;
}

function pickRandomIds(pool: readonly PreviewItem[], count: number): string[] {
  const copy = [...pool];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[swap]] = [copy[swap]!, copy[index]!];
  }
  return copy.slice(0, Math.min(count, copy.length)).map((item) => item.id);
}

export default function LootSimulator({
  rules,
  label,
  fileName,
  builderHash,
  game = 'poe1',
  sampleItems,
  evaluate,
  parseText,
  legend,
  ruleDescription,
}: {
  rules?: readonly Rule[];
  label: string;
  fileName: string;
  builderHash: string;
  game?: GameId;
  sampleItems?: readonly PreviewItem[];
  evaluate?: (item: PreviewItem) => ReturnType<typeof evaluateRules>;
  parseText?: (text: string) => { items: PreviewItem[]; message?: string };
  legend?: ReactNode;
  ruleDescription?: (index: number) => string | null;
}) {
  const [pasted, setPasted] = useState<PreviewItem[]>([]);
  const [text, setText] = useState('');
  const [showHidden, setShowHidden] = useState(true);
  const [soundOn, setSoundOn] = useState(() => readDemoToggle(SOUND_KEY));

  const [voiceOn, setVoiceOn] = useState(() => readDemoToggle(VOICE_KEY));
  const [volume, setVolume] = useState(readDemoVolume);

  const toggleSound = (value: boolean) => {
    setSoundOn(value);
    if (!value) stopAlertVoice();
    writeDemoToggle(SOUND_KEY, value);
  };

  const toggleVoice = (value: boolean) => {
    setVoiceOn(value);
    if (!value) stopAlertVoice();
    writeDemoToggle(VOICE_KEY, value);
  };
  const [message, setMessage] = useState<string | null>(null);
  const [seed, setSeed] = useState(1);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [pinnedId, setPinnedId] = useState<string | null>(null);
  const [addedIds, setAddedIds] = useState<string[]>([]);
  const activeSamples = sampleItems ?? SAMPLE_ITEMS;
  const [dropIds, setDropIds] = useState<string[]>(() =>
    pickRandomIds(activeSamples, 14),
  );

  const pool = useMemo(() => [...activeSamples, ...pasted], [activeSamples, pasted]);

  const rows = useMemo(
    () =>
      dropIds
        .map((id) => pool.find((item) => item.id === id))
        .filter((item): item is PreviewItem => Boolean(item))
        .map((item) => ({
          item,
          result: evaluate ? evaluate(item) : evaluateRules(rules ?? [], item),
        })),
    [dropIds, evaluate, pool, rules],
  );

  const shown = rows.filter((row) => row.result.shown).length;
  const hidden = rows.length - shown;
  const visible = showHidden ? rows : rows.filter((row) => row.result.shown);
  const positions = layoutPositions(
    visible.map((row) => row.item.id),
    seed,
  );

  const randomize = () => {
    setDropIds(pickRandomIds(pool, 14));
    setSeed((value) => value + 1);
    setAddedIds([]);
    setPinnedId(null);
    setHoveredId(null);
  };
  const selected = rows.find((row) => row.item.id === (hoveredId ?? pinnedId));
  const selectedIndex = selected
    ? visible.findIndex((row) => row.item.id === selected.item.id)
    : -1;
  const background = `${import.meta.env.BASE_URL}demo-ground.png`;

  const addItems = (items: PreviewItem[]) => {
    if (items.length === 0) return;
    const added = items.map((item, index) => ({
      ...item,
      id: `paste-${pasted.length + index}`,
    }));
    setPasted((previous) => [...previous, ...added]);
    setDropIds((previous) => [...previous, ...added.map((item) => item.id)]);
    setAddedIds(added.map((item) => item.id));
    setSeed((value) => value + 1);
    setText('');
    setMessage(`Added ${items.length} item(s) to the overlay.`);
  };

  const parse = () => {
    const parsed = parseText?.(text);
    const items = parsed?.items ?? parseItemText(text);
    if (items.length === 0) {
      setMessage(
        parsed?.message ?? 'No item blocks found. Paste the full item text, starting at "Item Class:".',
      );
      return;
    }
    addItems(items);
  };

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const pastedText = event.clipboardData?.getData('text') ?? '';
      if (!/Item Class:/i.test(pastedText)) return;
      const parsed = parseText?.(pastedText);
      const items = parsed?.items ?? parseItemText(pastedText);
      if (items.length === 0) return;
      event.preventDefault();
      addItems(items);
    };
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
    // addItems closes over the current pasted count.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pasted.length, parseText]);

  return (
    <div className="min-h-dvh">
      <SkipLink />
      <SiteHeader active="demo" game={game} />
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto flex max-w-6xl flex-col px-4 py-6 sm:px-8 sm:py-10"
      >
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <PageHeading
            eyebrow="Loot simulator"
            title="What the filter does"
            description={
              <>
                Simulating <span className="text-zinc-200">{label}</span>. Drops are
                scattered like in-game labels; paste one from the game to see it
                here. Audio previews and voice labels are {SITE_NAME}&apos;s own.
              </>
            }
          />
          <p className="mt-2 max-w-xl text-[11px] text-zinc-400">
            Editing{' '}
            <code className="break-words rounded bg-ink-900/70 px-1.5 py-0.5 text-zinc-400">
              {fileName}
            </code>
          </p>
        </div>
      </header>

      <section className="mt-6 grid gap-3 rounded-xl border border-ink-700 bg-ink-800/40 p-3 lg:grid-cols-[minmax(0,1fr)_auto]">
        <div>
          <textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder={game === 'poe2'
              ? `Item Class: Waystones\nRarity: Normal\nWaystone (Tier 1)\n--------\nWaystone Tier: 1`
              : `Item Class: Gloves\nRarity: Normal\nSuperior Rawhide Gloves\n--------\nItem Level: 14`}
            className="h-24 w-full rounded-lg border border-ink-600 bg-ink-950 p-3 font-mono text-xs text-zinc-300 outline-none focus:border-gold-400"
          />
        </div>
        <div className="flex flex-wrap items-start gap-2">
          <button
            type="button"
            onClick={parse}
            className="rounded-lg bg-gold-400 px-4 py-2 text-sm font-semibold text-ink-950 hover:bg-gold-300"
          >
            Add items
          </button>
          <button
            type="button"
            onClick={randomize}
            className="rounded-lg border border-ink-600 px-4 py-2 text-sm text-zinc-300 hover:border-ink-500"
          >
            Randomize
          </button>
          <label
            className="flex items-center gap-2 rounded-lg border border-ink-600 px-3 py-2 text-xs text-zinc-400"
            title={`Play the ${SITE_NAME} preview cue, not the in-game sound`}
          >
            <input
              type="checkbox"
              className="size-4 accent-gold-400"
              checked={soundOn}
              onChange={(event) => toggleSound(event.target.checked)}
            />
            sound
          </label>
          <label
            className="flex items-center gap-2 rounded-lg border border-ink-600 px-3 py-2 text-xs text-zinc-400"
            title="Speak the alert label after the cue"
          >
            <input
              type="checkbox"
              className="size-4 accent-gold-400"
              checked={voiceOn}
              onChange={(event) => toggleVoice(event.target.checked)}
            />
            voice
          </label>
          <label className="flex items-center gap-2 rounded-lg border border-ink-600 px-3 py-2 text-xs text-zinc-400">
            volume
            <input
              type="range"
              min="0"
              max="100"
              value={volume}
              onChange={(event) => {
                const next = Number(event.target.value);
                setVolume(next);
                writeItem(`${STORAGE_PREFIX}${VOLUME_KEY}`, String(next));
              }}
              aria-label="Preview volume"
              className="w-20 accent-gold-400"
            />
            <span className="w-8 text-right">{volume}%</span>
          </label>
          <label className="flex items-center gap-2 rounded-lg border border-ink-600 px-3 py-2 text-xs text-zinc-400">
            <input
              type="checkbox"
              className="size-4 accent-gold-400"
              checked={showHidden}
              onChange={(event) => setShowHidden(event.target.checked)}
            />
            {game === 'poe2' ? 'show non-matches' : 'show hidden'}
          </label>
        </div>
        {message && (
          <p className="text-xs text-zinc-400 lg:col-span-2">{message}</p>
        )}
      </section>

      <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2 text-xs">
        <p className="text-zinc-400">
          {rows.length} of {pool.length} pooled drops:{' '}
          <span className="text-emerald-300">
            {game === 'poe2' ? `${shown} candidate matches` : `${shown} shown`}
          </span>,{' '}
          <span className="text-zinc-400">
            {game === 'poe2' ? `${hidden} without a candidate match` : `${hidden} hidden`}
          </span>
        </p>
        <p className="text-zinc-400">
          Click a shown label to preview its matched cue; click any label to inspect its rule.
        </p>
      </div>

      <section
        className="relative mt-3 h-[68vh] min-h-[480px] max-h-[820px] overflow-hidden rounded-xl border border-ink-700 bg-ink-950 bg-cover bg-center shadow-2xl"
        style={{ backgroundImage: `url(${background})` }}
        onClick={(event) => {
          if (event.target === event.currentTarget) setPinnedId(null);
        }}
      >
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-black/30" />
        {visible.map(({ item, result }, index) => {
          const style = result.shown ? result.rule?.style : undefined;
          const hiddenByRule = !result.shown && result.rule?.action === 'Hide';
          const outcome = game === 'poe2'
            ? result.shown
              ? 'candidate match'
              : hiddenByRule
                ? 'hidden by Hide rule'
                : 'no candidate match'
            : result.shown
              ? 'shown'
              : 'hidden';
          const { x, y } = positions[index] ?? { x: 50, y: 50 };
          const labelStyle = {
            left: `clamp(10rem, ${x}%, calc(100% - 10rem))`,
            top: `clamp(2rem, ${y}%, calc(100% - 2rem))`,
            zIndex: 10 + index,
            ...lootLabelStyle(style, item.rarity, result.shown),
          };
          return (
            <button
              key={item.id}
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                if (
                  soundOn &&
                  volume > 0 &&
                  shouldPlayMatchedAlert(result)
                ) {
                  playAlertFeedback(
                    result.rule?.style?.alertSound,
                    (result.rule?.style?.alertVolume ?? 100) * (volume / 100),
                    voiceOn,
                  );
                }
                setPinnedId((previous) =>
                  previous === item.id ? null : item.id,
                );
              }}
              onMouseEnter={() => setHoveredId(item.id)}
              onMouseLeave={() => setHoveredId(null)}
              onFocus={() => setHoveredId(item.id)}
              onBlur={() => setHoveredId(null)}
              style={labelStyle}
              title={`${item.name} - ${outcome}: ${result.reason} - click for the preview cue`}
              className={cx(
                'demo-label absolute -translate-x-1/2 -translate-y-1/2',
                LOOT_LABEL_CLASS,
                result.shown ? 'opacity-100' : 'border-dashed opacity-35 grayscale',
                addedIds.includes(item.id) && 'ring-2 ring-gold-400',
              )}
            >
              {item.name}
              {addedIds.includes(item.id) && (
                <span className="ml-2 rounded bg-gold-400/20 px-1 text-[9px] uppercase tracking-wide text-gold-300">
                  new
                </span>
              )}
              {!result.shown && (
                <span className="ml-2 text-[9px] uppercase tracking-wide opacity-70">
                  {game === 'poe2'
                    ? hiddenByRule
                      ? 'hidden'
                      : 'no match'
                    : 'hidden'}
                </span>
              )}
            </button>
          );
        })}
        {visible.length === 0 && (
          <p className="absolute inset-0 flex items-center justify-center text-sm text-zinc-400">
            Nothing is visible with these settings.
          </p>
        )}

        {selected && selectedIndex >= 0 && (() => {
          const { x, y } = positions[selectedIndex] ?? { x: 50, y: 50 };
          const base = game === 'poe1'
            ? baseTypes.find((entry) => entry.name === selected.item.baseType)
            : undefined;
          const requirements = base?.requirements ?? {};
          const requirementLabels = [
            requirements.str ? `${requirements.str} Str` : null,
            requirements.dex ? `${requirements.dex} Dex` : null,
            requirements.int ? `${requirements.int} Int` : null,
          ].filter(Boolean);
          const above = y > 45;
          return (
            <div
              className={cx(
                'absolute z-50 w-72 max-w-[85vw] rounded-lg border-2 bg-[#0b0b10]/95 text-xs shadow-2xl',
                // Pinned tooltips are interactive so their links can be clicked.
                pinnedId === selected.item.id
                  ? 'pointer-events-auto'
                  : 'pointer-events-none',
              )}
              style={{
                left: `clamp(9rem, ${x}%, calc(100% - 9rem))`,
                top: `${y}%`,
                transform: above
                  ? 'translate(-50%, calc(-100% - 1.1rem))'
                  : 'translate(-50%, 1.1rem)',
                borderColor: RARITY_COLOR[selected.item.rarity],
              }}
            >
              <div
                className="border-b px-3 py-2 text-center"
                style={{
                  backgroundColor: `${RARITY_COLOR[selected.item.rarity]}22`,
                  borderColor: RARITY_COLOR[selected.item.rarity],
                }}
              >
                <p
                  className="font-serif leading-tight"
                  style={{ color: RARITY_COLOR[selected.item.rarity] }}
                >
                  {selected.item.name}
                </p>
                {selected.item.baseType &&
                  selected.item.baseType !== selected.item.name && (
                  <p className="text-[10px] text-zinc-400">
                    {selected.item.baseType}
                  </p>
                )}
              </div>
              <div className="space-y-0.5 px-3 py-2 text-center text-zinc-300">
                <p className="text-[9px] uppercase tracking-[0.16em] text-zinc-400">
                  {selected.item.itemClass}
                </p>
                <p>
                  {selected.item.rarity}
                  {selected.item.itemLevel !== undefined && ` - ilvl ${selected.item.itemLevel}`}
                </p>
                {requirementLabels.length > 0 && (
                  <p className="text-zinc-400">
                    Requires {requirementLabels.join(', ')}
                  </p>
                )}
                {base && (
                  <p className="text-zinc-400">Drop level {base.dropLevel}</p>
                )}
                {(selected.item.sockets !== undefined ||
                  selected.item.quality !== undefined ||
                  selected.item.stackSize !== undefined ||
                  selected.item.mapTier !== undefined) && (
                  <p className="text-zinc-400">
                    {[
                      selected.item.sockets !== undefined
                        ? `${selected.item.sockets} sockets`
                        : null,
                      selected.item.linkedSockets !== undefined
                        ? `${selected.item.linkedSockets} links`
                        : null,
                      selected.item.quality !== undefined
                        ? `${selected.item.quality}% quality`
                        : null,
                      selected.item.stackSize !== undefined
                        ? `stack ${selected.item.stackSize}`
                        : null,
                      selected.item.mapTier !== undefined
                        ? `tier ${selected.item.mapTier}`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(' - ')}
                  </p>
                )}
                <div className="my-1 border-t border-zinc-700" />
                <p
                  className={
                    selected.result.shown
                      ? 'text-emerald-300'
                      : 'text-zinc-400'
                  }
                >
                  {game === 'poe2'
                    ? selected.result.shown ? 'Candidate rule matched' : 'No candidate rule matched'
                    : selected.result.shown ? 'Shown' : 'Hidden'}{' '}
                  {selected.result.index >= 0 ? (
                    <a
                      href={game === 'poe2'
                        ? `./filter.html?game=poe2#${builderHash}`
                        : `./filter.html#${builderHash}&rule=${selected.result.index}`}
                      className="underline underline-offset-2 hover:text-white"
                      title={game === 'poe2' ? 'Open the active candidate in its builder' : 'Open this rule in the builder'}
                    >
                      by rule #{selected.result.index + 1}
                    </a>
                  ) : (
                    '(default)'
                  )}
                  : {selected.result.reason}
                </p>
                {game === 'poe2' && selected.result.index >= 0 && (
                  <p className="mt-1 break-words text-[10px] text-zinc-400">
                    {ruleDescription?.(selected.result.index) ?? 'Matched candidate rule details unavailable.'}
                  </p>
                )}
                {game === 'poe1' && <p className="mt-1 flex flex-wrap justify-center gap-x-3 gap-y-1 text-[10px]">
                  <a
                    href={`./filter.html#${builderHash}&newClass=${encodeURIComponent(
                      selected.item.itemClass,
                    )}&newBase=${encodeURIComponent(
                      selected.item.baseType,
                    )}&newRarity=${encodeURIComponent(
                      selected.item.rarity,
                    )}&newIlvl=${encodeURIComponent(
                      String(selected.item.itemLevel),
                    )}`}
                    className="text-gold-300 underline underline-offset-2 hover:text-gold-200"
                  >
                    Create custom rule
                  </a>
                </p>}
                <p className="mt-1 text-[9px] text-zinc-400">
                  Click to pin, then follow a link. Representative base; stat
                  rolls not simulated.
                </p>
              </div>
            </div>
          );
        })()}
      </section>

      {legend ?? <SoundLegend />}

      <div className="mt-8 border-t border-ink-700 pt-4 text-xs leading-relaxed text-zinc-400">
        <p>
          Simulation only. Background is original ExileFoundry art. Labels
          approximate the in-game filter and do not imply real stat rolls.
          Preview cues and voice labels are ExileFoundry&apos;s own; the game
          plays its own alert sounds.
          {game === 'poe2' && ' Offline candidate matches do not establish PoE 2 client behavior.'}
        </p>
      </div>
      </main>
      <SiteFooter />
    </div>
  );
}
