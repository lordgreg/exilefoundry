import type { BuildRatings, EndgameRating } from '../../core/builds/ratings.ts';
import { formatScore } from '../../core/tier-list/tier-list.ts';
import { TierBadge } from '../tier-list/TierListPrimitives.tsx';

const AXES = [
  { key: 'tankiness', label: 'Tank', description: 'Tankiness' },
  { key: 'singleTarget', label: 'Single target', description: 'Single target' },
  { key: 'clear', label: 'Clear', description: 'Clear' },
  { key: 'cost', label: 'Cost', description: 'Cost (10 is cheapest)' },
  { key: 'leveling', label: 'Leveling', description: 'Leveling' },
] as const;

type AxisKey = (typeof AXES)[number]['key'];

/** Score colour is the only editorial judgement; 10 is always best. */
function ratingTone(value: number) {
  if (value <= 4) {
    return { text: 'text-rose-300', fill: 'bg-rose-400/80' };
  }
  if (value >= 9) {
    return { text: 'text-emerald-300', fill: 'bg-emerald-400/80' };
  }
  return { text: 'text-gold-300', fill: 'bg-gold-400/80' };
}

function RatingIcon({ axis, className }: { axis: AxisKey; className?: string }) {
  const common = {
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.5,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  } as const;
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      {axis === 'tankiness' && (
        <path {...common} d="M12 3l7 3v5c0 4.4-2.9 7.6-7 9-4.1-1.4-7-4.6-7-9V6l7-3z" />
      )}
      {axis === 'singleTarget' && (
        <>
          <circle {...common} cx="12" cy="12" r="7" />
          <path {...common} d="M12 2v5m0 10v5M2 12h5m10 0h5" />
          <circle {...common} cx="12" cy="12" r="1.5" />
        </>
      )}
      {axis === 'clear' && (
        <>
          <circle {...common} cx="12" cy="12" r="3" />
          <path
            {...common}
            d="M12 2.5v3m0 13v3M2.5 12h3m13 0h3M5.3 5.3l2.1 2.1m9.2 9.2l2.1 2.1m0-13.4l-2.1 2.1M7.4 16.6l-2.1 2.1"
          />
        </>
      )}
      {axis === 'cost' && (
        <>
          <circle {...common} cx="12" cy="12" r="8" />
          <path
            {...common}
            d="M12 6.5v11M14.6 8.9c-.5-.8-1.5-1.2-2.6-1.2-1.5 0-2.6.8-2.6 2s1 1.8 2.6 2 2.6.8 2.6 2-1.1 2-2.6 2c-1.1 0-2.1-.4-2.6-1.2"
          />
        </>
      )}
      {axis === 'leveling' && (
        <>
          <path {...common} d="M3.5 18.5l5-5 3 3 8-8" />
          <path {...common} d="M15.5 8.5h4v4" />
        </>
      )}
    </svg>
  );
}

/**
 * The five editorial axes as a compact spec table. Optional axes are omitted
 * rather than shown as zero, and the prose keeps the wider column on desktop.
 */
export default function RatingsLedger({
  ratings,
  endgame,
}: {
  ratings: BuildRatings;
  endgame?: EndgameRating;
}) {
  const rows = AXES.flatMap((axis) => {
    const value = ratings[axis.key];
    return typeof value === 'number' ? [{ ...axis, value }] : [];
  });
  if (rows.length === 0) return null;

  return (
    <div
      role="group"
      aria-label="Build ratings out of 10"
      className="w-full rounded-md border border-ink-700 bg-ink-950/50 px-3 py-1.5"
    >
      <dl>
        {endgame && (
          <div
            title="Endgame tier: 45% boss damage · 25% tank · 20% clear · 10% cost"
            className="flex items-center gap-2 border-b border-ink-700/70 py-1"
          >
            <dt className="text-[10px] uppercase tracking-[0.12em] text-zinc-400">
              Endgame tier
            </dt>
            <dd className="ml-auto flex items-center gap-1.5">
              <span className="text-[11px] font-semibold tabular-nums text-zinc-300">
                {formatScore(endgame.score)}
              </span>
              <TierBadge tier={endgame.medal} size="sm" />
            </dd>
          </div>
        )}
        {rows.map((row, index) => {
          const tone = ratingTone(row.value);
          return (
            <div
              key={row.key}
              title={`${row.description}: ${row.value}/10`}
              className={`flex items-center gap-2 py-1 ${
                index > 0 ? 'border-t border-ink-700/70' : ''
              }`}
            >
              <RatingIcon axis={row.key} className="h-3 w-3 shrink-0 text-zinc-500" />
              <dt className="text-[10px] uppercase tracking-[0.12em] text-zinc-400">
                {row.label}
              </dt>
              <dd className="ml-auto flex items-center gap-[2px]">
                <span aria-hidden="true" className="flex items-center gap-[2px]">
                  {Array.from({ length: 10 }, (_, tick) => (
                    <span
                      key={tick}
                      className={`h-2.5 w-[3px] rounded-full ${
                        tick < row.value ? tone.fill : 'bg-ink-600'
                      }`}
                    />
                  ))}
                </span>
                <span
                  className={`w-4 text-right text-[11px] font-semibold tabular-nums ${tone.text}`}
                >
                  {row.value}
                </span>
                <span className="sr-only">out of 10</span>
              </dd>
            </div>
          );
        })}
      </dl>
    </div>
  );
}
