import type { MinimapColor } from '../../core/filter/types.ts';
import { SITE_NAME } from '../../core/site.ts';
import {
  alertSoundName,
  playAlertCue,
  playAlertVoice,
  spokenAlertLabel,
} from './alert-sound.ts';
import { SOUND_LEGEND, type LegendGroup, type LegendIcon } from './sound-legend.ts';

const ICON_COLOR: Record<MinimapColor, string> = {
  Red: '#ff4d4d',
  Green: '#52ff8f',
  Blue: '#5c8dff',
  Brown: '#b07a4a',
  White: '#f4f4f4',
  Yellow: '#ffe14d',
  Cyan: '#4de8e8',
  Grey: '#a1a1aa',
  Orange: '#ff9d3c',
  Pink: '#ff6ec7',
  Purple: '#b46bff',
};

function shapePoints(icon: LegendIcon): string {
  switch (icon.shape) {
    case 'Kite':
      return '12,2 19,10 12,22 5,10';
    case 'Diamond':
      return '12,2 22,12 12,22 2,12';
    case 'Hexagon':
      return '7,3 17,3 22,12 17,21 7,21 2,12';
    case 'Square':
      return '4,4 20,4 20,20 4,20';
    case 'Star':
      return '12,2 14.6,8.6 21.9,9.2 16.3,13.8 18,21 12,17.2 6,21 7.7,13.8 2.1,9.2 9.4,8.6';
    case 'Triangle':
      return '12,3 21,20 3,20';
    case 'Pentagon':
      return '12,2 22,9.5 18.2,21 5.8,21 2,9.5';
    case 'Moon':
      return '';
    case 'Circle':
      return '';
  }
}

function MinimapGlyph({ icon }: { icon: LegendIcon }) {
  const size = icon.size === 2 ? 20 : 14;
  const color = ICON_COLOR[icon.color];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      style={{ filter: `drop-shadow(0 0 3px ${color}80)` }}
    >
      {icon.shape === 'Circle' && (
        <circle cx="12" cy="12" r="9" fill={color} />
      )}
      {icon.shape === 'Moon' && (
        <path
          d="M16 3a9 9 0 1 0 0 18 7 7 0 0 1 0-18Z"
          fill={color}
        />
      )}
      {icon.shape !== 'Circle' && icon.shape !== 'Moon' && (
        <polygon points={shapePoints(icon)} fill={color} />
      )}
    </svg>
  );
}

function SpeakerIcon() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 9v6h4l5 4V5L8 9H4Z" />
      <path d="M16 8a5 5 0 0 1 0 8" />
      <path d="M19 5a9 9 0 0 1 0 14" />
    </svg>
  );
}

/** Minimap icons and alert sounds the current filter can use. */
export default function SoundLegend({
  groups = SOUND_LEGEND,
}: {
  groups?: readonly LegendGroup[];
}) {
  return (
    <section aria-labelledby="loot-legend" className="mt-8">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2
          id="loot-legend"
          className="text-xs font-semibold uppercase tracking-[0.24em] text-gold-400"
        >
          Legend
        </h2>
        <p className="text-[11px] text-zinc-400">
          Which minimap icon and alert each drop gets. Click a cue for the
          tone; say speaks the alert.
        </p>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {groups.map((group) => (
          <div
            key={group.title}
            className="rounded-xl border border-ink-700 bg-ink-800/30 p-3"
          >
            <h3 className="text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-400">
              {group.title}
            </h3>
            <ul className="mt-2 space-y-2">
              {group.rows.map((row) => {
                const spoken = row.sounds.length === 1 ? row.sounds[0]! : null;
                return (
                  <li key={row.id} className="flex gap-2">
                    <span className="flex w-11 shrink-0 items-start justify-center gap-0.5 pt-0.5">
                      {row.icons.length > 0 ? (
                        row.icons.map((icon, index) => (
                          <MinimapGlyph
                            key={`${icon.color}-${icon.shape}-${index}`}
                            icon={icon}
                          />
                        ))
                      ) : (
                        <span className="text-[10px] text-zinc-400">none</span>
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-1">
                        <p className="text-xs font-medium text-zinc-200">
                          {row.title}
                        </p>
                        {spoken !== null && (
                          <button
                            type="button"
                            onClick={() => playAlertVoice(spoken)}
                            title={`Say "${spokenAlertLabel(spoken)}"`}
                            aria-label={`Say ${spokenAlertLabel(spoken)}`}
                            className="mt-0.5 inline-flex shrink-0 items-center gap-1 rounded px-1 py-0.5 text-[10px] text-zinc-400 hover:bg-ink-700 hover:text-zinc-200"
                          >
                            <SpeakerIcon />
                            say
                          </button>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] leading-snug text-zinc-400">
                        {row.detail}
                      </p>
                      <p className="mt-1 flex flex-wrap gap-1">
                        {row.sounds.length > 0 ? (
                          row.sounds.map((sound) => (
                            <button
                              key={alertSoundName(sound)}
                              type="button"
                              onClick={() => playAlertCue(sound)}
                              title={`Play the ${SITE_NAME} preview cue`}
                              className="rounded bg-ink-950 px-1.5 py-0.5 text-[10px] text-gold-300 ring-1 ring-inset ring-ink-600 hover:text-gold-200 hover:ring-gold-400"
                            >
                              {alertSoundName(sound)}
                            </button>
                          ))
                        ) : (
                          <span className="text-[10px] text-zinc-400">
                            silent
                          </span>
                        )}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>

      <p className="mt-3 text-[11px] leading-relaxed text-zinc-400">
        Preview cues and spoken labels are {SITE_NAME}&apos;s own sounds, not the
        game's audio files. The downloaded filter stores only{' '}
        <code>PlayAlertSound</code> ids; Path of Exile plays its own sounds,
        which are copyright Grinding Gear Games. Ids, names and icon values are
        documented in the{' '}
        <a
          href="https://www.poewiki.net/wiki/Item_filter_guide"
          className="underline underline-offset-2 hover:text-zinc-400"
          target="_blank"
          rel="noreferrer"
        >
          PoE Wiki item filter guide
        </a>
        .
      </p>
    </section>
  );
}
